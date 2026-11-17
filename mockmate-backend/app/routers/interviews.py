"""
AI mock interview:
  create session (questions) → answers (audio → Whisper) and camera frames
  (YOLO + OpenCV) during the session → complete (scorecard).
"""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai import question_engine, scoring, speech, vision
from ..catalog import domain_by_id
from ..config import get_settings
from ..database import get_db
from ..dependencies import get_current_user
from ..models import Answer, InterviewSession, Result, User

router = APIRouter(prefix="/interviews", tags=["interviews"])
settings = get_settings()

DIFFICULTY_LABELS = {"beginner": "Beginner", "intermediate": "Intermediate", "advanced": "Advanced"}


class CreateInterviewBody(BaseModel):
    domainId: str | None = None
    difficulty: str = "intermediate"
    basis: str = "resume"
    questionCount: int = Field(5, ge=1, le=question_engine.MAX_QUESTIONS)  # 1–15
    instructions: str = Field("", max_length=500)


class CompleteInterviewBody(BaseModel):
    answeredCount: int = 0
    durationSeconds: int = 0
    fillerWordCount: int = 0
    integrityWarnings: int = 0


def _get_session(session_id: str, user: User, db: Session) -> InterviewSession:
    session = db.get(InterviewSession, session_id)
    if session is None or session.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Interview session not found.")
    return session


@router.post("")
def create_interview(body: CreateInterviewBody, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    domain_id = body.domainId or user.assigned_domain_id
    resume = user.resume.analysis if user.resume else None
    basis = body.basis if body.basis in {"resume", "domain"} else "domain"
    questions = question_engine.generate(
        domain_id, body.difficulty, basis, body.questionCount, resume, body.instructions, programme=user.programme
    )
    session = InterviewSession(
        user_id=user.id, domain_id=domain_id, difficulty=body.difficulty, basis=basis, questions=questions, presence={}
    )
    db.add(session)
    db.commit()
    return {"sessionId": session.id, "questions": questions}


@router.post("/{session_id}/answers")
def submit_answer(
    session_id: str,
    questionId: str = Form(...),
    audio: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Transcribes one spoken answer with Whisper and measures its delivery."""
    session = _get_session(session_id, user, db)
    data = audio.file.read()
    if len(data) > settings.max_audio_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "This recording is too long.")

    analysis = speech.analyse_answer(data)
    answer = db.scalar(select(Answer).where(Answer.session_id == session.id, Answer.question_id == questionId))
    answer = answer or Answer(session_id=session.id, question_id=questionId)  # re-recording replaces the answer
    answer.transcript = analysis["transcript"]
    answer.duration_seconds = analysis["durationSeconds"]
    answer.word_count = analysis["words"]
    answer.pace_wpm = analysis["paceWpm"]
    answer.filler_words = analysis["fillerWords"]
    answer.clarity = analysis["clarity"]
    answer.engine = analysis["engine"]
    db.add(answer)
    db.commit()
    return {"transcript": answer.transcript, "metrics": answer.metrics(), "engine": answer.engine}


@router.post("/{session_id}/frames")
def submit_frame(
    session_id: str,
    frame: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Analyses one camera frame for presence. The image is discarded straight away."""
    session = _get_session(session_id, user, db)
    signals = vision.analyse_frame(frame.file.read())
    if not signals.get("valid"):
        return {"valid": False}

    stats = dict(session.presence or {})
    stats["frames"] = stats.get("frames", 0) + 1
    stats["facePresent"] = stats.get("facePresent", 0) + int(signals["facePresent"])
    stats["looking"] = stats.get("looking", 0) + int(signals["lookingAtCamera"])
    stats["phone"] = stats.get("phone", 0) + int(signals["phoneDetected"])
    stats["multiplePeople"] = stats.get("multiplePeople", 0) + int(signals["peopleCount"] > 1)
    session.presence = stats  # reassign so the JSON column is saved
    db.commit()
    return {key: signals[key] for key in ("facePresent", "lookingAtCamera", "peopleCount", "phoneDetected")}


@router.post("/{session_id}/complete")
def complete_interview(
    session_id: str,
    body: CompleteInterviewBody,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = _get_session(session_id, user, db)
    answers = {answer.question_id: answer for answer in session.answers}
    questions = session.questions or []
    domain = domain_by_id(session.domain_id)

    pairs = [{"question": q["text"], "answer": answers[q["id"]].transcript if q["id"] in answers else ""} for q in questions]
    content = scoring.score_content(pairs, f"Domain: {domain['name']}. Difficulty: {session.difficulty}.")
    delivery = scoring.score_delivery([
        {"words": a.word_count, "paceWpm": a.pace_wpm, "fillerWords": a.filler_words, "clarity": a.clarity}
        for a in answers.values()
    ])
    presence = scoring.score_presence(session.presence or {}, body.integrityWarnings)
    presence_note = None if presence["frames"] else "Your camera was off, so Presence could not be measured accurately."
    card = scoring.build_scorecard(content, delivery, presence, tab_switches=body.integrityWarnings, presence_note=presence_note)

    answered = sum(1 for p in pairs if p["answer"]) or len(answers)
    result = Result(
        user_id=user.id,
        mode="interview",
        title=f"Mock Interview — {domain['name']}",
        domain_id=session.domain_id,
        duration_seconds=body.durationSeconds,
        status="completed" if answered >= len(questions) else "incomplete",
        details={
            "difficulty": DIFFICULTY_LABELS.get(session.difficulty, session.difficulty.title()),
            "questionCount": len(questions),
            "answered": answered,
            "basis": "Resume + domain" if session.basis == "resume" else "Domain only",
        },
        criteria_scores=card["criteriaScores"],
        question_scores=[{"label": f"Q{i + 1}", "score": s} for i, s in enumerate(content["perQuestion"])],
        strengths=card["strengths"],
        improvements=card["improvements"],
        suggestions=card["suggestions"],
    )
    session.completed = True
    db.add(result)
    db.commit()
    return result.to_dict()
