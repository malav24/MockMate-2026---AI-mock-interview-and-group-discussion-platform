"""Quiz & aptitude round: 10 timed questions, 10 points each."""
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..catalog import load
from ..database import get_db
from ..dependencies import get_current_user
from ..models import QuizAttempt, Result, User

router = APIRouter(prefix="/quizzes", tags=["quiz"])


class SubmitQuizBody(BaseModel):
    answers: dict[str, int] = {}
    durationSeconds: int = 0


@router.get("/aptitude")
def get_aptitude_quiz(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    bank = load("quiz_bank")
    attempt = QuizAttempt(user_id=user.id, question_ids=[q["id"] for q in bank["questions"]])
    db.add(attempt)
    db.commit()
    return {
        "quizId": attempt.id,
        "durationSeconds": bank["durationSeconds"],
        # The correct answers never leave the server.
        "questions": [{k: v for k, v in q.items() if k != "answerIndex"} for q in bank["questions"]],
    }


@router.post("/{quiz_id}/submit")
def submit_quiz(quiz_id: str, body: SubmitQuizBody, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempt = db.get(QuizAttempt, quiz_id)
    if attempt is None or attempt.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Quiz not found.")
    bank = load("quiz_bank")
    questions = [q for q in bank["questions"] if q["id"] in attempt.question_ids]

    sections = []
    for key, label in bank["sections"].items():
        in_section = [q for q in questions if q["section"] == key]
        correct = sum(1 for q in in_section if body.answers.get(q["id"]) == q["answerIndex"])
        sections.append({"key": key, "label": label, "correct": correct, "total": len(in_section)})

    attempted = len([qid for qid in body.answers if qid in attempt.question_ids])
    strongest = max(sections, key=lambda s: s["correct"] / max(1, s["total"]))
    weakest = min(sections, key=lambda s: s["correct"] / max(1, s["total"]))
    result = Result(
        user_id=user.id,
        mode="quiz",
        title="Quiz & Aptitude — Mixed set",
        domain_id=user.assigned_domain_id,
        duration_seconds=body.durationSeconds,
        status="completed" if attempted == len(questions) else "incomplete",
        details={"questionCount": len(questions), "attempted": attempted},
        section_scores=sections,
        strengths=[f"Strongest section: {strongest['label']} ({strongest['correct']}/{strongest['total']})."],
        improvements=[f"Weakest section: {weakest['label']} ({weakest['correct']}/{weakest['total']})."]
        + ([f"{len(questions) - attempted} question(s) left unanswered."] if attempted < len(questions) else []),
        suggestions=[
            f"Practise 10 timed {weakest['label'].lower()} questions before your next attempt.",
            "Attempt every question — there is no negative marking in this round.",
        ],
    )
    db.add(result)
    db.commit()
    return result.to_dict()
