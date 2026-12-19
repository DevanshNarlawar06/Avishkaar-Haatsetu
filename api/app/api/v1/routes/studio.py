"""The artisan's own surfaces: jobs, profile, home, posts, enquiries, orders, helpers.

Every route here resolves who is acting for whom through
services/marketing/acting.py, so a helper can do exactly what a helper may do.
"""

import re
import secrets
import uuid
from datetime import UTC, timedelta
from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, File, Header, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlmodel import col, func, select

from app.api.deps import CurrentUser, SessionDep
from app.core.errors import AppError, BelowWageFloorError, ForbiddenError, NotFoundError
from app.models.artisan import ArtisanProfile, Role, User
from app.models.base import utcnow
from app.models.marketing import (
    AuditLog,
    Buyer,
    Channel,
    Enquiry,
    EnquiryMessage,
    EnquiryStatus,
    EventType,
    HelperLink,
    Job,
    JobStatus,
    KitStatus,
    MarketingKit,
    Order,
    Post,
    PostState,
)
from app.models.product import Product
from app.schemas.marketing import (
    AuditOut,
    DraftOut,
    DraftRequest,
    EnquiryOut,
    HelperAccept,
    HelperArtisanOut,
    HelperInviteOut,
    HomeOut,
    JobOut,
    MessageOut,
    OrderCreate,
    OrderOut,
    PostCreate,
    PostOut,
    ProfileOut,
    ProfileUpdate,
    SentRequest,
    VoiceProfileOut,
)
from app.services.ai import answers, script
from app.services.ai import kit as kit_ai
from app.services.images import avatar
from app.services.marketing import audit, events, jobs, media, posts
from app.services.marketing.acting import resolve_artisan
from app.services.marketing.views import get_profile, job_out, kit_out, post_out, profile_out

router = APIRouter(tags=["studio"])

PostStateFilter = Annotated[PostState | None, Query()]


# --- Jobs ------------------------------------------------------------------


MAX_PROFILE_PHOTO_BYTES = 12 * 1024 * 1024

# No single step takes this long, so a job this quiet is dead.
STALE = timedelta(minutes=5)


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(job_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> JobOut:
    """Poll this for the Making screen. Visible to whoever started it, and to
    the artisan the work is for."""
    job = session.get(Job, job_id)
    if job is None:
        raise NotFoundError("No such job").as_http()
    if job.owner_id != user.id:
        kit = session.exec(select(MarketingKit).where(MarketingKit.job_id == job.id)).first()
        if kit is None or kit.artisan_id != user.id:
            raise NotFoundError("No such job").as_http()
    if job.status in (JobStatus.QUEUED, JobStatus.RUNNING) and utcnow() - job.updated_at > STALE:
        # Jobs run inside the server process, so a restart kills them silently.
        # Say so, rather than leave her watching a spinner for ever.
        kit = session.exec(select(MarketingKit).where(MarketingKit.job_id == job.id)).first()
        if kit is not None and kit.status == KitStatus.PROCESSING:
            kit.status = KitStatus.READY if kit.story_hi else KitStatus.FAILED
            session.add(kit)
        jobs.fail(session, job, "This was interrupted. Please try again.")
    return job_out(job)


# --- Profile ---------------------------------------------------------------


def _slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")[:50] or "maker"


def _unique_slug(session, base: str, user_id: uuid.UUID) -> str:
    slug, n = base, 1
    while True:
        taken = session.exec(select(ArtisanProfile).where(ArtisanProfile.slug == slug)).first()
        if taken is None or taken.user_id == user_id:
            return slug
        n += 1
        slug = f"{base}-{n}"


def _ensure_profile(session, user: User) -> ArtisanProfile:
    profile = get_profile(session, user.id)
    if profile is None:
        profile = ArtisanProfile(user_id=user.id, state_code="XX")
        session.add(profile)
        session.flush()
    return profile


@router.get("/profile", response_model=ProfileOut)
def read_profile(
    user: CurrentUser, session: SessionDep, artisan_id: uuid.UUID | None = Query(default=None)
) -> ProfileOut:
    artisan = resolve_artisan(session, user, artisan_id)
    return profile_out(session, artisan)


@router.post("/profile/voice", response_model=VoiceProfileOut)
async def profile_from_voice(
    user: CurrentUser, audio: Annotated[UploadFile, File()]
) -> VoiceProfileOut:
    """She introduces herself; we fill the form for her to confirm. Saves nothing."""
    if user.role not in (Role.ARTISAN, Role.HELPER):
        raise ForbiddenError("This is for artisans and their helpers.").as_http()
    data = await audio.read()
    if not data:
        raise AppError("Empty recording").as_http()
    try:
        heard = await run_in_threadpool(
            kit_ai.extract_profile, data, (audio.content_type or "audio/wav").split(";")[0]
        )
    except AppError as exc:
        raise exc.as_http() from exc
    return VoiceProfileOut(**heard.model_dump())


@router.patch("/profile", response_model=ProfileOut)
def update_profile(
    body: ProfileUpdate,
    user: CurrentUser,
    session: SessionDep,
    artisan_id: uuid.UUID | None = Query(default=None),
) -> ProfileOut:
    artisan = resolve_artisan(session, user, artisan_id)
    data = body.model_dump(exclude_unset=True)
    if "wage_per_hour" in data and user.id != artisan.id:
        # Her wage sets the floor. Nobody else sets it.
        raise ForbiddenError("Only the artisan can set her own wage.").as_http()
    profile = _ensure_profile(session, artisan)
    name = (data.pop("name", None) or "").strip()
    name_local = (data.pop("name_local", None) or "").strip()
    spoken = data.pop("spoken_language", None)
    if spoken:
        artisan.spoken_language = spoken
    if name and not script.is_latin(name):
        # Typed or heard in her own script: that is her name as she writes
        # it, and the English form becomes the main name.
        name_local = name
        name = answers.to_latin(name, spoken or artisan.preferred_language) or name
    elif name and not name_local and name != artisan.name:
        # She changed her name and wrote it in English: the old own-script
        # form no longer matches.
        artisan.name_local = None
    if name:
        artisan.name = name
    if name_local:
        artisan.name_local = name_local
    if "preferred_language" in data and data["preferred_language"]:
        artisan.preferred_language = data.pop("preferred_language")
    else:
        data.pop("preferred_language", None)
    for field, value in data.items():
        if field == "slug":
            continue
        setattr(profile, field, value)
    wanted = data.get("slug")
    if wanted or not profile.slug:
        base = wanted or _slugify(
            " ".join(x for x in (artisan.name, profile.village) if x and x != "New artisan")
        )
        profile.slug = _unique_slug(session, base, artisan.id)
    profile.updated_at = utcnow()
    artisan.updated_at = utcnow()
    session.add(profile)
    session.add(artisan)
    audit.record(
        session,
        actor_id=user.id,
        artisan_id=artisan.id,
        action="profile.updated",
        entity="profile",
        entity_id=profile.id,
        after={k: v for k, v in data.items() if k != "languages"},
    )
    session.commit()
    return profile_out(session, artisan)


@router.post("/profile/photo", response_model=ProfileOut)
def upload_profile_photo(
    user: CurrentUser, session: SessionDep, photo: Annotated[UploadFile, File()]
) -> ProfileOut:
    """Optional. Keep her photo and draw the avatar used as her profile picture.

    Her own only: a helper does not put a face on someone else's page. The photo
    is saved first, so it survives if drawing fails. Takes tens of seconds.
    """
    if user.role != Role.ARTISAN:
        raise ForbiddenError("Only the artisan can add her photo.").as_http()
    data = photo.file.read(MAX_PROFILE_PHOTO_BYTES + 1)
    if not data:
        raise AppError("Empty photo").as_http()
    if len(data) > MAX_PROFILE_PHOTO_BYTES:
        raise AppError("This photo is too large. Use one under 12 MB.").as_http()

    folder = f"avatars/{user.id}"
    try:
        clean = avatar.prepare_photo(data)
        # Kept in her own storage folder. No row or response carries its
        # address, and the random name cannot be guessed.
        media.save(clean, f"{folder}/photo-{uuid.uuid4().hex}.jpg", "image/jpeg")
        profile = _ensure_profile(session, user)
        session.commit()  # frees the connection while the model draws

        drawn = avatar.draw(clean)
        ext, kind = ("png", "image/png") if drawn.startswith(b"\x89PNG") else ("jpg", "image/jpeg")
        profile.profile_image_path = media.save(
            drawn, f"{folder}/avatar-{uuid.uuid4().hex}.{ext}", kind
        )
    except AppError as exc:
        raise exc.as_http() from exc
    profile.updated_at = utcnow()
    session.add(profile)
    audit.record(
        session,
        actor_id=user.id,
        artisan_id=user.id,
        action="profile.avatar",
        entity="profile",
        entity_id=profile.id,
    )
    session.commit()
    return profile_out(session, user)


@router.post("/onboarding/done", response_model=ProfileOut)
def finish_onboarding(user: CurrentUser, session: SessionDep) -> ProfileOut:
    """She has picked her language, heard the story and said who she is."""
    if user.onboarded_at is None:
        user.onboarded_at = utcnow()
        user.updated_at = utcnow()
        session.add(user)
        audit.record(
            session,
            actor_id=user.id,
            artisan_id=user.id,
            action="onboarding.done",
            entity="user",
            entity_id=user.id,
        )
        session.commit()
    return profile_out(session, user)


# --- Home ------------------------------------------------------------------


@router.get("/home", response_model=HomeOut)
def home(
    user: CurrentUser, session: SessionDep, artisan_id: uuid.UUID | None = Query(default=None)
) -> HomeOut:
    """One call for the Home screen, cheap on a 2G connection."""
    artisan = resolve_artisan(session, user, artisan_id)
    posts.publish_due(session, artisan.id)
    since = events.week_start()
    week = events.counts_since(session, artisan.id, since)
    week["sold"] = session.exec(
        select(func.count())
        .select_from(Order)
        .where(Order.artisan_id == artisan.id, col(Order.created_at) >= since)
    ).one()
    week["earned"] = session.exec(
        select(func.coalesce(func.sum(Order.amount), 0)).where(
            Order.artisan_id == artisan.id, col(Order.created_at) >= since
        )
    ).one()
    pending = session.exec(
        select(Post)
        .where(Post.artisan_id == artisan.id, Post.state == PostState.AWAITING_APPROVAL)
        .order_by(col(Post.created_at).desc())
    ).all()
    kits = session.exec(
        select(MarketingKit)
        .where(MarketingKit.artisan_id == artisan.id)
        .order_by(col(MarketingKit.created_at).desc())
        .limit(6)
    ).all()
    new_enquiries = session.exec(
        select(func.count())
        .select_from(Enquiry)
        .where(Enquiry.artisan_id == artisan.id, Enquiry.status == EnquiryStatus.NEW)
    ).one()
    profile = get_profile(session, artisan.id)
    return HomeOut(
        name=artisan.name,
        name_local=artisan.name_local,
        slug=profile.slug if profile else None,
        week=week,
        opens_by_channel=events.opens_by_channel(session, artisan.id, since),
        pending_approvals=[post_out(p) for p in pending],
        kits=[kit_out(session, k) for k in kits],
        new_enquiries=new_enquiries,
        # Festival calendar is Phase 2; dates must come from a vetted source.
        next_festival=None,
        avatar_url=profile.profile_image_path if profile else None,
    )


# --- Posts -----------------------------------------------------------------


def _owned_post(session, post_id: uuid.UUID, user: User) -> Post:
    post = session.get(Post, post_id)
    if post is None:
        raise NotFoundError("No such post").as_http()
    if post.artisan_id != user.id:
        resolve_artisan(session, user, post.artisan_id)
    return post


def _new_code(session) -> str:
    while True:
        code = events.short_code()
        if session.exec(select(Post.id).where(Post.short_code == code)).first() is None:
            return code


@router.post("/posts", response_model=list[PostOut])
def create_posts(
    body: PostCreate,
    user: CurrentUser,
    session: SessionDep,
    artisan_id: uuid.UUID | None = Query(default=None),
    x_device: Annotated[str | None, Header()] = None,
) -> list[PostOut]:
    """One post per channel. A helper's posts wait for her approval; her own
    can be approved in the same call ("Yes, post it")."""
    artisan = resolve_artisan(session, user, artisan_id)
    kit = session.get(MarketingKit, body.kit_id)
    if kit is None or kit.artisan_id != artisan.id:
        raise NotFoundError("No such kit").as_http()
    if kit.status != "ready":
        raise AppError("This kit is not ready yet").as_http()

    scheduled = body.scheduled_for
    if scheduled is not None and scheduled.tzinfo is None:
        scheduled = scheduled.replace(tzinfo=UTC)

    created: list[Post] = []
    for channel in dict.fromkeys(body.channels):
        caption = (
            (kit.captions.get(channel.value) or {}).get("text") or kit.story_hi or kit.story_en
        )
        post = Post(
            kit_id=kit.id,
            artisan_id=artisan.id,
            channel=channel,
            caption=caption,
            short_code=_new_code(session),
            scheduled_for=scheduled,
            created_by=user.id,
        )
        session.add(post)
        session.flush()
        audit.record(
            session,
            actor_id=user.id,
            artisan_id=artisan.id,
            action="post.draft",
            entity="post",
            entity_id=post.id,
            after={"channel": channel.value},
            device=x_device,
        )
        posts.transition(session, post, PostState.AWAITING_APPROVAL, user, x_device)
        created.append(post)

    try:
        if body.approve and user.id == artisan.id:
            for post in created:
                posts.approve(session, post, user, x_device)
                posts.release(session, post, user, x_device)
    except BelowWageFloorError as exc:
        session.rollback()
        raise exc.as_http() from exc
    session.commit()
    return [post_out(p) for p in created]


@router.get("/posts", response_model=list[PostOut])
def list_posts(
    user: CurrentUser,
    session: SessionDep,
    state: PostStateFilter = None,
    kit_id: uuid.UUID | None = Query(default=None),
    artisan_id: uuid.UUID | None = Query(default=None),
) -> list[PostOut]:
    artisan = resolve_artisan(session, user, artisan_id)
    posts.publish_due(session, artisan.id)
    query = select(Post).where(Post.artisan_id == artisan.id)
    if state:
        query = query.where(Post.state == state)
    if kit_id:
        query = query.where(Post.kit_id == kit_id)
    return [
        post_out(p)
        for p in session.exec(query.order_by(col(Post.created_at).desc()).limit(100)).all()
    ]


@router.post("/posts/{post_id}/approve", response_model=PostOut)
def approve_post(
    post_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    x_device: Annotated[str | None, Header()] = None,
) -> PostOut:
    post = _owned_post(session, post_id, user)
    try:
        posts.approve(session, post, user, x_device)
        posts.release(session, post, user, x_device)
    except AppError as exc:
        session.rollback()
        raise exc.as_http() from exc
    session.commit()
    return post_out(post)


@router.post("/posts/{post_id}/reject", response_model=PostOut)
def reject_post(
    post_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    x_device: Annotated[str | None, Header()] = None,
) -> PostOut:
    post = _owned_post(session, post_id, user)
    if user.id != post.artisan_id:
        raise ForbiddenError("Only the artisan can turn down a post.").as_http()
    try:
        posts.transition(session, post, PostState.REJECTED, user, x_device)
    except AppError as exc:
        raise exc.as_http() from exc
    session.commit()
    return post_out(post)


@router.post("/posts/{post_id}/confirm-shared", response_model=PostOut)
def confirm_shared(
    post_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    x_device: Annotated[str | None, Header()] = None,
) -> PostOut:
    """The phone reports that she sent it from the share sheet."""
    post = _owned_post(session, post_id, user)
    if post.state == PostState.PUBLISHED:
        return post_out(post)
    try:
        posts.transition(session, post, PostState.PUBLISHED, user, x_device)
    except AppError as exc:
        raise exc.as_http() from exc
    post.published_at = utcnow()
    session.add(post)
    session.commit()
    return post_out(post)


@router.post("/posts/{post_id}/retry", response_model=PostOut)
def retry_post(post_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> PostOut:
    post = _owned_post(session, post_id, user)
    try:
        posts.transition(session, post, PostState.AWAITING_APPROVAL, user)
    except AppError as exc:
        raise exc.as_http() from exc
    post.error = None
    session.commit()
    return post_out(post)


@router.get("/posts/{post_id}/audit", response_model=list[AuditOut])
def post_audit(post_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> list[AuditOut]:
    """Who did what, readable aloud to her."""
    post = _owned_post(session, post_id, user)
    rows: list[AuditLog] = audit.for_entity(session, "post", post.id)
    names = (
        {
            u.id: u.name
            for u in session.exec(
                select(User).where(col(User.id).in_({r.actor_id for r in rows}))
            ).all()
        }
        if rows
        else {}
    )
    return [
        AuditOut(actor_id=r.actor_id, actor_name=names.get(r.actor_id), action=r.action, at=r.at)
        for r in rows
    ]


# --- Enquiries and orders --------------------------------------------------


def _enquiry_out(session, enquiry: Enquiry, with_messages: bool = False) -> EnquiryOut:
    buyer = session.get(Buyer, enquiry.buyer_id)
    product = session.get(Product, enquiry.product_id) if enquiry.product_id else None
    messages = session.exec(
        select(EnquiryMessage)
        .where(EnquiryMessage.enquiry_id == enquiry.id)
        .order_by(col(EnquiryMessage.created_at))
    ).all()
    last = messages[-1] if messages else None
    return EnquiryOut(
        id=enquiry.id,
        status=enquiry.status,
        channel=enquiry.channel,
        buyer_name=buyer.name if buyer else "Buyer",
        buyer_language=buyer.language if buyer else None,
        buyer_city=buyer.city if buyer else None,
        product_id=enquiry.product_id,
        product_title=(product.title_hi or product.title_en) if product else None,
        last_message=last.text_original if last else None,
        last_message_translated=last.text_translated if last else None,
        created_at=enquiry.created_at,
        messages=[
            MessageOut(
                direction=m.direction,
                text_original=m.text_original,
                lang=m.lang,
                text_translated=m.text_translated,
                created_at=m.created_at,
            )
            for m in messages
        ]
        if with_messages
        else [],
    )


def _owned_enquiry(session, enquiry_id: uuid.UUID, user: User) -> tuple[Enquiry, User]:
    enquiry = session.get(Enquiry, enquiry_id)
    if enquiry is None:
        raise NotFoundError("No such enquiry").as_http()
    artisan = resolve_artisan(session, user, enquiry.artisan_id)
    return enquiry, artisan


@router.get("/enquiries", response_model=list[EnquiryOut])
def list_enquiries(
    user: CurrentUser,
    session: SessionDep,
    status: EnquiryStatus | None = Query(default=None),
    artisan_id: uuid.UUID | None = Query(default=None),
) -> list[EnquiryOut]:
    artisan = resolve_artisan(session, user, artisan_id)
    query = select(Enquiry).where(Enquiry.artisan_id == artisan.id)
    if status:
        query = query.where(Enquiry.status == status)
    rows = session.exec(query.order_by(col(Enquiry.updated_at).desc()).limit(100)).all()
    return [_enquiry_out(session, e) for e in rows]


@router.get("/enquiries/{enquiry_id}", response_model=EnquiryOut)
def get_enquiry(enquiry_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> EnquiryOut:
    enquiry, _ = _owned_enquiry(session, enquiry_id, user)
    return _enquiry_out(session, enquiry, with_messages=True)


@router.post("/enquiries/{enquiry_id}/draft", response_model=DraftOut)
async def draft_enquiry_reply(
    enquiry_id: uuid.UUID, body: DraftRequest, user: CurrentUser, session: SessionDep
) -> DraftOut:
    """Her yes / no / short answer becomes a reply in the buyer's language, with
    the same reply in her language so she knows what she is sending."""
    enquiry, artisan = _owned_enquiry(session, enquiry_id, user)
    buyer = session.get(Buyer, enquiry.buyer_id)
    last_in = session.exec(
        select(EnquiryMessage)
        .where(EnquiryMessage.enquiry_id == enquiry.id, EnquiryMessage.direction == "in")
        .order_by(col(EnquiryMessage.created_at).desc())
    ).first()
    product = session.get(Product, enquiry.product_id) if enquiry.product_id else None
    facts = (
        {"title": product.title_en, "price": product.price, "material": product.material}
        if product
        else {}
    )
    draft = await run_in_threadpool(
        kit_ai.draft_reply,
        last_in.text_original if last_in else "",
        (last_in.lang if last_in else None) or (buyer.language if buyer else None) or "en",
        artisan.preferred_language or "hi",
        body.intent,
        facts,
    )
    phone = (buyer.phone_e164 or "").lstrip("+") if buyer and buyer.consent_contact else ""
    return DraftOut(
        for_buyer=draft.for_buyer,
        for_artisan=draft.for_artisan,
        wa_link=f"https://wa.me/{phone}?text={quote(draft.for_buyer)}" if phone else None,
    )


@router.post("/enquiries/{enquiry_id}/sent", response_model=EnquiryOut)
def mark_enquiry_sent(
    enquiry_id: uuid.UUID, body: SentRequest, user: CurrentUser, session: SessionDep
) -> EnquiryOut:
    enquiry, _ = _owned_enquiry(session, enquiry_id, user)
    session.add(
        EnquiryMessage(
            enquiry_id=enquiry.id, direction="out", text_original=body.text, lang=body.lang
        )
    )
    if enquiry.status == EnquiryStatus.NEW:
        enquiry.status = EnquiryStatus.REPLIED
    enquiry.updated_at = utcnow()
    session.add(enquiry)
    session.commit()
    return _enquiry_out(session, enquiry, with_messages=True)


@router.post("/orders", response_model=OrderOut)
def record_order(
    body: OrderCreate,
    user: CurrentUser,
    session: SessionDep,
    artisan_id: uuid.UUID | None = Query(default=None),
) -> OrderOut:
    """She taps "Sold". The price per piece cannot be under her floor."""
    artisan = resolve_artisan(session, user, artisan_id)
    product = session.get(Product, body.product_id)
    if product is None or product.artisan_id != artisan.id:
        raise NotFoundError("No such product").as_http()
    per_piece = body.amount // body.quantity
    if product.price_floor is not None and per_piece < product.price_floor:
        raise BelowWageFloorError(
            f"{per_piece} a piece is below your fair wage floor of {product.price_floor}."
        ).as_http()
    order = Order(
        artisan_id=artisan.id,
        product_id=product.id,
        quantity=body.quantity,
        amount=body.amount,
        channel=body.channel,
        enquiry_id=body.enquiry_id,
    )
    if body.enquiry_id:
        enquiry = session.get(Enquiry, body.enquiry_id)
        if enquiry is not None and enquiry.artisan_id == artisan.id:
            enquiry.status = EnquiryStatus.ORDERED
            order.buyer_id = enquiry.buyer_id
            session.add(enquiry)
    session.add(order)
    events.log_event(
        session, EventType.ORDER, artisan_id=artisan.id, product_id=product.id, channel=body.channel
    )
    audit.record(
        session,
        actor_id=user.id,
        artisan_id=artisan.id,
        action="order.recorded",
        entity="order",
        entity_id=order.id,
        after={"amount": body.amount, "qty": body.quantity},
    )
    session.commit()
    return OrderOut(
        id=order.id,
        product_id=order.product_id,
        quantity=order.quantity,
        amount=order.amount,
        channel=order.channel,
        created_at=order.created_at,
    )


# --- Helpers ---------------------------------------------------------------


def _invite_out(session, link: HelperLink) -> HelperInviteOut:
    helper = session.get(User, link.helper_user_id) if link.helper_user_id else None
    return HelperInviteOut(
        id=link.id,
        invite_code=link.invite_code,
        relation=link.relation,
        helper_user_id=link.helper_user_id,
        helper_name=helper.name if helper else None,
        accepted_at=link.accepted_at,
    )


@router.post("/helpers/invite", response_model=HelperInviteOut)
def invite_helper(
    user: CurrentUser,
    session: SessionDep,
    relation: str | None = Query(default=None, max_length=40),
) -> HelperInviteOut:
    if user.role != Role.ARTISAN:
        raise ForbiddenError("Only an artisan can invite a helper.").as_http()
    code = "".join(secrets.choice("23456789ABCDEFGHJKMNPQRSTUVWXYZ") for _ in range(6))
    link = HelperLink(artisan_id=user.id, relation=relation, invite_code=code)
    session.add(link)
    audit.record(
        session,
        actor_id=user.id,
        artisan_id=user.id,
        action="helper.invited",
        entity="helper_link",
        entity_id=link.id,
    )
    session.commit()
    return _invite_out(session, link)


@router.get("/helpers", response_model=list[HelperInviteOut])
def list_helpers(user: CurrentUser, session: SessionDep) -> list[HelperInviteOut]:
    links = session.exec(
        select(HelperLink).where(HelperLink.artisan_id == user.id, HelperLink.revoked_at.is_(None))  # type: ignore[union-attr]
    ).all()
    return [_invite_out(session, link) for link in links]


@router.post("/helpers/accept", response_model=HelperArtisanOut)
def accept_invite(body: HelperAccept, user: CurrentUser, session: SessionDep) -> HelperArtisanOut:
    if user.role not in (Role.HELPER, Role.BUYER):
        raise ForbiddenError("Sign in with a helper account to accept.").as_http()
    link = session.exec(
        select(HelperLink).where(HelperLink.invite_code == body.invite_code.upper())
    ).first()
    if (
        link is None
        or link.revoked_at is not None
        or (link.helper_user_id and link.helper_user_id != user.id)
    ):
        raise NotFoundError("That code is not valid").as_http()
    link.helper_user_id, link.accepted_at = user.id, utcnow()
    user.role = Role.HELPER
    session.add(link)
    session.add(user)
    audit.record(
        session,
        actor_id=user.id,
        artisan_id=link.artisan_id,
        action="helper.accepted",
        entity="helper_link",
        entity_id=link.id,
    )
    session.commit()
    artisan = session.get(User, link.artisan_id)
    profile = get_profile(session, link.artisan_id)
    return HelperArtisanOut(
        artisan_id=artisan.id,
        name=artisan.name,
        village=profile.village if profile else None,
        craft=profile.craft if profile else None,
    )


@router.get("/helpers/artisans", response_model=list[HelperArtisanOut])
def my_artisans(user: CurrentUser, session: SessionDep) -> list[HelperArtisanOut]:
    links = session.exec(
        select(HelperLink).where(
            HelperLink.helper_user_id == user.id, HelperLink.revoked_at.is_(None)
        )  # type: ignore[union-attr]
    ).all()
    out = []
    for link in links:
        artisan = session.get(User, link.artisan_id)
        profile = get_profile(session, link.artisan_id)
        out.append(
            HelperArtisanOut(
                artisan_id=artisan.id,
                name=artisan.name,
                village=profile.village if profile else None,
                craft=profile.craft if profile else None,
            )
        )
    return out


@router.delete("/helpers/{link_id}", response_model=HelperInviteOut)
def revoke_helper(link_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> HelperInviteOut:
    link = session.get(HelperLink, link_id)
    if link is None or link.artisan_id != user.id:
        raise NotFoundError("No such helper").as_http()
    link.revoked_at = utcnow()
    session.add(link)
    audit.record(
        session,
        actor_id=user.id,
        artisan_id=user.id,
        action="helper.revoked",
        entity="helper_link",
        entity_id=link.id,
    )
    session.commit()
    return _invite_out(session, link)


__all__ = ["router", "Channel"]
