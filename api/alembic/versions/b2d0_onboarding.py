"""Onboarding: remember when a person finished it.

Hand-written. upgrade() only adds one nullable column.

Revision ID: b2d0_onboarding
Revises: a1c0_haath_katha
Create Date: 2026-12-14
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "b2d0_onboarding"
down_revision: str | None = "a1c0_haath_katha"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("onboarded_at", sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "onboarded_at")
