"""Groq: the ears. Every voice note is heard here first.

Why a second provider: Gemini does listings, images, translation and the price
check. Sending audio there too meant one busy afternoon stalled everything.
Groq's Whisper hears a 10 second clip in about a second, on its own allowance.

Two keys, ideally from two Groq accounts. A key that is rate limited (429),
refused (401/403) or down (5xx) hands over to the next one; when both fail,
the caller falls back to Gemini, so voice never stops working because of Groq.

Whisper does not know every scheduled language. For the ones it does not
(Odia, Maithili, Santali, Kashmiri, Konkani, Dogri, Manipuri, Bodo) `hears()`
says no, and the caller sends the audio to Gemini (or Bhashini, once keyed).
"""

from __future__ import annotations

import json

import httpx

from app.core.config import settings
from app.core.errors import ProviderUnavailableError
from app.core.logging import get_logger
from app.services.ai import script

log = get_logger(__name__)

BASE = "https://api.groq.com/openai/v1"

# Our language codes that Whisper was trained on.
WHISPER_LANGS = {
    "en", "hi", "bn", "mr", "te", "ta", "gu", "ur", "kn", "ml", "pa", "as", "ne", "sd", "sa",
}
# Whisper's own names for them. Urdu is left out on purpose: spoken, it is the
# same as Hindi, and its script would surprise someone who did not choose it.
DETECTED_OK = {
    "english", "hindi", "bengali", "marathi", "telugu", "tamil", "gujarati", "kannada",
    "malayalam", "punjabi", "assamese", "nepali", "sindhi", "sanskrit",
}
# Hand over to the next key or model on these; anything else is a real error.
RETRYABLE = {401, 403, 408, 409, 413, 429, 500, 502, 503, 504}

EXT = {
    "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav", "audio/webm": "webm",
    "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/mp4": "m4a",
    "audio/m4a": "m4a", "audio/x-m4a": "m4a", "audio/aac": "m4a", "audio/flac": "flac",
    "video/webm": "webm", "video/mp4": "mp4",
}


def _keys() -> list[str]:
    return [k for k in dict.fromkeys([settings.GROQ_API_KEY, settings.GROQ_API_KEY_FALLBACK]) if k]


def _list(value: str) -> list[str]:
    return [m.strip() for m in value.split(",") if m.strip()]


def available() -> bool:
    return bool(_keys()) and not settings.demo_ai


def hears(language: str | None) -> bool:
    """Can Groq take this clip? Unknown language: yes, Whisper detects it."""
    if not available():
        return False
    return not language or language.split("-")[0].lower() in WHISPER_LANGS or language == "auto"


def _post(path: str, attempts: list[tuple[str, str]], send) -> dict:
    """Walk (key, model) pairs until one answers. `send(client, key, model)`."""
    last = "no Groq key is set"
    with httpx.Client(base_url=BASE, timeout=httpx.Timeout(25.0, connect=5.0)) as client:
        for n, (key, model) in enumerate(attempts):
            try:
                res = send(client, key, model)
            except httpx.HTTPError as exc:
                last = f"{type(exc).__name__}: {exc}"
                log.warning("groq_unreachable", path=path, attempt=n + 1, error=last[:160])
                continue
            if res.status_code == 200:
                if n:
                    log.info("groq_fallback_used", path=path, attempt=n + 1, model=model)
                return res.json()
            last = f"{res.status_code}: {res.text[:200]}"
            log.warning(
                "groq_refused", path=path, attempt=n + 1, model=model, status=res.status_code
            )
            # The model slipped and wrote broken JSON. That is luck, not a bad
            # request, so the next try usually works.
            slipped = res.status_code == 400 and "json_validate_failed" in res.text
            if res.status_code not in RETRYABLE and not slipped:
                break
    raise ProviderUnavailableError(f"Groq could not answer ({last})")


def _attempts(models: list[str]) -> list[tuple[str, str]]:
    # First model on each key before the second model: a 429 is per key, so the
    # other key with the same good model is the better next try.
    return [(k, m) for m in models for k in _keys()]


def transcribe(audio: bytes, mime: str, language: str | None = None) -> str:
    """Audio to text in the language spoken. Raises ProviderUnavailableError.

    `language` is what her screen is in, which is not always what she speaks:
    many people keep the app in English and talk in Hindi. Whisper told to
    expect English then invents an English sentence ("I'm a village from the
    village"). So English is never forced, only detected.
    """
    if not available():
        raise ProviderUnavailableError("No Groq key is set")
    mime = (mime or "audio/wav").split(";")[0].strip().lower()
    filename = f"voice.{EXT.get(mime, 'wav')}"
    lang = (language or "").split("-")[0].lower()
    if lang == "en":
        lang = ""

    def send(client: httpx.Client, key: str, model: str) -> httpx.Response:
        data = {"model": model, "response_format": "verbose_json", "temperature": "0"}
        if lang in WHISPER_LANGS:
            data["language"] = lang
            # Whisper copies its prompt's script: a Marathi line keeps a
            # Marathi answer in Devanagari instead of Latin letters.
            if lang in script.WHISPER_PROMPT:
                data["prompt"] = script.WHISPER_PROMPT[lang]
        return client.post(
            "/audio/transcriptions",
            headers={"Authorization": f"Bearer {key}"},
            data=data,
            files={"file": (filename, audio, mime)},
        )

    attempts = _attempts(_list(settings.GROQ_STT_MODELS))
    out = _post("transcribe", attempts, send)
    detected = str(out.get("language") or "").lower()
    if not lang and detected and detected not in DETECTED_OK:
        # Short Hindi clips get detected as Urdu, or as something far away.
        lang = "hi"
        out = _post("transcribe", attempts, send)
    text = (out.get("text") or "").strip()
    log.info("groq_heard", chars=len(text), language=lang or "auto")
    return text


def json_answer(system: str, user: str) -> dict:
    """A small JSON answer from a Groq text model. Raises ProviderUnavailableError."""
    if not available():
        raise ProviderUnavailableError("No Groq key is set")

    def send(client: httpx.Client, key: str, model: str) -> httpx.Response:
        body = {
            "model": model,
            "temperature": 0.1,
            "response_format": {"type": "json_object"},
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        }
        if "gpt-oss" in model:
            body["reasoning_effort"] = "low"
        auth = {"Authorization": f"Bearer {key}"}
        return client.post("/chat/completions", headers=auth, json=body)

    out = _post("chat", _attempts(_list(settings.GROQ_TEXT_MODELS)), send)
    try:
        return json.loads(out["choices"][0]["message"]["content"])
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        raise ProviderUnavailableError("Groq returned no usable JSON") from exc
