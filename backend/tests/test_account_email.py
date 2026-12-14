import httpx
import pytest

@pytest.fixture
def account_email(tmp_path, monkeypatch):
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.delenv("MEDIBRIDGE_POSTGRES_URL", raising=False)
    monkeypatch.setenv("MEDIBRIDGE_DATA", str(tmp_path))
    from app.services import account_email

    return account_email


def test_mail_options_require_a_key_sender_and_origin(account_email, monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", "test-key")
    monkeypatch.setenv("MEDIBRIDGE_EMAIL_FROM", "MediBridge <from@example.invalid>")
    monkeypatch.setenv("MEDIBRIDGE_WEB_ORIGIN", "http://public.example.invalid")
    assert account_email.mail_settings() is None
    monkeypatch.setenv("MEDIBRIDGE_WEB_ORIGIN", "https://demo.example.invalid/")
    assert account_email.mail_settings() == (
        "https://demo.example.invalid", "test-key", "MediBridge <from@example.invalid>",
    )
    monkeypatch.delenv("RESEND_API_KEY")
    assert account_email.mail_settings() is None


@pytest.mark.parametrize("purpose, lifetime", [
    ("verify-email", "24 hours"),
    ("reset-email", "30 minutes"),
])
def test_resend_message_contains_a_fragment_link(account_email, monkeypatch, purpose, lifetime):
    destination = "recipient@example.invalid"
    calls = []

    def fake_post(url, *, headers, json, timeout):
        calls.append((url, headers, json, timeout))
        return httpx.Response(200, request=httpx.Request("POST", url))

    monkeypatch.setattr(account_email.httpx, "post", fake_post)
    token = "test-token"
    account_email.send_link(("https://demo.example.invalid", "test-key", "from@example.invalid"),
                            destination, purpose, token)
    [(url, headers, payload, timeout)] = calls
    assert url == "https://api.resend.com/emails"
    assert headers["Authorization"] == "Bearer test-key"
    assert payload["to"] == [destination]
    assert f"https://demo.example.invalid/#{purpose}={token}" in payload["text"]
    assert lifetime in payload["text"]
    assert timeout == 5
