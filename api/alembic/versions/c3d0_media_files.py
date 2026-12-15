"""Media files in the database, for a server whose disk does not last.

Hand-written. upgrade() only adds one table.

Revision ID: c3d0_media_files
Revises: b2d0_onboarding
Create Date: 2026-12-15
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c3d0_media_files"
down_revision: str | None = "b2d0_onboarding"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    # scripts/dev_local.py creates missing tables, and a laptop pointed at the
    # shared database may have done so before this ran.
    if op.get_context().as_sql or not sa.inspect(bind).has_table("media_files"):
        op.create_table(
            "media_files",
            sa.Column("path", sa.String(300), primary_key=True),
            sa.Column("content_type", sa.String(100), nullable=False),
            sa.Column("data", sa.LargeBinary(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
    # Like every other table: only the API's own role reads it. No policies,
    # so Supabase's public keys get nothing.
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TABLE media_files ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("media_files")
