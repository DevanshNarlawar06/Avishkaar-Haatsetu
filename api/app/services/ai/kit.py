"""The marketing kit: one multimodal call from voice note and photos.

Photo-first. A kit is complete without a reel; the reel is a separate,
optional engine (services/reels) that works from short making-of clips.

The listing part is the existing GeneratedListing, unchanged, so everything
that already reads a listing keeps working. On top of it the same call writes
her story, one caption per channel and a shot list for the reel.

Same rules as the listing prompt: only her facts, never invented ones. A
marketing tool that makes things up publishes lies under a real person's name.
"""

from __future__ import annotations

import json
import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.core.config import settings
from app.core.errors import ProviderUnavailableError
from app.core.logging import get_logger
from app.services.ai import gemini_call, groq
from app.services.ai.schema import GeneratedListing

log = get_logger(__name__)

CHANNELS = ("page", "whatsapp_status", "whatsapp_chat", "instagram", "facebook")
PROMPT_KEYS = ("what", "how", "how_long", "special")


class Caption(BaseModel):
    channel: Literal["page", "whatsapp_status", "whatsapp_chat", "instagram", "facebook"]
    text: str
    hashtags: list[str] = Field(default_factory=list)

    @field_validator("text")
    @classmethod
    def _trim(cls, v: str) -> str:
        v = v.strip()
        # WhatsApp Status caption and Instagram first lines are cut short in
        # the feed. Keep every caption readable in one glance.
        return v if len(v) <= 600 else v[:600].rsplit(" ", 1)[0]

    @field_validator("hashtags")
    @classmethod
    def _tags(cls, v: list[str]) -> list[str]:
        cleaned = ["#" + t.strip().lstrip("#").replace(" ", "") for t in v if t.strip().lstrip("#")]
        return list(dict.fromkeys(cleaned))[:12]


class KitContent(BaseModel):
    listing: GeneratedListing
    story_en: str = ""
    story_hi: str = ""
    story_local: str = ""
    captions: list[Caption] = Field(default_factory=list)
    reel_lines: list[str] = Field(default_factory=list)
    prompts_covered: list[Literal["what", "how", "how_long", "special"]] = Field(
        default_factory=list
    )
    # Decides whether the studio may cut the background away (images/cutout.py).
    photo_shows: Literal["object", "flat"] = "flat"

    @field_validator("story_en", "story_hi", "story_local")
    @classmethod
    def _story(cls, v: str) -> str:
        v = v.strip()
        return v if len(v) <= 900 else v[:900].rsplit(" ", 1)[0]

    @field_validator("reel_lines")
    @classmethod
    def _lines(cls, v: list[str]) -> list[str]:
        out = []
        for line in v:
            line = line.strip()
            if line:
                out.append(line if len(line) <= 48 else line[:48].rsplit(" ", 1)[0])
        return out[:6]

    def caption_map(self) -> dict[str, dict]:
        return {c.channel: {"text": c.text, "hashtags": c.hashtags} for c in self.captions}


KIT_PROMPT = """You are the marketing helper for an Indian rural artisan or producer.

You get her voice note, in her own language, and up to three photos of one
piece she made. Make everything she needs to sell it.

Rules:
1. Use only facts she says or that are plainly visible in the photos. Never
   invent a material, a size, a place, a price, an award or a story.
2. listing: title and description in English and Hindi, as for a marketplace.
   Put what you heard, in her language, in listing.transcript.
3. story_en / story_hi / story_local: three or four sentences in first person,
   in her voice, about her and this piece. story_local is in the language she
   spoke (same as story_hi if she spoke Hindi).
4. captions: one for each channel: page, whatsapp_status, whatsapp_chat,
   instagram, facebook. whatsapp_status is one short line. whatsapp_chat is a
   warm message to people who bought from her before. instagram may carry
   hashtags. Write captions in Hindi with a short English line where it helps
   a city buyer.
5. reel_lines: four very short lines (at most six words each) in the
   language she spoke (English if she spoke English), in the order
   of her making story: what it is, how she makes it, a detail, and an
   invitation to buy. These become reel captions if she later films
   making-of clips.
6. prompts_covered: which of these she talked about: what (what it is),
   how (how she made it), how_long (how long it took), special (what makes it
   special). Only include ones she actually covered.

7. photo_shows, about the first photo only: "object" if it shows one piece
   with a shape of its own (a pot, lamp, toy, basket, box, idol, ornament, and
   also a cap, bag, shoe or cushion, even when it is knitted or sewn) with the
   whole piece in frame and background around it. A hand holding it is fine as
   long as the hand hides little of the piece. "flat" for sarees, shawls, rugs,
   cloth, paintings, close-ups, several pieces together, or a piece being worn
   by a person, and whenever you are unsure.

If the audio has no real description of a product, return empty titles and
empty stories. An empty result is correct; an invented one is not.
"""


def _client():
    if not settings.listing_api_key:
        raise ProviderUnavailableError("No Gemini key is set for kit generation")
    try:
        from google import genai
        from google.genai import types
    except ImportError as exc:
        raise ProviderUnavailableError("google-genai is not installed") from exc
    return genai.Client(api_key=settings.listing_api_key), types


def voice_part(types, audio: bytes, audio_mime: str, language_hint: str | None = None):
    """Her voice note for a Gemini prompt: Groq's transcript when Groq can hear
    the language, else the audio itself. Gemini then spends its allowance on
    writing, not listening, and a Groq outage only costs us that saving."""
    if groq.hears(language_hint):
        try:
            heard = groq.transcribe(audio, audio_mime, language_hint)
            if heard:
                return f"Her voice note, word for word (transcribed): {heard}"
        except ProviderUnavailableError as exc:
            log.warning("groq_fell_back_to_gemini", error=str(exc)[:200])
    return types.Part.from_bytes(data=audio, mime_type=audio_mime)


def generate_kit_content(
    audio: bytes,
    audio_mime: str,
    images: list[tuple[bytes, str]],
    profile: dict | None = None,
    language_hint: str | None = None,
    instruction: str | None = None,
    previous: dict | None = None,
    answers: dict[str, str] | None = None,
) -> KitContent:
    """Voice note + photos -> validated KitContent.

    `instruction` and `previous` are for revisions: "make it shorter", with the
    last kit as context, so a change does not lose what she liked.
    """
    if settings.demo_ai:
        return demo_kit_content()
    client, types = _client()

    prompt = KIT_PROMPT
    if profile:
        known = ", ".join(f"{k}: {v}" for k, v in profile.items() if v)
        if known:
            prompt += f"\nWhat we already know about her (true, may be used): {known}."
    if language_hint:
        prompt += f"\nShe most likely speaks {language_hint}."
    if previous:
        prompt += f"\nThis is a revision. The previous kit was: {previous}"
    if instruction:
        prompt += f"\nShe asked for this change: {instruction}"

    if answers:
        # She answered one question at a time; we already heard each answer.
        asked = {
            "what": "What is it?",
            "how": "How did you make it?",
            "how_long": "How long did it take?",
            "special": "What makes it special?",
            "free": "Anything else?",
            "said": "What she told us about the piece",
        }
        said = "\n".join(f"Q: {asked.get(k, k)}\nA: {v}" for k, v in answers.items())
        parts = [f"Instead of one voice note, she answered these questions:\n{said}"]
        if audio:
            parts.append(voice_part(types, audio, audio_mime, language_hint))
    else:
        parts = [voice_part(types, audio, audio_mime, language_hint)]
    parts += [types.Part.from_bytes(data=data, mime_type=mime) for data, mime in images[:3]]
    parts.append(prompt)

    # Her words as text, when we have them: enough for Groq to write from if
    # every Gemini model is out of quota or busy.
    words = parts[0] if isinstance(parts[0], str) else None
    try:
        response = gemini_call.generate(
            client,
            deadline_s=45,
            contents=parts,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=KitContent,
                http_options=types.HttpOptions(timeout=30_000),
            ),
        )
        if response.parsed is None:
            raise ProviderUnavailableError("Gemini returned no parsable kit")
        return response.parsed
    except Exception as exc:  # noqa: BLE001 - upstream raises many types
        log.error("kit_generation_failed", error=str(exc)[:300])
        if words and groq.available():
            return _groq_kit(prompt, words)
        raise ProviderUnavailableError(
            "Our writing helper is busy right now. Your answers are safe, please try again."
        ) from exc


# Only for a kit written without seeing the photo. A word list, because the
# small models call a shawl an object, and a shawl that gets cut out loses its
# cloth. Any cloth or picture word wins.
_SHAPED = re.compile(
    r"\b(cap|hat|beanie|bag|purse|shoe|sandal|slipper|chappal|jutti|mojari|pot|vase|lamp|diya"
    r"|toy|doll|basket|box|bowl|cup|mug|plate|jug|bottle|idol|statue|figurine|sculpture"
    r"|bangle|earring|cushion|pillow)(e?s)?\b",
    re.I,
)
_FLAT = re.compile(
    r"\b(shawl|stole|sar(i|ee)|dupatta|scarf|fabric|cloth|rug|carpet|mat|painting|panel|hanging"
    r"|curtain|bedsheet|quilt|blanket|cover|set|pattachitra|warli|kalamkari)(e?s)?\b",
    re.I,
)


def shows_from_title(title: str) -> Literal["object", "flat"]:
    return "object" if _SHAPED.search(title) and not _FLAT.search(title) else "flat"


def _groq_kit(prompt: str, words: str) -> KitContent:
    """The same kit from her words alone. Groq does not see the photos."""
    system = (
        f"{prompt}\nYou cannot see the photos, so photo_shows is \"flat\" and you use only "
        "her words. Reply with one JSON object that fits this JSON schema:\n"
        f"{json.dumps(KitContent.model_json_schema())}"
    )
    try:
        kit = KitContent.model_validate(groq.json_answer(system, words))
    except (ProviderUnavailableError, ValueError) as exc:
        log.error("kit_groq_failed", error=str(exc)[:300])
        raise ProviderUnavailableError(
            "Our writing helper is busy right now. Your answers are safe, please try again."
        ) from exc
    kit.photo_shows = shows_from_title(kit.listing.title_en)
    log.info("kit_written_by_groq")
    return kit


class VoiceProfile(BaseModel):
    name: str = ""
    village: str = ""
    district: str = ""
    craft: str = ""
    years_experience: int | None = None
    languages: list[str] = Field(default_factory=list)
    transcript: str = ""


# Quick models for short clips where someone is waiting on the answer.
FAST_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]

PROFILE_PROMPT = """An Indian artisan is introducing herself in her own language.
Pull out only what she says: name, village, district, craft, how many years she
has done it, and the languages she speaks (ISO codes like hi, mr, bn). Leave a
field empty if she did not say it. Put what you heard in transcript."""


PROFILE_JSON = (
    "An Indian artisan introduced herself; you get the transcript. Reply with JSON only: "
    '{"name": "", "village": "", "district": "", "craft": "", "years_experience": null, '
    '"languages": []}. Use only what she said; leave a field empty or null if she did not '
    "say it. Write names and places in Latin letters as they sound. languages are ISO "
    "codes such as hi, mr, bn, ta. years_experience is a whole number."
)


def extract_profile(audio: bytes, audio_mime: str) -> VoiceProfile:
    if settings.demo_ai:
        return VoiceProfile(
            name="Sample Maker",
            village="Demo village",
            craft="Handloom",
            years_experience=10,
            languages=["hi"],
            transcript="[demo mode]",
        )
    if groq.hears(None):
        try:
            heard = groq.transcribe(audio, audio_mime)
            if heard:
                fields = groq.json_answer(PROFILE_JSON, heard)
                fields.pop("transcript", None)
                return VoiceProfile.model_validate({**fields, "transcript": heard})
        except (ProviderUnavailableError, ValueError) as exc:
            log.warning("groq_profile_fell_back_to_gemini", error=str(exc)[:200])

    _, types = _client()
    from google import genai

    # She is waiting on the form. The default model thinks first and took 85 s
    # on Render; picking a few fields out of a short clip needs no thinking.
    # Lite models first, no thinking, 20 s per call, 35 s in all.
    client = genai.Client(
        api_key=settings.listing_api_key, http_options=types.HttpOptions(timeout=20_000)
    )
    try:
        response = gemini_call.generate(
            client,
            models=FAST_MODELS,
            deadline_s=35,
            contents=[types.Part.from_bytes(data=audio, mime_type=audio_mime), PROFILE_PROMPT],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=VoiceProfile,
                temperature=0.1,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
    except Exception as exc:  # noqa: BLE001
        raise ProviderUnavailableError(f"Profile extraction failed: {exc}") from exc
    if response.parsed is None:
        raise ProviderUnavailableError("Gemini returned no parsable profile")
    return response.parsed


class Translation(BaseModel):
    text: str
    detected_language: str = ""


def translate(text: str, target_language: str) -> Translation:
    """Short message translation. Falls back to the original text, never fails
    the request: an untranslated enquiry is still an enquiry."""
    try:
        client, types = _client()
        response = gemini_call.generate(
            client,
            contents=[
                f"Translate this message into the language with ISO code "
                f"'{target_language}'. Keep it plain and polite. Report the "
                f"source language code in detected_language.\n\n{text}"
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=Translation,
            ),
        )
        if response.parsed is not None:
            return response.parsed
    except Exception as exc:  # noqa: BLE001
        log.warning("translate_failed", error=str(exc)[:200])
    return Translation(text=text, detected_language="")


class ReplyDraft(BaseModel):
    for_buyer: str  # in the buyer's language
    for_artisan: str  # the same reply in her language, so she knows what she is sending


def draft_reply(
    buyer_message: str,
    buyer_language: str,
    artisan_language: str,
    intent: str,
    product: dict | None = None,
) -> ReplyDraft:
    """Turn her choice (yes / no / a short spoken answer) into a reply.

    Falls back to a plain template when the model is unavailable, so the reply
    helper never leaves her with nothing to send.
    """
    try:
        client, types = _client()
        response = gemini_call.generate(
            client,
            contents=[
                "Write a short, warm WhatsApp reply from an Indian artisan to a buyer.\n"
                f"Buyer wrote: {buyer_message}\n"
                f"Her answer, in brief: {intent}\n"
                f"Product facts (only use these): {product or {}}\n"
                f"Write for_buyer in language '{buyer_language}' and the same reply "
                f"for_artisan in language '{artisan_language}'. Never promise a price, "
                "date or discount she did not state. Each field holds only the message "
                "itself: no introduction, no quotation marks around it."
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ReplyDraft,
            ),
        )
        if response.parsed is not None:
            return response.parsed
    except Exception as exc:  # noqa: BLE001
        log.warning("draft_reply_failed", error=str(exc)[:200])
    return ReplyDraft(for_buyer=intent, for_artisan=intent)


class Heard(BaseModel):
    text: str = ""


def transcribe(audio: bytes, audio_mime: str) -> str:
    """Short spoken instruction to text, for "change it" requests."""
    if groq.hears(None):
        try:
            heard = groq.transcribe(audio, audio_mime)
            if heard:
                return heard  # any language: the kit prompt reads it as is
        except ProviderUnavailableError as exc:
            log.warning("groq_fell_back_to_gemini", error=str(exc)[:200])
    client, types = _client()
    try:
        response = gemini_call.generate(
            client,
            contents=[
                types.Part.from_bytes(data=audio, mime_type=audio_mime),
                "Write down exactly what this person asks to change, in English, in one sentence.",
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=Heard,
            ),
        )
    except Exception as exc:  # noqa: BLE001
        raise ProviderUnavailableError(f"Could not hear the change request: {exc}") from exc
    return response.parsed.text if response.parsed else ""


def demo_kit_content() -> KitContent:
    """Local development only (settings.demo_ai). Labelled as a sample
    everywhere it appears, so nobody mistakes it for a real listing."""
    from app.services.ai.schema import GeneratedListing

    return KitContent(
        listing=GeneratedListing(
            title_en="Sample: hand-woven cotton stole",
            title_hi="नमूना: हाथ से बुना सूती दुपट्टा",
            description_en="Demo mode sample text. Woven on a pit loom in natural cotton.",
            description_hi="डेमो नमूना। गड्ढा करघे पर प्राकृतिक सूती धागे से बुना।",
            tags=["handloom", "cotton", "stole"],
            materials=["cotton"],
            technique="handloom",
            category="textiles",
            estimated_hours=10,
            transcript="[demo mode: no AI key set]",
            detected_language="hi",
        ),
        story_en="[Sample] I weave on the loom my mother taught me on. This stole took ten hours.",
        story_hi="[नमूना] मैं उसी करघे पर बुनती हूँ जिस पर माँ ने सिखाया था। यह दुपट्टा दस घंटे में बना।",
        story_local="[नमूना] मैं उसी करघे पर बुनती हूँ जिस पर माँ ने सिखाया था।",
        captions=[
            Caption(
                channel="page", text="[Sample] Hand-woven cotton stole, ten hours on the loom."
            ),
            Caption(channel="whatsapp_status", text="[नमूना] नया दुपट्टा तैयार है"),
            Caption(channel="whatsapp_chat", text="[नमूना] नमस्ते! नया दुपट्टा बना है, देखिए।"),
            Caption(
                channel="instagram",
                text="[Sample] Ten hours on a pit loom.",
                hashtags=["handloom", "madeinindia"],
            ),
            Caption(channel="facebook", text="[Sample] New on my loom this week."),
        ],
        reel_lines=["करघे पर हाथ", "एक-एक धागा", "प्राकृतिक सूत", "आज ही मँगाइए"],
        prompts_covered=["what", "how", "how_long"],
    )
