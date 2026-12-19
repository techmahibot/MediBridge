import pytest
import httpx

from app.services import food


@pytest.fixture
def requests(monkeypatch):
    calls = []
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")

    def post(url, **kwargs):
        calls.append(kwargs["json"])
        return httpx.Response(200, request=httpx.Request("POST", url), json={
            "candidates": [{"finishReason": "STOP", "content": {"parts": [
                {"thought": True, "text": "internal"}, {"text": "Try oats."}
            ]}}]
        })

    monkeypatch.setattr(food.httpx, "post", post)
    return calls


def test_only_static_food_ideas_leave_the_service(requests):
    reply = food.answer("More fibre for alice@example.com please")
    assert reply["provider"] == "gemini"
    assert reply["text"] == "Try oats."
    assert "alice" not in str(requests)
    assert food.ANSWERS["fibre"] in str(requests)


def test_no_remote_call_for_clinical_unknown_or_unconfigured(requests, monkeypatch):
    assert food.answer("salt and blood pressure")["clinical"]
    assert not food.answer("hello")["localAI"]
    monkeypatch.delenv("GEMINI_API_KEY")
    assert not food.answer("salt")["localAI"]
    assert not requests


@pytest.mark.parametrize("status", [200, 429])
def test_truncation_and_quota_use_guide(requests, monkeypatch, status):
    response = httpx.Response(status, request=httpx.Request("POST", "https://example.org"),
                              json={"candidates": [{"finishReason": "MAX_TOKENS",
                                    "content": {"parts": [{"text": "partial"}]}}]})
    monkeypatch.setattr(food.httpx, "post", lambda *args, **kwargs: response)
    assert food.answer("salt")["text"] == food.ANSWERS["salt"]
