"""
Creates the sample candidate account (Demo Candidate) with a practice history,
so a fresh installation has something to show. Runs at start-up and only
inserts data that is missing.
"""
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from .catalog import load
from .models import Result, User
from .security import hash_password

DEMO_ID = "stu-1042"
DEMO_NAME = "Demo Candidate"
DEMO_EMAIL = "candidate@mockmate.app"
DEMO_PASSWORD = "Demo@1234"


def _parse_date(value: str) -> datetime:
    return datetime.strptime(value.replace("Z", ""), "%Y-%m-%dT%H:%M:%S.%f")


def seed_demo_data(db: Session) -> None:
    existing = db.get(User, DEMO_ID)
    if existing is not None:
        # Keep the sample account's public identity generic (older databases may differ).
        if existing.full_name != DEMO_NAME or existing.email != DEMO_EMAIL:
            existing.full_name, existing.email = DEMO_NAME, DEMO_EMAIL
            db.commit()
        return

    user = User(
        id=DEMO_ID,
        full_name=DEMO_NAME,
        email=DEMO_EMAIL,
        password_hash=hash_password(DEMO_PASSWORD),
        phone="+91 98250 41234",
        enrollment_number="23000417",
        programme="B.Tech Civil",
        semester="7",
        graduation_year="2027",
        assigned_domain_id="civil-engineering",
        face_registered=True,
        joined_at=datetime(2026, 7, 21, 10, 30),
    )
    db.add(user)
    db.flush()  # the user row must exist before its results (foreign key)

    for sample in load("sample_results"):
        db.add(Result(
            id=sample["id"],
            user_id=user.id,
            mode=sample["mode"],
            title=sample["title"],
            domain_id=sample["domainId"],
            date=_parse_date(sample["date"]),
            duration_seconds=sample["durationSeconds"],
            status=sample["status"],
            details=sample.get("details", {}),
            criteria_scores=sample.get("criteriaScores"),
            question_scores=sample.get("questionScores"),
            section_scores=sample.get("sectionScores"),
            strengths=sample.get("strengths", []),
            improvements=sample.get("improvements", []),
            suggestions=sample.get("suggestions", []),
        ))
    db.commit()
