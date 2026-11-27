"""Extend quiz_attempts for the dynamic, AI-generated assessment engine.

This migration is additive: it only adds columns and never drops or rewrites
existing rows. It is safe to run against a database created by the API's
``Base.metadata.create_all`` bootstrap.

Revision ID: 20261126_0001
Revises:
Create Date: 2026-11-26
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261126_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


_COLUMNS = (
    ("category", sa.String(40)),
    ("categories", sa.JSON()),
    ("config", sa.JSON()),
    ("questions", sa.JSON()),
    ("answer_key", sa.JSON()),
    ("submitted_answers", sa.JSON()),
    ("evaluation", sa.JSON()),
    ("generation", sa.JSON()),
    ("score", sa.Float()),
    ("max_score", sa.Float()),
    ("status", sa.String(20)),
    ("result_id", sa.String(32)),
    ("duration_seconds", sa.Integer()),
    ("started_at", sa.DateTime()),
    ("expires_at", sa.DateTime()),
    ("submitted_at", sa.DateTime()),
    ("completed_at", sa.DateTime()),
    ("updated_at", sa.DateTime()),
)


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "quiz_attempts" not in inspector.get_table_names():
        # The application creates the base table at start-up; nothing to
        # extend on a database that has never run MockMate.
        return

    existing = {column["name"] for column in inspector.get_columns("quiz_attempts")}
    for name, column_type in _COLUMNS:
        if name not in existing:
            op.add_column("quiz_attempts", sa.Column(name, column_type, nullable=True))

    if "status" not in existing:
        op.execute("UPDATE quiz_attempts SET status = 'in_progress' WHERE status IS NULL")


def downgrade() -> None:
    # Deliberately a no-op: dropping these columns would delete attempt data.
    # Restore a backup if you truly need to roll the schema back.
    pass
