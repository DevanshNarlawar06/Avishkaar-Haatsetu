"""Posts: the approval gate and the channel publishers.

Nothing leaves under her name without her yes. That is a state machine, not a
flag, and it is enforced here so no client can skip it:

  draft -> awaiting_approval -> approved -> scheduled -> publishing -> published
                     |                                       |
                     +-> rejected                            +-> failed

Only the artisan herself can approve. A helper can draft and submit. The price
floor is checked at approval and again at publishing, because a price can be
edited in between.

Publishing in Phase 1 is honest about what the platforms allow:
- her maker page is published by us, for real;
- WhatsApp Status has no public API at all, and Instagram and the WhatsApp
  Business platform need Meta app review. Those channels return a share
  payload: the phone opens its share sheet with the reel and caption ready, she
  taps Share, and the app reports back with confirm-shared.
"""

from __future__ import annotations

import uuid
from abc import ABC, abstractmethod
from datetime import UTC, datetime
from urllib.parse import quote

from sqlmodel import Session, col, select

from app.core.config import settings
from app.core.errors import AppError, BelowWageFloorError, ForbiddenError
from app.models.artisan import ArtisanProfile, Role, User
from app.models.base import utcnow
from app.models.marketing import Channel, MarketingKit, Post, PostState
from app.models.product import Product, ProductStatus
from app.services.marketing import audit
from app.services.pricing.floor import compute_floor

S = PostState

TRANSITIONS: dict[PostState, set[PostState]] = {
    S.DRAFT: {S.AWAITING_APPROVAL, S.REJECTED},
    S.AWAITING_APPROVAL: {S.APPROVED, S.REJECTED, S.DRAFT},
    S.APPROVED: {S.SCHEDULED, S.PUBLISHING, S.PUBLISHED, S.FAILED},
    S.SCHEDULED: {S.PUBLISHING, S.PUBLISHED, S.FAILED, S.REJECTED},
    S.PUBLISHING: {S.PUBLISHED, S.FAILED},
    S.FAILED: {S.AWAITING_APPROVAL},
    S.PUBLISHED: set(),
    S.REJECTED: {S.DRAFT},
}


class TransitionError(AppError):
    status_code = 409
    code = "invalid_transition"


def _aware(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value


def tracked_url(post: Post) -> str:
    return f"{settings.PUBLIC_API_URL.rstrip('/')}/r/{post.short_code}"


def check_floor(session: Session, product: Product) -> None:
    """Raise if this product's price is below her wage floor.

    Uses her own hourly wage when she set one, else the default. A missing
    price is refused too: nothing goes out without one.
    """
    if product.price is None:
        raise BelowWageFloorError("Set a price before this can be posted.")
    if product.hours_of_work is None or product.material_cost is None:
        if product.price_floor is not None and product.price < product.price_floor:
            raise BelowWageFloorError(
                f"A price of {product.price} is below the fair wage floor of {product.price_floor}."
            )
        return
    profile = session.exec(
        select(ArtisanProfile).where(ArtisanProfile.user_id == product.artisan_id)
    ).first()
    floor = compute_floor(
        product.material_cost,
        product.hours_of_work,
        profile.wage_per_hour if profile else None,
    ).floor
    if product.price < floor:
        raise BelowWageFloorError(
            f"A price of {product.price} is below the fair wage floor of {floor} "
            f"for {product.hours_of_work} hours of work."
        )


def transition(
    session: Session,
    post: Post,
    to: PostState,
    actor: User,
    device: str | None = None,
    note: str | None = None,
) -> Post:
    if to not in TRANSITIONS[post.state]:
        raise TransitionError(f"A post that is {post.state} cannot become {to}.")
    before = {"state": str(post.state)}
    post.state = to
    post.updated_at = utcnow()
    if note:
        post.error = note
    session.add(post)
    audit.record(
        session,
        actor_id=actor.id,
        artisan_id=post.artisan_id,
        action=f"post.{to}",
        entity="post",
        entity_id=post.id,
        before=before,
        after={"state": str(to), "channel": str(post.channel)},
        device=device,
    )
    return post


def approve(session: Session, post: Post, actor: User, device: str | None = None) -> Post:
    """Her yes. Only she can give it; the floor is checked again here."""
    if actor.role != Role.ARTISAN or actor.id != post.artisan_id:
        raise ForbiddenError("Only the artisan herself can approve a post.")
    kit = session.get(MarketingKit, post.kit_id)
    product = session.get(Product, kit.product_id) if kit and kit.product_id else None
    if product is None:
        raise AppError("This post has no product.")
    check_floor(session, product)
    if post.state == S.DRAFT:
        transition(session, post, S.AWAITING_APPROVAL, actor, device)
    transition(session, post, S.APPROVED, actor, device)
    post.approved_by = actor.id
    post.approved_at = utcnow()
    session.add(post)
    return post


# --- Publishers ------------------------------------------------------------


class ChannelPublisher(ABC):
    """One per channel. API-based publishers slot in here later (Phase 3)."""

    channel: Channel

    @abstractmethod
    def publish(
        self, session: Session, post: Post, kit: MarketingKit, product: Product
    ) -> PostState:
        """Do the work and return the state the post ends in."""


class MakerPagePublisher(ChannelPublisher):
    channel = Channel.PAGE

    def publish(self, session, post, kit, product) -> PostState:
        product.status = ProductStatus.PUBLISHED
        product.updated_at = utcnow()
        session.add(product)
        post.share_payload = {"url": maker_item_url(session, product)}
        return S.PUBLISHED


class ShareIntentPublisher(ChannelPublisher):
    """Hand the post to the phone. She sends it from her own account."""

    def __init__(self, channel: Channel) -> None:
        self.channel = channel

    def publish(self, session, post, kit, product) -> PostState:
        link = tracked_url(post)
        caption = post.caption or ""
        hashtags = " ".join((kit.captions.get(str(post.channel)) or {}).get("hashtags", []))
        text = "\n\n".join(
            p for p in (caption, hashtags if self.channel == Channel.INSTAGRAM else "", link) if p
        )
        media = [u for u in (kit.reel_url, kit.post_image_url) if u]
        payload = {
            "channel": self.channel.value,
            "text": text,
            "link": link,
            "media_urls": media,
            # Instagram ignores text passed to the share sheet; the app copies
            # the caption to the clipboard first and tells her so.
            "copy_caption_first": self.channel == Channel.INSTAGRAM,
        }
        if self.channel in (Channel.WHATSAPP_CHAT, Channel.WHATSAPP_STATUS):
            payload["intent_url"] = f"https://wa.me/?text={quote(text)}"
        elif self.channel == Channel.FACEBOOK:
            payload["intent_url"] = f"https://www.facebook.com/sharer/sharer.php?u={quote(link)}"
        post.share_payload = payload
        return S.PUBLISHING


def publisher_for(channel: Channel | str) -> ChannelPublisher:
    # A post read back from the database carries its channel as a plain
    # string, so turn it into the enum before anyone calls .value on it.
    channel = Channel(channel)
    if channel == Channel.PAGE:
        return MakerPagePublisher()
    return ShareIntentPublisher(channel)


def maker_item_url(session: Session, product: Product) -> str:
    profile = session.exec(
        select(ArtisanProfile).where(ArtisanProfile.user_id == product.artisan_id)
    ).first()
    base = settings.PUBLIC_WEB_URL.rstrip("/")
    if profile and profile.slug:
        return f"{base}/m/{profile.slug}?item={product.id}"
    return f"{base}/m/item/{product.id}"


def publish(session: Session, post: Post, actor: User, device: str | None = None) -> Post:
    """Publish an approved (or due scheduled) post. Re-checks the floor."""
    kit = session.get(MarketingKit, post.kit_id)
    product = session.get(Product, kit.product_id) if kit and kit.product_id else None
    if kit is None or product is None:
        raise AppError("This post has no kit or product.")
    try:
        check_floor(session, product)
    except BelowWageFloorError as exc:
        transition(session, post, S.FAILED, actor, device, note=exc.message)
        raise
    end_state = publisher_for(post.channel).publish(session, post, kit, product)
    if end_state == S.PUBLISHED:
        post.published_at = utcnow()
        transition(session, post, S.PUBLISHED, actor, device)
    else:
        transition(session, post, end_state, actor, device)
    return post


def release(session: Session, post: Post, actor: User, device: str | None = None) -> Post:
    """After approval: schedule it if it is for later, else publish now."""
    when = _aware(post.scheduled_for)
    if when is not None and when > utcnow():
        return transition(session, post, S.SCHEDULED, actor, device)
    return publish(session, post, actor, device)


def publish_due(session: Session, artisan_id: uuid.UUID | None = None) -> int:
    """Publish scheduled posts whose time has come.

    Called opportunistically (on Home and the posts list) rather than by a
    clock, because Render's free tier sleeps. A worker can call it on a timer
    later. The actor recorded is the artisan, who approved it.
    """
    query = select(Post).where(Post.state == S.SCHEDULED, col(Post.scheduled_for) <= utcnow())
    if artisan_id is not None:
        query = query.where(Post.artisan_id == artisan_id)
    done = 0
    for post in session.exec(query).all():
        artisan = session.get(User, post.artisan_id)
        try:
            publish(session, post, artisan, device="scheduler")
            done += 1
        except AppError:
            continue
    if done:
        session.commit()
    return done
