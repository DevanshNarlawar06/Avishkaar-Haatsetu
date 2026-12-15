"""One question, one short spoken answer.

Asking everything at once and pulling fields out of one long voice note failed
in practice: she does not know what to say, half the fields come back empty,
and one bad recording loses all of it. Now each screen asks one thing, she
answers, sees what we heard, fixes it if needed, and moves on.

Cost: each answer is one Groq Whisper call (a few seconds of audio; Groq
counts at least 10 s each) plus, for short fields only, one tiny text call
to pull the value out ("twenty two years" -> 22). Story answers need no text
call: what she said is the answer. Gemini is only used when Groq is not set or
fails. The listing itself is then written by one Gemini call from the answers
as text, which is cheaper than sending Gemini the audio.

Like a person listening, it asks back when it did not get it: an answer that
is empty, off the question or too vague comes back with one short follow-up
question ("Which village is that in?"). The screen asks it once, then moves on
whatever she says, so nobody gets stuck in a loop.
"""

from __future__ import annotations

import json
import re

from app.core.errors import ProviderUnavailableError
from app.core.logging import get_logger
from app.services.ai import groq

log = get_logger(__name__)

# What each field is, for the small extraction step. Story fields are absent:
# for them the transcript is the value.
SHORT_FIELDS: dict[str, tuple[str, str]] = {
    "name": ("her name", "string, as she says it, in Latin letters"),
    "village": ("her village or town", "string, its usual English spelling"),
    "district": (
        "her district",
        "string, the official English spelling of the Indian district, e.g. "
        "'Kachchh' for कच्छ; speech recognition may have misheard it slightly",
    ),
    "craft": (
        "her craft, in a few words",
        "string, in English, e.g. 'silk weaving', 'shawl weaving'; keep the item she named",
    ),
    "years_experience": ("how many years she has done this craft", "whole number or null"),
    "hours_of_work": ("how many hours this piece took", "number of hours or null"),
    "material_cost": ("what the materials cost in rupees", "number of rupees or null"),
}
STORY_FIELDS = {"what", "how", "how_long", "special", "free"}

QUESTION = {
    "name": "What is your name?",
    "village": "Which village or town are you from?",
    "district": "Which district is that in?",
    "craft": "What do you make?",
    "years_experience": "How many years have you been doing this work?",
    "hours_of_work": "How many hours did this piece take?",
    "material_cost": "How much did the materials cost?",
    "what": "What is this piece?",
    "how": "How did you make it?",
    "how_long": "How long did it take to make?",
    "special": "What makes it special?",
    "free": "Anything else a buyer should know?",
}
FIELDS = set(SHORT_FIELDS) | STORY_FIELDS

NUMERIC = {"years_experience", "hours_of_work", "material_cost"}


def hear(audio: bytes, mime: str, language: str | None = None) -> str:
    """Word for word, in the language spoken. Groq first, then Gemini."""
    if groq.hears(language):
        try:
            text = groq.transcribe(audio, mime, language)
            if text:
                return text
        except ProviderUnavailableError as exc:
            log.warning("answer_groq_fell_back", error=str(exc)[:200])
    return _gemini_hear(audio, mime)


class Heard:
    """What one answer gave us, and what to ask back if it was not enough."""

    def __init__(self, value: str | float | None, follow_up: str | None = None):
        self.value = value
        self.follow_up = follow_up


def value_of(field: str, transcript: str, follow_up_asked: bool = False) -> Heard:
    """The answer's value, plus a follow-up question when it did not answer.

    One small text call does both. `follow_up_asked`: we already asked back
    once for this question, so take what she said and do not ask again.
    """
    transcript = transcript.strip()
    question = QUESTION.get(field, "")
    if not transcript:
        again = None if follow_up_asked else "I could not hear that. Could you say it again?"
        return Heard(None, again)
    if field in NUMERIC:
        quick = _plain_number(transcript)
        if quick is not None:
            return Heard(quick)

    if field in STORY_FIELDS:
        shape = "the transcript itself, unchanged"
        what = f"an answer to: {question}"
    else:
        what, shape = SHORT_FIELDS[field]
    ask = (
        "" if follow_up_asked else
        ' Also "follow_up": if the answer is empty, off the question, or too vague for a '
        "buyer to understand, one short, warm question to ask her back, in the language she "
        "answered in, about exactly what is missing (for example, which material, or which "
        'district). Otherwise null. Ask back only when it really matters.'
    )
    system = (
        "An Indian artisan answered one question by voice; you get the transcript, in any "
        f"language. The question was: {question!r}; it asked for {what}. Reply with JSON "
        f'only: {{"value": ..., "follow_up": ...}}. value is {shape}. Convert number words '
        "in any language to digits. If she did not answer it, value is null." + ask
    )
    try:
        out = _extract(system, transcript)
    except ProviderUnavailableError as exc:
        log.warning("answer_extract_failed", field=field, error=str(exc)[:200])
        return Heard(None if field in NUMERIC else transcript)

    follow = None if follow_up_asked else (str(out.get("follow_up") or "").strip() or None)
    value = out.get("value")
    if field in STORY_FIELDS:
        return Heard(transcript, follow)
    if field in NUMERIC:
        try:
            return Heard(float(value) if value is not None else None, follow)
        except (TypeError, ValueError):
            return Heard(None, follow)
    return Heard(str(value).strip() if value else None, follow)


def _plain_number(text: str) -> float | None:
    """"22", "22 years", "about 1500 rupees": no model needed."""
    found = re.findall(r"\d+(?:[.,]\d+)?", text.replace(",", ""))
    if len(found) == 1:
        try:
            return float(found[0])
        except ValueError:
            return None
    return None


def _extract(system: str, transcript: str) -> dict:
    if groq.available():
        try:
            return groq.json_answer(system, transcript)
        except ProviderUnavailableError as exc:
            log.warning("answer_groq_text_fell_back", error=str(exc)[:200])
    return _gemini_json(system, transcript)


def _gemini_client(timeout_ms: int):
    from google import genai
    from google.genai import types

    from app.core.config import settings

    if not settings.listing_api_key:
        raise ProviderUnavailableError("No Gemini key is set")
    client = genai.Client(
        api_key=settings.listing_api_key, http_options=types.HttpOptions(timeout=timeout_ms)
    )
    return client, types


def _gemini_hear(audio: bytes, mime: str) -> str:
    from app.services.ai import gemini_call
    from app.services.ai.kit import FAST_MODELS

    client, types = _gemini_client(20_000)
    try:
        response = gemini_call.generate(
            client,
            models=FAST_MODELS,
            deadline_s=30,
            contents=[
                types.Part.from_bytes(data=audio, mime_type=mime),
                "Write down exactly what is said, word for word, in the language and "
                "script it is spoken in. Nothing else.",
            ],
            config=types.GenerateContentConfig(
                temperature=0, thinking_config=types.ThinkingConfig(thinking_budget=0)
            ),
        )
    except Exception as exc:  # noqa: BLE001
        raise ProviderUnavailableError(f"Could not hear the answer: {exc}") from exc
    return (response.text or "").strip()


def _gemini_json(system: str, transcript: str) -> dict:
    from app.services.ai import gemini_call
    from app.services.ai.kit import FAST_MODELS

    client, types = _gemini_client(15_000)
    try:
        response = gemini_call.generate(
            client,
            models=FAST_MODELS,
            deadline_s=20,
            contents=[system, f"Transcript: {transcript}"],
            config=types.GenerateContentConfig(
                temperature=0,
                response_mime_type="application/json",
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
        return json.loads(response.text or "{}")
    except Exception as exc:  # noqa: BLE001
        raise ProviderUnavailableError(f"Could not read the answer: {exc}") from exc
