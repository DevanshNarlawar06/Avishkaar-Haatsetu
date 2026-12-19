"""Read a line aloud in any of the app's languages.

Phones and laptops rarely carry a Marathi or Telugu voice, and a browser asked
for a voice it lacks stays silent. So the server speaks those lines: Sarvam in
its eleven languages, Gemini in the rest and whenever Sarvam cannot.

Sarvam costs credits and Gemini's daily allowance is small, and the same
questions are read to everyone, so each clip is kept in `media_files` and made
only once.
"""

from __future__ import annotations

import hashlib
import hmac
import io
import re
import wave

from sqlmodel import Session

from app.core.config import settings
from app.core.errors import ProviderUnavailableError
from app.core.logging import get_logger
from app.models.marketing import MediaFile
from app.services.ai import sarvam
from app.services.i18n.languages import BY_CODE

log = get_logger(__name__)

VOICE = "Kore"


def _path(text: str, language: str, voice: str = VOICE) -> str:
    # Keyed with the server's secret: /media is public, and the address of a
    # clip must not be guessable from the words in it.
    words = f"{voice}|{language}|{text}".encode()
    digest = hmac.new(settings.SECRET_KEY.encode(), words, hashlib.sha256).hexdigest()
    return f"tts/{language}/{digest}.wav"


def _wav(pcm: bytes, rate: int) -> bytes:
    out = io.BytesIO()
    with wave.open(out, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes(pcm)
    return out.getvalue()


def _gemini(text: str, language: str) -> bytes:
    if not settings.listing_api_key or settings.demo_ai:
        raise ProviderUnavailableError("No Gemini key for speech")
    from google import genai
    from google.genai import types

    voice = types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=VOICE))
    prompt = f"Read aloud in {BY_CODE[language].english}, warmly and clearly: {text}"
    models = [m.strip() for m in settings.GEMINI_TTS_MODELS.split(",") if m.strip()]
    # The daily allowance is per key and model, so a used-up pair hands over.
    keys = dict.fromkeys(k for k in (settings.listing_api_key, settings.GEMINI_API_KEY) if k)
    last = "no speech model is set"
    for model, key in [(m, k) for m in models for k in keys]:
        # The speech models are only on the beta API; the SDK's default (v1)
        # refuses `speech_config`.
        client = genai.Client(
            api_key=key, http_options=types.HttpOptions(timeout=25_000, api_version="v1beta")
        )
        try:
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_modalities=["AUDIO"],
                    speech_config=types.SpeechConfig(voice_config=voice),
                ),
            )
            clip = response.candidates[0].content.parts[0].inline_data
            rate = re.search(r"rate=(\d+)", clip.mime_type or "")
            return _wav(clip.data, int(rate.group(1)) if rate else 24_000)
        except Exception as exc:  # noqa: BLE001 - the SDK raises many types
            last = str(exc)[:200]
            log.warning("speech_model_failed", model=model, language=language, error=last)
    raise ProviderUnavailableError(f"Could not read this aloud: {last}")


def _make(makers, text: str, language: str) -> tuple[str, bytes]:
    """The first maker that can, and the voice it used. Raises the last failure."""
    *others, (last_voice, last) = makers
    for voice, make in others:
        try:
            return voice, make(text, language)
        except ProviderUnavailableError as exc:
            log.warning("speech_fell_back", language=language, error=str(exc)[:200])
    return last_voice, last(text, language)


def speak(session: Session, text: str, language: str) -> bytes:
    """A WAV of `text`. Raises ProviderUnavailableError."""
    makers = [(VOICE, _gemini)]
    if sarvam.speaks(language):
        makers.insert(0, (sarvam.VOICES[language], sarvam.say))
    for voice, _ in makers:
        kept = session.get(MediaFile, _path(text, language, voice))
        if kept is not None:
            return kept.data
    # Give the connection back while the model works: it takes a few seconds.
    session.commit()
    voice, audio = _make(makers, text, language)
    path = _path(text, language, voice)
    try:
        session.merge(MediaFile(path=path, content_type="audio/wav", data=audio))
        session.commit()
    except Exception as exc:  # noqa: BLE001 - she should still hear it
        session.rollback()
        log.warning("speech_not_kept", error=str(exc)[:200])
    return audio
