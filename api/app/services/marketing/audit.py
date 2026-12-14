"""The audit trail behind every post that goes out under an artisan's name."""

from __future__ import annotations

import uuid

from sqlmodel import Session, col, select

from app.models.marketing import AuditLog


def record(
    session: Session,
    *,
    actor_id: uuid.UUID,
    artisan_id: uuid.UUID,
    action: str,
    entity: str,
    entity_id: uuid.UUID | str,
    before: dict | None = None,
    after: dict | None = None,
    device: str | None = None,
) -> AuditLog:
    row = AuditLog(
        actor_id=actor_id,
        artisan_id=artisan_id,
        action=action,
        entity=entity,
        entity_id=str(entity_id),
        before=before,
        after=after,
        device=(device or "")[:120] or None,
    )
    session.add(row)
    return row


def for_entity(session: Session, entity: str, entity_id: uuid.UUID | str) -> list[AuditLog]:
    return list(
        session.exec(
            select(AuditLog)
            .where(AuditLog.entity == entity, AuditLog.entity_id == str(entity_id))
            .order_by(col(AuditLog.at))
        ).all()
    )
