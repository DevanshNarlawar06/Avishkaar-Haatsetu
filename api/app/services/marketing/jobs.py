"""Background jobs with step-by-step progress.

Phase 1 runs jobs in-process through FastAPI BackgroundTasks, so Render's free
tier needs no second service. The table is shaped so a separate worker can
later claim rows with SELECT ... FOR UPDATE SKIP LOCKED without a schema change.
"""

from __future__ import annotations

import uuid
from collections.abc import Iterable

from sqlmodel import Session

from app.models.base import utcnow
from app.models.marketing import Job, JobStatus

PENDING, RUNNING, DONE, SKIPPED, FAILED = "pending", "running", "done", "skipped", "failed"


def create_job(session: Session, kind: str, owner_id: uuid.UUID, steps: Iterable[str]) -> Job:
    job = Job(
        kind=kind,
        owner_id=owner_id,
        steps=[{"key": key, "state": PENDING} for key in steps],
    )
    session.add(job)
    session.flush()
    return job


def set_step(
    session: Session,
    job: Job,
    key: str,
    state: str,
    note: str | None = None,
    reason: str | None = None,
) -> None:
    """Mark one step and commit at once, so a poll sees it immediately."""
    steps = []
    for step in job.steps:
        step = dict(step)
        if step["key"] == key:
            step["state"] = state
            if note:
                step["note"] = note[:200]
            if reason:
                step["reason"] = reason[:40]
        steps.append(step)
    # Reassign rather than mutate: a JSON column does not notice in-place edits.
    job.steps = steps
    if job.status == JobStatus.QUEUED:
        job.status = JobStatus.RUNNING
    job.updated_at = utcnow()
    session.add(job)
    session.commit()


def finish(session: Session, job: Job, result_ref: str | None = None) -> None:
    job.status = JobStatus.DONE
    job.result_ref = result_ref
    job.updated_at = utcnow()
    session.add(job)
    session.commit()


def fail(session: Session, job: Job, error: str) -> None:
    job.status = JobStatus.FAILED
    job.error = error[:500]
    job.steps = [
        {**step, "state": FAILED} if step["state"] in (PENDING, RUNNING) else step
        for step in job.steps
    ]
    job.updated_at = utcnow()
    session.add(job)
    session.commit()
