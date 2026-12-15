"""Translate short UI strings and messages into any of the 22 languages.

Bhashini first: it is the government's own platform and covers the scheduled
languages with AI4Bharat's IndicTrans. Gemini second, when Bhashini has no keys
or is down. If both fail the original text comes back unchanged, because an
English label is better than an empty button.

Results are cached in memory per process. The UI asks for the same few hundred
strings over and over, and each one should cost a provider call once.
"""

from __future__ import annotations

from pydantic import BaseModel

from app.core.config import settings
from app.core.errors import ProviderUnavailableError
from app.core.logging import get_logger
from app.services.i18n.languages import BY_CODE

log = get_logger(__name__)

_cache: dict[tuple[str, str, str], str] = {}
_CACHE_LIMIT = 50_000

_bhashini = None

TRANSLATION_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]


def _bhashini_provider():
    global _bhashini
    if _bhashini is None:
        from app.services.ai.bhashini import BhashiniProvider

        _bhashini = BhashiniProvider()
    return _bhashini


def provider_name() -> str:
    if settings.BHASHINI_USER_ID and settings.BHASHINI_ULCA_API_KEY:
        return "bhashini"
    if settings.listing_api_key and not settings.demo_ai:
        return "gemini"
    return "none"


class _Lines(BaseModel):
    lines: list[str]


def _gemini(texts: list[str], source: str, target: str) -> list[str]:
    if not settings.listing_api_key or settings.demo_ai:
        raise ProviderUnavailableError("No Gemini key for translation")
    from google import genai
    from google.genai import types

    from app.services.ai import gemini_call

    src, dst = BY_CODE[source], BY_CODE[target]
    numbered = "\n".join(f"{i + 1}. {t}" for i, t in enumerate(texts))
    prompt = (
        f"Translate each numbered line from {src.english} into {dst.english} "
        f"({dst.native}), written in its usual script. These are labels and "
        "sentences in an app for Indian artisans: keep them short, warm and plain, "
        "the way a person from a village would say it. Keep brand names "
        "(HaatSetu), numbers, ₹ amounts, emoji and placeholders like {name} as they "
        f"are. Return exactly {len(texts)} lines, in order, without the numbers.\n\n"
        f"{numbered}"
    )
    # A hard timeout: a hung call would otherwise hold the page's labels in
    # English for minutes. The lite models are quick and plenty for labels.
    client = genai.Client(
        api_key=settings.listing_api_key, http_options=types.HttpOptions(timeout=30_000)
    )
    try:
        response = gemini_call.generate(
            client,
            models=TRANSLATION_MODELS,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=_Lines,
                temperature=0.2,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
    except Exception as exc:  # noqa: BLE001 - the SDK raises many types
        raise ProviderUnavailableError(f"Gemini translation failed: {exc}") from exc
    parsed = response.parsed
    if parsed is None or len(parsed.lines) != len(texts):
        raise ProviderUnavailableError("Gemini returned a different number of lines")
    return [line.strip() for line in parsed.lines]


def translate_many(texts: list[str], target: str, source: str = "en") -> list[str]:
    """Same length and order as `texts`. Never raises for a provider failure."""
    if target == source or target not in BY_CODE or source not in BY_CODE:
        return list(texts)

    out: list[str | None] = [_cache.get((source, target, t)) for t in texts]
    missing = sorted({t for t, o in zip(texts, out, strict=True) if o is None and t.strip()})
    if missing:
        result: list[str] | None = None
        for name, fn in (
            ("bhashini", lambda: _bhashini_provider().translate_many(
                missing, BY_CODE[source].bhashini, BY_CODE[target].bhashini)),
            ("gemini", lambda: _gemini(missing, source, target)),
        ):
            try:
                result = fn()
                break
            except ProviderUnavailableError as exc:
                log.info("translate_provider_skipped", provider=name, reason=exc.message[:160])
        if result is not None:
            if len(_cache) > _CACHE_LIMIT:
                _cache.clear()
            for src_text, dst_text in zip(missing, result, strict=True):
                _cache[(source, target, src_text)] = dst_text or src_text
    return [
        o if o is not None else _cache.get((source, target, t), t)
        for t, o in zip(texts, out, strict=True)
    ]
