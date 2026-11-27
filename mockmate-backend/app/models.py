"""
Database tables (SQLAlchemy ORM). Works on MySQL and SQLite.

Each model has a `to_dict()` that returns exactly the JSON shape the
React app expects (camelCase keys).
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:12]}"


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(value: datetime | None) -> str | None:
    return value.strftime("%Y-%m-%dT%H:%M:%S.000Z") if value else None


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("stu"))
    full_name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(190), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(30), default="")
    enrollment_number: Mapped[str] = mapped_column(String(30), default="")
    university: Mapped[str] = mapped_column(String(160), default="Navrachana University, Vadodara")
    programme: Mapped[str] = mapped_column(String(80), default="")
    semester: Mapped[str] = mapped_column(String(10), default="7")
    graduation_year: Mapped[str] = mapped_column(String(10), default="2027")
    assigned_domain_id: Mapped[str] = mapped_column(String(60), default="computer-science")
    face_registered: Mapped[bool] = mapped_column(Boolean, default=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    preferences: Mapped[dict] = mapped_column(
        JSON,
        default=lambda: {"emailReminders": True, "showLiveMetrics": True, "readQuestionsAloud": True, "reduceMotion": False},
    )

    resume: Mapped["Resume | None"] = relationship(back_populates="user", cascade="all, delete-orphan", uselist=False)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "fullName": self.full_name,
            "email": self.email,
            "phone": self.phone,
            "enrollmentNumber": self.enrollment_number,
            "university": self.university,
            "programme": self.programme,
            "semester": self.semester,
            "graduationYear": self.graduation_year,
            "assignedDomainId": self.assigned_domain_id,
            "faceRegistered": self.face_registered,
            "joinedAt": iso(self.joined_at),
            "preferences": self.preferences or {},
        }


class Resume(Base):
    __tablename__ = "resumes"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("res"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    file_name: Mapped[str] = mapped_column(String(255))
    file_size: Mapped[int] = mapped_column(Integer)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    text: Mapped[str] = mapped_column(Text, default="")
    analysis: Mapped[dict] = mapped_column(JSON)

    user: Mapped[User] = relationship(back_populates="resume")

    def to_dict(self) -> dict:
        return {
            "fileName": self.file_name,
            "fileSize": self.file_size,
            "uploadedAt": iso(self.uploaded_at),
            "analysis": self.analysis,
        }


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("int"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    domain_id: Mapped[str] = mapped_column(String(60))
    difficulty: Mapped[str] = mapped_column(String(30), default="intermediate")
    basis: Mapped[str] = mapped_column(String(20), default="resume")
    questions: Mapped[list] = mapped_column(JSON)
    # Running presence counters from camera frames (YOLO + OpenCV)
    presence: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    completed: Mapped[bool] = mapped_column(Boolean, default=False)

    answers: Mapped[list["Answer"]] = relationship(back_populates="session", cascade="all, delete-orphan")


class Answer(Base):
    """One spoken answer: Whisper transcript + delivery metrics."""

    __tablename__ = "answers"
    __table_args__ = (UniqueConstraint("session_id", "question_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("interview_sessions.id", ondelete="CASCADE"), index=True)
    question_id: Mapped[str] = mapped_column(String(60))
    transcript: Mapped[str] = mapped_column(Text, default="")
    duration_seconds: Mapped[float] = mapped_column(Float, default=0)
    word_count: Mapped[int] = mapped_column(Integer, default=0)
    pace_wpm: Mapped[int] = mapped_column(Integer, default=0)
    filler_words: Mapped[int] = mapped_column(Integer, default=0)
    clarity: Mapped[float] = mapped_column(Float, default=0)  # 0..1, from the speech model's confidence
    engine: Mapped[str] = mapped_column(String(30), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)

    session: Mapped[InterviewSession] = relationship(back_populates="answers")

    def metrics(self) -> dict:
        return {
            "durationSeconds": round(self.duration_seconds, 1),
            "words": self.word_count,
            "paceWpm": self.pace_wpm,
            "fillerWords": self.filler_words,
            "clarity": round(self.clarity, 2),
        }


class GroupDiscussion(Base):
    """One AI group discussion session (AVA, LEO, MAX, MOD and the student)."""

    __tablename__ = "group_discussions"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("gd"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    domain_id: Mapped[str] = mapped_column(String(60))
    topic: Mapped[dict] = mapped_column(JSON)
    difficulty: Mapped[str] = mapped_column(String(20), default="intermediate")
    planned_seconds: Mapped[int] = mapped_column(Integer, default=600)
    max_agent_turns: Mapped[int] = mapped_column(Integer, default=36)
    status: Mapped[str] = mapped_column(String(20), default="active")  # active | completed
    elapsed_seconds: Mapped[int] = mapped_column(Integer, default=0)
    summary: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    result_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    turns: Mapped[list["GroupDiscussionTurn"]] = relationship(
        back_populates="discussion", cascade="all, delete-orphan", order_by="GroupDiscussionTurn.seq"
    )


class GroupDiscussionTurn(Base):
    """One spoken turn. Agent turns are 'pending' until the app starts playing them."""

    __tablename__ = "group_discussion_turns"
    __table_args__ = (UniqueConstraint("discussion_id", "client_ref", name="uq_gd_turn_client_ref"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("gdt"))
    discussion_id: Mapped[str] = mapped_column(ForeignKey("group_discussions.id", ondelete="CASCADE"), index=True)
    seq: Mapped[int] = mapped_column(Integer)
    speaker: Mapped[str] = mapped_column(String(8))  # MOD | AVA | LEO | MAX | USER
    kind: Mapped[str] = mapped_column(String(20))  # intro | contribution | respond-user | invite | steer | conclusion | user
    text: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(12), default="pending")  # pending | committed | discarded
    offset_seconds: Mapped[float] = mapped_column(Float, default=0.0)  # when it was spoken, from the start
    audio_path: Mapped[str | None] = mapped_column(String(300), nullable=True)
    audio_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tts_engine: Mapped[str] = mapped_column(String(20), default="browser")
    lipsync: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    meta: Mapped[dict] = mapped_column(JSON, default=dict)  # agent: point/pointKey/respondsTo; user: metrics
    client_ref: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)

    discussion: Mapped[GroupDiscussion] = relationship(back_populates="turns")

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "seq": self.seq,
            "speaker": self.speaker,
            "kind": self.kind,
            "text": self.text,
            "status": self.status,
            "offsetSeconds": round(self.offset_seconds or 0, 1),
            "createdAt": iso(self.created_at),
        }
        if self.speaker == "USER":
            data["metrics"] = (self.meta or {}).get("metrics")
        else:
            data["respondsTo"] = (self.meta or {}).get("respondsTo")
            data["audio"] = {
                "engine": self.tts_engine,
                "url": f"/group-discussions/{self.discussion_id}/turns/{self.id}/audio" if self.audio_path else None,
                "durationMs": self.audio_ms,
            }
            data["lipSync"] = self.lipsync
        return data


class QuizAttempt(Base):
    """One assessment attempt: public snapshot + private answer key + evaluation.

    New columns are nullable so rows created before the dynamic quiz engine
    (which only stored `question_ids`) keep working; the router falls back to
    the curated bank for those legacy attempts.
    """

    __tablename__ = "quiz_attempts"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("quiz"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    question_ids: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)

    # --- Dynamic quiz engine -------------------------------------------------
    category: Mapped[str | None] = mapped_column(String(40), nullable=True)
    categories: Mapped[list | None] = mapped_column(JSON, nullable=True)
    config: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    questions: Mapped[list | None] = mapped_column(JSON, nullable=True)          # public (no answers)
    answer_key: Mapped[list | None] = mapped_column(JSON, nullable=True)         # private, never sent
    submitted_answers: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    evaluation: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    generation: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str | None] = mapped_column(String(20), nullable=True, default="in_progress")
    result_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True, default=0)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, default=utc_now)


class Result(Base):
    """A scorecard for any practice mode (interview, group discussion, quiz)."""

    __tablename__ = "results"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("r"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    mode: Mapped[str] = mapped_column(String(30))
    title: Mapped[str] = mapped_column(String(200))
    domain_id: Mapped[str] = mapped_column(String(60))
    date: Mapped[datetime] = mapped_column(DateTime, default=utc_now, index=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default="completed")
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    criteria_scores: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    question_scores: Mapped[list | None] = mapped_column(JSON, nullable=True)
    section_scores: Mapped[list | None] = mapped_column(JSON, nullable=True)
    strengths: Mapped[list] = mapped_column(JSON, default=list)
    improvements: Mapped[list] = mapped_column(JSON, default=list)
    suggestions: Mapped[list] = mapped_column(JSON, default=list)

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "mode": self.mode,
            "title": self.title,
            "domainId": self.domain_id,
            "date": iso(self.date),
            "durationSeconds": self.duration_seconds,
            "status": self.status,
            "details": self.details or {},
            "strengths": self.strengths or [],
            "improvements": self.improvements or [],
            "suggestions": self.suggestions or [],
        }
        if self.criteria_scores is not None:
            data["criteriaScores"] = self.criteria_scores
        if self.question_scores:
            data["questionScores"] = self.question_scores
        if self.section_scores is not None:
            data["sectionScores"] = self.section_scores
        return data

    def total_score(self) -> int:
        if self.mode == "quiz":
            sections = self.section_scores or []
            # Dynamic quizzes store the earned points per category; legacy
            # quizzes only stored a correct count (10 points per question).
            if any("score" in section for section in sections):
                return min(100, int(round(sum(float(section.get("score") or 0) for section in sections))))
            return sum(section.get("correct", 0) * 10 for section in sections)
        return int(sum((self.criteria_scores or {}).values()))
