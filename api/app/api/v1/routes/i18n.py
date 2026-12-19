"""Languages and translation for the web app's language switch.

Public on purpose: the landing page and onboarding are read before anyone has
signed in. Kept cheap and bounded: a cap on lines and characters per call, a
per-address limit, and the service caches every line it has translated.
"""

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, Field

from app.api.deps import CurrentUser, SessionDep
from app.api.v1.routes.public import _limit
from app.core.errors import AppError
from app.services.i18n import speech
from app.services.i18n import translate as tx
from app.services.i18n.languages import BY_CODE, LANGUAGES

router = APIRouter(prefix="/i18n", tags=["i18n"])

MAX_LINES = 80
MAX_CHARS = 12_000


class LanguageOut(BaseModel):
    code: str
    english: str
    native: str
    rtl: bool


class LanguagesOut(BaseModel):
    provider: str
    languages: list[LanguageOut]


class TranslateIn(BaseModel):
    target: str = Field(max_length=8)
    source: str = Field(default="en", max_length=8)
    texts: list[str] = Field(max_length=MAX_LINES)


class SpeakIn(BaseModel):
    language: str = Field(max_length=8)
    text: str = Field(min_length=1, max_length=1000)


class TranslateOut(BaseModel):
    target: str
    texts: list[str]


@router.get("/languages", response_model=LanguagesOut)
def languages() -> LanguagesOut:
    return LanguagesOut(
        provider=tx.provider_name(),
        languages=[
            LanguageOut(code=x.code, english=x.english, native=x.native, rtl=x.rtl)
            for x in LANGUAGES
        ],
    )


@router.post("/translate", response_model=TranslateOut)
def translate(body: TranslateIn, request: Request) -> TranslateOut:
    if body.target not in BY_CODE or body.source not in BY_CODE:
        raise AppError("Unknown language").as_http()
    if sum(len(t) for t in body.texts) > MAX_CHARS:
        raise AppError("Too much text in one call").as_http()
    _limit(request, "i18n", per_minute=30)
    texts = tx.translate_many(body.texts, body.target, body.source)
    return TranslateOut(target=body.target, texts=texts)


@router.post("/speak", response_class=Response)
def speak(body: SpeakIn, request: Request, user: CurrentUser, session: SessionDep) -> Response:
    """A WAV of the text. Signed in only: speech has a small daily allowance."""
    text = body.text.strip()
    if body.language not in BY_CODE or not text:
        raise AppError("Unknown language or empty text").as_http()
    _limit(request, f"speak:{user.id}", per_minute=20)
    try:
        audio = speech.speak(session, text, body.language)
    except AppError as exc:
        raise exc.as_http() from exc
    return Response(audio, media_type="audio/wav")
