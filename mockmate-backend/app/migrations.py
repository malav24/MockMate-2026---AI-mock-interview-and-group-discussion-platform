"""Safe, idempotent schema upgrades run at start-up.

The project historically used ``Base.metadata.create_all``. That creates new
tables but never adds columns to a table that already exists, so an installed
database would be missing the dynamic-quiz columns. This module adds only the
missing columns (never drops or rewrites anything), which keeps existing
students, resumes, sessions and results intact.

Production deployments can also use the Alembic migration in
``mockmate-backend/alembic/versions``; both paths produce the same schema.
"""
import logging

from sqlalchemy import inspect, text

logger = logging.getLogger("mockmate.migrations")

# column name -> (sqlite type, mysql type)
_QUIZ_ATTEMPT_COLUMNS = {
    "category": ("VARCHAR(40)", "VARCHAR(40)"),
    "categories": ("TEXT", "JSON"),
    "config": ("TEXT", "JSON"),
    "questions": ("TEXT", "JSON"),
    "answer_key": ("TEXT", "JSON"),
    "submitted_answers": ("TEXT", "JSON"),
    "evaluation": ("TEXT", "JSON"),
    "generation": ("TEXT", "JSON"),
    "score": ("FLOAT", "FLOAT"),
    "max_score": ("FLOAT", "FLOAT"),
    "status": ("VARCHAR(20)", "VARCHAR(20)"),
    "result_id": ("VARCHAR(32)", "VARCHAR(32)"),
    "duration_seconds": ("INTEGER", "INTEGER"),
    "started_at": ("DATETIME", "DATETIME"),
    "expires_at": ("DATETIME", "DATETIME"),
    "submitted_at": ("DATETIME", "DATETIME"),
    "completed_at": ("DATETIME", "DATETIME"),
    "updated_at": ("DATETIME", "DATETIME"),
}


def _column_type(dialect: str, sqlite_type: str, mysql_type: str) -> str:
    return mysql_type if dialect.startswith("mysql") else sqlite_type


def ensure_schema(engine) -> list[str]:
    """Adds missing quiz columns. Returns the names of the columns added."""
    inspector = inspect(engine)
    if "quiz_attempts" not in inspector.get_table_names():
        return []

    existing = {column["name"] for column in inspector.get_columns("quiz_attempts")}
    dialect = engine.dialect.name
    added: list[str] = []

    with engine.begin() as connection:
        for name, (sqlite_type, mysql_type) in _QUIZ_ATTEMPT_COLUMNS.items():
            if name in existing:
                continue
            column_type = _column_type(dialect, sqlite_type, mysql_type)
            connection.execute(text(f"ALTER TABLE quiz_attempts ADD COLUMN {name} {column_type}"))
            added.append(name)

        # Give legacy rows a sensible status; never overwrite a real one.
        if "status" in added:
            connection.execute(text("UPDATE quiz_attempts SET status = 'in_progress' WHERE status IS NULL"))

    if added:
        logger.info("Added quiz_attempts columns: %s", ", ".join(added))
    return added
