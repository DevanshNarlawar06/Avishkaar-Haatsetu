"""Groq hears voice notes; the second key takes over; Gemini is the last resort.

No network: httpx gets a fake transport that answers like Groq.
"""

from __future__ import annotations

import json

import httpx
import pytest

from app.core.config import settings
from app.core.errors import ProviderUnavailableError
from app.services.ai import groq, kit


@pytest.fixture
def fake_groq(monkeypatch):
    """Route groq's httpx client to `handler`; record which key each call used."""
    seen: list[tuple[str, str]] = []
    state = {"handler": None}

    real = httpx.Client

    def client(*args, **kwargs):
        def handle(request: httpx.Request) -> httpx.Response:
            seen.append((request.url.path, request.headers["authorization"].split()[-1]))
            return state["handler"](request)

        kwargs["transport"] = httpx.MockTransport(handle)
        return real(*args, **kwargs)

    monkeypatch.setattr(groq.httpx, "Client", client)
    monkeypatch.setattr(settings, "GROQ_API_KEY", "key-one")
    monkeypatch.setattr(settings, "GROQ_API_KEY_FALLBACK", "key-two")
    monkeypatch.setattr(type(settings), "demo_ai", property(lambda self: False))
    return state, seen


def test_second_key_takes_over_when_the_first_is_rate_limited(fake_groq):
    state, seen = fake_groq

    def handler(request):
        if "key-one" in request.headers["authorization"]:
            return httpx.Response(429, json={"error": {"message": "rate limit"}})
        return httpx.Response(200, json={"text": "मेरा नाम सीता है"})

    state["handler"] = handler
    assert groq.transcribe(b"RIFF", "audio/webm;codecs=opus", "hi") == "मेरा नाम सीता है"
    assert [k for _, k in seen] == ["key-one", "key-two"]


def test_a_real_error_does_not_burn_the_fallback_key(fake_groq):
    state, seen = fake_groq
    state["handler"] = lambda r: httpx.Response(400, json={"error": {"message": "bad file"}})
    with pytest.raises(ProviderUnavailableError):
        groq.transcribe(b"RIFF", "audio/wav")
    assert len(seen) == 1


def test_profile_is_filled_from_groq_alone(fake_groq):
    state, seen = fake_groq

    def handler(request):
        if request.url.path.endswith("/audio/transcriptions"):
            heard = "I am Meenakshi from Kanchipuram, silk weaver"
            return httpx.Response(200, json={"text": heard})
        content = {"name": "Meenakshi", "village": "Kanchipuram", "craft": "silk weaving",
                   "years_experience": 22, "languages": ["ta"]}
        reply = {"choices": [{"message": {"content": json.dumps(content)}}]}
        return httpx.Response(200, json=reply)

    state["handler"] = handler
    out = kit.extract_profile(b"RIFF", "audio/wav")
    assert out.name == "Meenakshi" and out.years_experience == 22
    assert out.transcript.startswith("I am Meenakshi")
    paths = {p for p, _ in seen}
    assert paths == {"/openai/v1/audio/transcriptions", "/openai/v1/chat/completions"}


def test_languages_whisper_does_not_know_skip_groq(fake_groq):
    assert groq.hears("ta") and groq.hears("hi-IN") and groq.hears(None)
    assert not groq.hears("or") and not groq.hears("sat") and not groq.hears("mni")


def test_no_keys_means_gemini_hears(monkeypatch):
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    monkeypatch.setattr(settings, "GROQ_API_KEY_FALLBACK", "")
    assert not groq.available() and not groq.hears("hi")


def test_health_names_the_voice_provider_without_keys(monkeypatch):
    from app.api.v1.routes.health import _voice

    monkeypatch.setattr(settings, "GROQ_API_KEY", "secret-groq-key")
    monkeypatch.setattr(settings, "GROQ_API_KEY_FALLBACK", "")
    monkeypatch.setattr(type(settings), "demo_ai", property(lambda self: False))
    assert _voice().startswith("groq (1 key)")
    assert "secret" not in _voice()


def test_an_english_screen_does_not_force_english_ears(fake_groq):
    """App in English, she speaks Hindi: Whisper must detect, not be told."""
    state, _ = fake_groq
    bodies = []

    def handler(request):
        body = request.read()
        bodies.append(body)
        if b'name="language"' in body:
            return httpx.Response(200, json={"text": "मैं भुजोड़ी से हूँ", "language": "Hindi"})
        return httpx.Response(200, json={"text": "میں", "language": "Urdu"})

    state["handler"] = handler
    assert groq.transcribe(b"RIFF", "audio/wav", "en") == "मैं भुजोड़ी से हूँ"
    assert b'name="language"' not in bodies[0] and len(bodies) == 2


def test_broken_json_from_the_model_is_tried_again(fake_groq):
    state, _ = fake_groq
    answers = [
        httpx.Response(400, json={"error": {"code": "json_validate_failed"}}),
        httpx.Response(200, json={"choices": [{"message": {"content": '{"ok": true}'}}]}),
    ]
    state["handler"] = lambda r: answers.pop(0)
    assert groq.json_answer("system", "user") == {"ok": True}
    assert not answers


@pytest.mark.parametrize(
    ("title", "shows"),
    [
        ("Handmade Woolen Cap", "object"),
        ("Velvet Juttis", "object"),
        ("Pashmina Stole with Elephant", "flat"),
        ("Embroidered Cushion Cover", "flat"),
        ("Madhubani Painting of a Pot", "flat"),
        ("Something new", "flat"),
    ],
)
def test_unseen_photo_is_cut_out_only_for_shaped_pieces(title, shows):
    assert kit.shows_from_title(title) == shows
