import os
import secrets
import time
from urllib.parse import urlsplit

import httpx

from app.store import database, digest

VERIFICATION = "verify-email"
PASSWORD_RESET = "reset-email"
EXPIRY_SECONDS = {VERIFICATION: 24 * 60 * 60, PASSWORD_RESET: 30 * 60}
SEND_INTERVAL = 90


def mail_settings():
    origin = os.getenv("MEDIBRIDGE_WEB_ORIGIN", "").rstrip("/")
    key = os.getenv("RESEND_API_KEY")
    sender = os.getenv("MEDIBRIDGE_EMAIL_FROM")
    parsed = urlsplit(origin)
    if not key or not sender or not parsed.hostname or parsed.path or parsed.query or parsed.fragment:
        return None
    if parsed.scheme != "https" and not (
        parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1"}
    ):
        return None
    return origin, key, sender


def send_link(settings, email, purpose, token):
    origin, key, sender = settings
    verify = purpose == VERIFICATION
    subject = "Verify your MediBridge email" if verify else "Reset your MediBridge password"
    lifetime = "24 hours" if verify else "30 minutes"
    response = httpx.post(
        "https://api.resend.com/emails",
        headers={"Authorization": f"Bearer {key}"},
        json={
            "from": sender,
            "to": [email],
            "subject": subject,
            "text": f"{subject}\n\n{origin}/#{purpose}={token}\n\n"
                    f"This link expires in {lifetime}. If you did not request it, ignore this email.",
        },
        timeout=5,
    )
    response.raise_for_status()


def issue_link(owner, email, purpose, settings):
    now = int(time.time())
    token = secrets.token_urlsafe(32)
    token_digest = digest(token)
    with database() as db:
        issued = db.execute(
            "INSERT INTO email_links(owner,purpose,digest,expires,sent_at) VALUES(?,?,?,?,?) "
            "ON CONFLICT(owner,purpose) DO UPDATE SET digest=excluded.digest,"
            "expires=excluded.expires,sent_at=excluded.sent_at "
            "WHERE email_links.sent_at<=? RETURNING owner",
            (owner, purpose, token_digest, now + EXPIRY_SECONDS[purpose], now, now - SEND_INTERVAL),
        ).fetchone()
    if not issued:
        return False
    try:
        send_link(settings, email, purpose, token)
    except httpx.HTTPError:
        # Keep the send cooldown even if the provider rejects the message.
        with database() as db:
            db.execute("UPDATE email_links SET expires=0 WHERE digest=?", (token_digest,))
        return False
    return True


def find_link(db, token, purpose, now):
    return db.execute("SELECT owner FROM email_links WHERE digest=? AND purpose=? AND expires>?",
                      (digest(token), purpose, now)).fetchone()


def consume_link(db, token, purpose, now):
    return db.execute("DELETE FROM email_links WHERE digest=? AND purpose=? AND expires>? RETURNING owner",
                      (digest(token), purpose, now)).fetchone()
