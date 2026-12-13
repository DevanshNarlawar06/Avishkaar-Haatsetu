"""Counting what buyers actually do.

We count opens of links and pages, never impressions. WhatsApp Status and
Instagram do not tell us who saw a post, so the app says "42 people opened
it", not "42 people saw it".
"""

from __future__ import annotations

import hashlib
import secrets
import string
import uuid
from datetime import datetime, timedelta

from sqlmodel import Session, col, func, select

from app.core.config import settings
from app.models.base import utcnow
from app.models.marketing import Event, EventType

# No 0/O or 1/l/I: these get read aloud and typed by hand.
_ALPHABET = "".join(c for c in string.ascii_letters + string.digits if c not in "0O1lI")


def short_code(length: int = 7) -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(length))


def hash_ip(ip: str | None) -> str | None:
    if not ip:
        return None
    return hashlib.sha256(f"{ip}|{settings.SECRET_KEY}".encode()).hexdigest()[:32]


def log_event(
    session: Session,
    type: EventType,
    *,
    artisan_id: uuid.UUID | None = None,
    product_id: uuid.UUID | None = None,
    post_id: uuid.UUID | None = None,
    channel: str | None = None,
    ip: str | None = None,
    user_agent: str | None = None,
) -> Event:
    event = Event(
        type=type,
        artisan_id=artisan_id,
        product_id=product_id,
        post_id=post_id,
        channel=channel,
        ip_hash=hash_ip(ip),
        user_agent=(user_agent or "")[:300] or None,
    )
    session.add(event)
    return event


def week_start(now: datetime | None = None) -> datetime:
    now = now or utcnow()
    start = now - timedelta(days=now.weekday())
    return start.replace(hour=0, minute=0, second=0, microsecond=0)


def counts_since(session: Session, artisan_id: uuid.UUID, since: datetime) -> dict[str, int]:
    rows = session.exec(
        select(Event.type, func.count())
        .where(Event.artisan_id == artisan_id, col(Event.at) >= since)
        .group_by(Event.type)
    ).all()
    out = {t.value: 0 for t in EventType}
    for kind, n in rows:
        out[str(kind)] = n
    # "Opened" is what the artisan sees: a page view or a click on her link.
    out["opens"] = out[EventType.PAGE_VIEW.value] + out[EventType.LINK_CLICK.value]
    return out


def opens_by_channel(session: Session, artisan_id: uuid.UUID, since: datetime) -> dict[str, int]:
    rows = session.exec(
        select(Event.channel, func.count())
        .where(
            Event.artisan_id == artisan_id,
            col(Event.at) >= since,
            col(Event.type).in_([EventType.LINK_CLICK, EventType.PAGE_VIEW]),
        )
        .group_by(Event.channel)
    ).all()
    return {(channel or "direct"): n for channel, n in rows}
