"""Optional making-of reels. A kit never needs one.

1. GET  /reels/templates          the shot lists she can choose from
2. POST /reels                    {kit_id, template} -> a plan with captions written
3. POST /reels/{id}/render        her clips (and optional photos) -> a job
4. GET  /reels/{id}               status, video and poster
"""

import uuid
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Form, Query, UploadFile
from pydantic import BaseModel
from sqlmodel import col, select

from app.api.deps import CurrentUser, SessionDep
from app.api.v1.routes.verification import sniff_type
from app.core.errors import AppError, NotFoundError
from app.models.artisan import User
from app.models.base import utcnow
from app.models.marketing import Job, MarketingKit, Reel, ReelStatus
from app.models.product import Product
from app.schemas.marketing import JobOut
from app.services.marketing import audit, jobs, media
from app.services.marketing.acting import resolve_artisan
from app.services.marketing.views import get_profile, job_out
from app.services.reels import render as renderer
from app.services.reels.planner import build_plan
from app.services.reels.runner import REEL_STEPS, run_reel_job
from app.services.reels.templates import AUDIO_MODES, MAX_SHOTS, MIN_VIDEO_SHOTS, TEMPLATES

router = APIRouter(prefix="/reels", tags=["reels"])

MAX_CLIP_BYTES = 40 * 1024 * 1024
STUCK_AFTER = timedelta(minutes=10)


class ReelCreate(BaseModel):
    kit_id: uuid.UUID
    template: str = "making_of"
    audio_mode: str = "mix"


class ReelOut(BaseModel):
    id: uuid.UUID
    kit_id: uuid.UUID
    template: str
    status: str
    audio_mode: str
    plan: dict
    video_url: str | None = None
    poster_url: str | None = None
    seconds: float | None = None
    error: str | None = None
    job: JobOut | None = None
    available: bool = True


def _give_up_if_stuck(session, reel: Reel) -> None:
    """A restart mid-render leaves a reel "rendering" with nothing working on it."""
    if reel.status != ReelStatus.RENDERING:
        return
    since = reel.updated_at.replace(tzinfo=None)
    if utcnow().replace(tzinfo=None) - since < STUCK_AFTER:
        return
    reel.status = ReelStatus.FAILED
    reel.error = "Making the reel stopped halfway. Please try again."
    session.add(reel)
    session.commit()
    session.refresh(reel)


def _out(session, reel: Reel) -> ReelOut:
    _give_up_if_stuck(session, reel)
    job = session.get(Job, reel.job_id) if reel.job_id else None
    return ReelOut(
        id=reel.id,
        kit_id=reel.kit_id,
        template=reel.template,
        status=reel.status,
        audio_mode=reel.audio_mode,
        plan=reel.plan or {},
        video_url=reel.video_url,
        poster_url=reel.poster_url,
        seconds=reel.seconds,
        error=reel.error,
        job=job_out(job) if job else None,
        available=renderer.available(),
    )


def _video_type(data: bytes) -> str | None:
    if data[4:8] == b"ftyp":
        brand = data[8:12]
        if brand in (b"heic", b"heix", b"mif1", b"msf1"):
            return None
        return (
            "video/3gpp"
            if brand.startswith(b"3g")
            else ("video/quicktime" if brand == b"qt  " else "video/mp4")
        )
    if data.startswith(b"\x1a\x45\xdf\xa3"):
        return "video/webm"
    return None


@router.get("/templates")
def templates() -> dict:
    return {
        "available": renderer.available(),
        "audio_modes": list(AUDIO_MODES),
        "min_video_shots": MIN_VIDEO_SHOTS,
        "templates": {
            key: {
                "title_hi": spec["title_hi"],
                "title_en": spec["title_en"],
                "shots": [s.__dict__ for s in spec["shots"]],
            }
            for key, spec in TEMPLATES.items()
        },
    }


@router.post("", response_model=ReelOut)
def plan_reel(
    body: ReelCreate,
    user: CurrentUser,
    session: SessionDep,
    artisan_id: uuid.UUID | None = Query(default=None),
) -> ReelOut:
    artisan = resolve_artisan(session, user, artisan_id)
    if body.audio_mode not in AUDIO_MODES:
        raise AppError(f"audio_mode must be one of {', '.join(AUDIO_MODES)}").as_http()
    kit = session.get(MarketingKit, body.kit_id)
    if kit is None or kit.artisan_id != artisan.id:
        raise NotFoundError("No such kit").as_http()
    product = session.get(Product, kit.product_id) if kit.product_id else None
    profile = get_profile(session, artisan.id)
    maker = session.get(User, artisan.id)
    # The listing model names the language ("English"); the app sends a code ("en").
    english = (kit.language or "").lower().startswith("en")
    title = None
    if product:
        title = (english and product.title_en) or product.title_hi or product.title_en
    try:
        plan = build_plan(
            body.template,
            (kit.reel_spec or {}).get("lines") or [],
            maker.name if maker and maker.name not in ("New artisan", "New user") else None,
            ", ".join(
                x
                for x in dict.fromkeys(
                    (
                        (profile.village if profile else None),
                        (profile.district if profile else None),
                    )
                )
                if x
            )
            or None,
            title,
            product.price if product else None,
        )
    except AppError as exc:
        raise exc.as_http() from exc
    reel = Reel(
        kit_id=kit.id,
        artisan_id=artisan.id,
        created_by=user.id,
        template=body.template,
        audio_mode=body.audio_mode,
        plan=plan.model_dump(),
    )
    session.add(reel)
    session.commit()
    session.refresh(reel)
    return _out(session, reel)


@router.post("/{reel_id}/render", response_model=ReelOut)
async def render_reel(
    reel_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    background: BackgroundTasks,
    clips: Annotated[list[UploadFile], File()],
    # One per clip, the plan shot it fills ("hands", "piece"...). Optional;
    # without it clips fill the shots in order.
    shot_keys: Annotated[list[str] | None, Form()] = None,
    audio_mode: Annotated[str | None, Form()] = None,
    artisan_id: Annotated[uuid.UUID | None, Form()] = None,
) -> ReelOut:
    artisan = resolve_artisan(session, user, artisan_id)
    reel = session.get(Reel, reel_id)
    if reel is None or reel.artisan_id != artisan.id:
        raise NotFoundError("No such reel").as_http()
    _give_up_if_stuck(session, reel)
    if reel.status == ReelStatus.RENDERING:
        return _out(session, reel)
    if not renderer.available():
        raise AppError("Reel making is not available on this server right now.").as_http()
    if not clips or len(clips) > MAX_SHOTS:
        raise AppError(f"Send between {MIN_VIDEO_SHOTS} and {MAX_SHOTS} clips").as_http()
    if audio_mode:
        if audio_mode not in AUDIO_MODES:
            raise AppError("Unknown audio mode").as_http()
        reel.audio_mode = audio_mode

    shots = {s["key"]: s for s in (reel.plan or {}).get("shots", [])}
    order = list(shots)
    keys = shot_keys or order[: len(clips)]
    segments: list[renderer.Segment] = []
    urls: list[str] = []
    for index, upload in enumerate(clips):
        data = await upload.read()
        if not data:
            continue
        if len(data) > MAX_CLIP_BYTES:
            raise AppError("A clip is too large. Keep each under 30 seconds.").as_http()
        kind = _video_type(data)
        is_video = kind is not None
        if not is_video:
            kind = sniff_type(data, upload.content_type, upload.filename)
            if kind is None or not kind.startswith("image/"):
                raise AppError("Clips must be videos or photos").as_http()
        key = (
            keys[index]
            if index < len(keys)
            else (order[index] if index < len(order) else f"extra{index}")
        )
        shot = shots.get(key, {})
        segments.append(
            renderer.Segment(
                data, is_video, float(shot.get("seconds", 4.0)), shot.get("caption", "")
            )
        )
        urls.append(
            media.save(
                data, media.kit_path(str(reel.kit_id), "clip", "mp4" if is_video else "jpg"), kind
            )
        )

    if sum(1 for s in segments if s.is_video) < MIN_VIDEO_SHOTS:
        raise AppError(
            f"A reel needs at least {MIN_VIDEO_SHOTS} video clips. Photos alone make "
            "a good listing, but not a reel."
        ).as_http()

    job = jobs.create_job(session, "reel", user.id, REEL_STEPS)
    reel.job_id = job.id
    reel.clip_urls = urls
    reel.status = ReelStatus.RENDERING
    reel.error = None
    reel.updated_at = utcnow()
    session.add(reel)
    audit.record(
        session,
        actor_id=user.id,
        artisan_id=artisan.id,
        action="reel.render",
        entity="reel",
        entity_id=reel.id,
        after={"clips": len(segments), "audio": reel.audio_mode},
    )
    session.commit()
    background.add_task(run_reel_job, job.id, reel.id, segments)
    session.refresh(reel)
    return _out(session, reel)


@router.get("", response_model=list[ReelOut])
def list_reels(
    user: CurrentUser,
    session: SessionDep,
    kit_id: uuid.UUID | None = Query(default=None),
    artisan_id: uuid.UUID | None = Query(default=None),
) -> list[ReelOut]:
    artisan = resolve_artisan(session, user, artisan_id)
    query = select(Reel).where(Reel.artisan_id == artisan.id)
    if kit_id:
        query = query.where(Reel.kit_id == kit_id)
    return [
        _out(session, r) for r in session.exec(query.order_by(col(Reel.created_at).desc())).all()
    ]


@router.get("/{reel_id}", response_model=ReelOut)
def get_reel(
    reel_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    artisan_id: uuid.UUID | None = Query(default=None),
) -> ReelOut:
    artisan = resolve_artisan(session, user, artisan_id)
    reel = session.get(Reel, reel_id)
    if reel is None or reel.artisan_id != artisan.id:
        raise NotFoundError("No such reel").as_http()
    return _out(session, reel)
