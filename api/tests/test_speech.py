"""POST /i18n/speak: a line read aloud when the phone has no voice for it."""

import io
import wave

import pytest
from sqlmodel import Session, SQLModel, create_engine

from app.core.errors import ProviderUnavailableError
from app.models.marketing import MediaFile
from app.services.i18n import speech


@pytest.fixture
def session():
    engine = create_engine("sqlite://")
    SQLModel.metadata.create_all(engine, tables=[MediaFile.__table__])
    with Session(engine) as s:
        yield s


def test_a_line_is_made_once_then_kept(session, monkeypatch):
    calls = []

    def fake(text, language):
        calls.append((text, language))
        return speech._wav(b"\0\0" * 240, 24_000)

    monkeypatch.setattr(speech, "_gemini", fake)
    first = speech.speak(session, "तुमचं नाव काय आहे?", "mr")
    assert speech.speak(session, "तुमचं नाव काय आहे?", "mr") == first
    assert len(calls) == 1
    speech.speak(session, "तुमचं नाव काय आहे?", "hi")
    assert len(calls) == 2
    with wave.open(io.BytesIO(first)) as f:
        assert (f.getframerate(), f.getnchannels(), f.getnframes()) == (24_000, 1, 240)


def test_a_failure_is_not_kept(session, monkeypatch):
    def down(text, language):
        raise ProviderUnavailableError("busy")

    monkeypatch.setattr(speech, "_gemini", down)
    with pytest.raises(ProviderUnavailableError):
        speech.speak(session, "నమస్కారం", "te")
    assert session.get(MediaFile, speech._path("నమస్కారం", "te")) is None


def test_speaking_needs_a_sign_in():
    from fastapi.testclient import TestClient

    from app.main import app

    res = TestClient(app).post("/api/v1/i18n/speak", json={"language": "mr", "text": "x"})
    assert res.status_code == 401
