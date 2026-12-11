import hashlib
import json
import os
import secrets
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from cryptography.fernet import Fernet
from fastapi import HTTPException, Request

folder = Path(os.getenv("MEDIBRIDGE_DATA", Path(__file__).resolve().parents[1] / "private"))
folder.mkdir(mode=0o700, parents=True, exist_ok=True)
key = folder / "records.key"
if not key.exists():
    with key.open("xb") as stream:
        key.chmod(0o600)
        stream.write(Fernet.generate_key())
cipher = Fernet(key.read_bytes())


@contextmanager
def database():
    db = sqlite3.connect(folder / "accounts.db", timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


with database() as db:
    db.executescript("""
        CREATE TABLE IF NOT EXISTS users(
          id INTEGER PRIMARY KEY, email TEXT UNIQUE, password TEXT, profile BLOB);
        CREATE TABLE IF NOT EXISTS sessions(
          token TEXT PRIMARY KEY, owner INTEGER REFERENCES users ON DELETE CASCADE, expires INTEGER);
        CREATE TABLE IF NOT EXISTS records(
          id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER REFERENCES users ON DELETE CASCADE,
          kind TEXT, payload BLOB);
        CREATE INDEX IF NOT EXISTS by_owner ON records(owner,kind);
        CREATE TABLE IF NOT EXISTS logs(
          medicine INTEGER REFERENCES records ON DELETE CASCADE, day TEXT, PRIMARY KEY(medicine,day));
    """)


def encode(data):
    return cipher.encrypt(json.dumps(data).encode())


def decode(blob):
    return json.loads(cipher.decrypt(blob))


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def current_user(request: Request) -> int:
    token = digest(request.cookies.get("mb_session", ""))
    with database() as db:
        row = db.execute("SELECT owner FROM sessions WHERE token=? AND expires>unixepoch()", (token,)).fetchone()
    if not row:
        raise HTTPException(401, "Sign in to continue.")
    if request.headers.get("x-account", str(row[0])) != str(row[0]):
        raise HTTPException(409, "Account changed. Refresh the page.")
    return row[0]


def new_session(db, response, owner, old_cookie):
    token = secrets.token_urlsafe(32)
    db.execute("DELETE FROM sessions WHERE expires<=unixepoch() OR token=?", (digest(old_cookie),))
    db.execute("INSERT INTO sessions VALUES(?,?,unixepoch()+86400)", (digest(token), owner))
    response.set_cookie("mb_session", token, httponly=True, samesite="strict", max_age=86400)


def add_record(owner, kind, payload):
    with database() as db:
        return db.execute("INSERT INTO records(owner,kind,payload) VALUES(?,?,?)",
                          (owner, kind, encode(payload))).lastrowid


def records(db, owner, kind):
    rows = db.execute("SELECT id,payload FROM records WHERE owner=? AND kind=? ORDER BY id DESC",
                      (owner, kind))
    return [dict(decode(row["payload"]), id=row["id"]) for row in rows]
