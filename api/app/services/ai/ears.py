"""Who hears a voice note: Sarvam, then Groq. Gemini is each caller's last resort.

Sarvam is trained on Indian speech and knows all 22 languages. Groq's Whisper
is free and quick, and stands in when Sarvam is down or out of credits, for
the languages it knows.
"""

from __future__ import annotations

from app.core.errors import ProviderUnavailableError
from app.core.logging import get_logger
from app.services.ai import groq, sarvam

log = get_logger(__name__)


def hear(audio: bytes, mime: str, language: str | None = None) -> str:
    """Word for word, in the language spoken. Empty when neither could."""
    for name, ready, transcribe in (
        ("sarvam", sarvam.available(), sarvam.transcribe),
        ("groq", groq.hears(language), groq.transcribe),
    ):
        if not ready:
            continue
        try:
            text = transcribe(audio, mime, language)
        except ProviderUnavailableError as exc:
            log.warning("ears_fell_back", provider=name, error=str(exc)[:200])
            continue
        if text:
            return text
    return ""
