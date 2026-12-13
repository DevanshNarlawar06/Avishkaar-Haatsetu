"""Who is acting for whom.

An artisan acts for herself. A helper acts for an artisan who invited them and
has not revoked the link. Everyone else is refused. Routes call this rather
than trusting an artisan_id from the client.
"""

from __future__ import annotations

import uuid

from sqlmodel import Session, select

from app.core.errors import ForbiddenError
from app.models.artisan import Role, User
from app.models.marketing import HelperLink


def active_link(session: Session, artisan_id: uuid.UUID, helper_id: uuid.UUID) -> HelperLink | None:
    return session.exec(
        select(HelperLink).where(
            HelperLink.artisan_id == artisan_id,
            HelperLink.helper_user_id == helper_id,
            HelperLink.accepted_at.is_not(None),  # type: ignore[union-attr]
            HelperLink.revoked_at.is_(None),  # type: ignore[union-attr]
        )
    ).first()


def resolve_artisan(session: Session, user: User, artisan_id: uuid.UUID | None) -> User:
    if user.role == Role.ARTISAN:
        if artisan_id is not None and artisan_id != user.id:
            raise ForbiddenError("You can only work on your own account.").as_http()
        return user
    if user.role == Role.HELPER:
        if artisan_id is None:
            raise ForbiddenError("Say which artisan you are helping (artisan_id).").as_http()
        if active_link(session, artisan_id, user.id) is None:
            raise ForbiddenError("You are not a helper for this artisan.").as_http()
        artisan = session.get(User, artisan_id)
        if artisan is None or artisan.role != Role.ARTISAN:
            raise ForbiddenError("No such artisan.").as_http()
        return artisan
    raise ForbiddenError("This is for artisans and their helpers.").as_http()
