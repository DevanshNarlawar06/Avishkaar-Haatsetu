"""Her name in her own script, and the language she speaks.

Hand-written. upgrade() only adds two nullable columns.

Revision ID: c4d0_name_local
Revises: c3d0_media_files
Create Date: 2026-12-16
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c4d0_name_local"
down_revision: str | None = "c3d0_media_files"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("name_local", sa.String(length=120), nullable=True))
    op.add_column("users", sa.Column("spoken_language", sa.String(length=8), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "spoken_language")
    op.drop_column("users", "name_local")
