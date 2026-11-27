"""Quiz & aptitude engine.

Preserved endpoint
------------------
GET  /quizzes/aptitude              the original 10-question curated round
POST /quizzes/{id}/submit           original body {answers: {id: optionIndex}}

Dynamic endpoints
-----------------
GET  /quizzes/catalog               categories, topics, formats, languages, capabilities
POST /quizzes/generate              AI-generated assessment
GET  /quizzes/{id}                  public snapshot (answers never leave the server)
POST /quizzes/{id}/submit           hybrid evaluation (idempotent)
GET  /quizzes/{id}/result           scorecard for one attempt
GET  /quizzes/{id}/review           per-question review, only after submission
GET  /quizzes/history               submitted attempts for the student
GET  /quizzes/analytics             student-scoped analytics from submitted attempts
POST /quizzes/{id}/retry            new attempt with the same configuration
"""
from __future__ import annotations

import json
from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai import providers, quiz_generator
from ..ai.provider_types import FALLBACK_GENERATED
from ..catalog import load, quiz_catalog
from ..config import get_settings
from ..database import get_db
from ..dependencies import get_current_user
from ..models import QuizAttempt, Result, User, iso, utc_now
from ..services import quiz_evaluator, rate_limit, sandbox

router = APIRouter(prefix="/quizzes", tags=["quiz"])
settings = get_settings()

_PRIVATE_QUESTION_FIELDS = {
    "answerIndex", "correctIndex", "correctIndices", "correctAnswer", "correctValue",
    "tolerance", "modelAnswer", "rubric", "explanation", "testCases", "referenceSolution",
    "keyPoints", "answer",
}


# --------------------------------------------------------------------------- request bodies


class GenerateQuizBody(BaseModel):
    category: str | None = None
    categories: list[str] = []
    topics: list[str] = []
    questionCount: int = Field(10, ge=1, le=100)
    difficulty: str = "mixed"
    formats: list[str] = []
    allowMultiSelect: bool = False
    durationSeconds: int = Field(900, ge=60, le=86400)
    language: str = "python"
    basis: str = "general"
    distribution: str = "balanced"
    categoryDistribution: dict[str, int] = {}


class SubmitQuizBody(BaseModel):
    answers: dict[str, Any] = {}
    durationSeconds: int = Field(0, ge=0, le=86400)
    submissionId: str | None = Field(None, max_length=80)


# --------------------------------------------------------------------------- helpers


def _get_attempt(quiz_id: str, user: User, db: Session) -> QuizAttempt:
    attempt = db.get(QuizAttempt, quiz_id)
    if attempt is None or attempt.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Quiz not found.")
    return attempt


def _get_result(attempt: QuizAttempt, user: User, db: Session) -> Result:
    if not attempt.result_id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Submit the assessment before opening the result.")
    result = db.get(Result, attempt.result_id)
    if result is None or result.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Result not found.")
    return result


def _public_question(question: dict) -> dict:
    return {key: value for key, value in question.items() if key not in _PRIVATE_QUESTION_FIELDS}


def _remaining_seconds(attempt: QuizAttempt) -> int:
    if attempt.expires_at is None:
        return int(attempt.duration_seconds or 0)
    return max(0, int((attempt.expires_at - utc_now()).total_seconds()))


def _is_expired(attempt: QuizAttempt) -> bool:
    return bool(attempt.expires_at and attempt.expires_at <= utc_now())


def _public_generation(generation: dict | None) -> dict:
    generation = generation or {}
    allowed = (
        "engine", "status", "provider", "providers", "verificationProvider", "model",
        "verified", "attempts", "providerAttempts", "fallbackCount",
        "requested", "generated", "warnings", "generatedAt", "resumeUsed",
        "categories", "topics",
    )
    return {key: generation.get(key) for key in allowed if key in generation}


def _attempt_payload(attempt: QuizAttempt) -> dict:
    config = attempt.config or {}
    return {
        "quizId": attempt.id,
        "status": attempt.status or "in_progress",
        "category": attempt.category or config.get("category") or "aptitude",
        "categories": attempt.categories or config.get("categories") or ["aptitude"],
        "config": config,
        "durationSeconds": int(attempt.duration_seconds or config.get("durationSeconds") or 0),
        "remainingSeconds": _remaining_seconds(attempt),
        "expired": _is_expired(attempt),
        "startedAt": iso(attempt.started_at),
        "expiresAt": iso(attempt.expires_at),
        "questions": [_public_question(question) for question in attempt.questions or []],
        "generation": _public_generation(attempt.generation),
        "resultId": attempt.result_id,
        "score": attempt.score,
        "maxScore": attempt.max_score,
        # The runner warns students when a format cannot be graded. This is
        # capability metadata only — no answer keys or hidden tests.
        "capabilities": {
            **providers.get_quiz_ai().capabilities(),
            "codingEvaluation": sandbox.status().get("available", False),
        },
    }


def _legacy_questions(attempt: QuizAttempt) -> tuple[list[dict], list[dict]]:
    """Builds a snapshot for rows created before the dynamic engine."""
    bank = load("quiz_bank")
    selected = set(attempt.question_ids or [])
    items = [item for item in bank["questions"] if not selected or item["id"] in selected]
    questions, keys = [], []
    for item in items:
        questions.append({
            "id": item["id"],
            "section": item["section"],
            "category": "aptitude",
            "topic": bank["sections"].get(item["section"], "Quantitative"),
            "subtopic": None,
            "difficulty": "medium",
            "format": "mcq",
            "text": item["text"],
            "options": list(item["options"]),
            "multiSelect": False,
            "points": 10,
        })
        keys.append({
            "id": item["id"],
            "format": "mcq",
            "multiSelect": False,
            "correctIndex": item["answerIndex"],
            "correctIndices": [],
            "explanation": f"The correct answer is “{item['options'][item['answerIndex']]}”.",
        })
    return questions, keys


def _attempt_questions_and_key(attempt: QuizAttempt) -> tuple[list[dict], list[dict]]:
    if attempt.questions and attempt.answer_key:
        return attempt.questions, attempt.answer_key
    return _legacy_questions(attempt)


def _quiz_title(categories: list[str]) -> str:
    catalog = quiz_catalog()
    labels = [catalog["categories"][category]["label"] for category in categories if category in catalog["categories"]]
    return "AI Quiz — " + " & ".join(labels or ["Aptitude"])


def _validate_submission(body: SubmitQuizBody, questions: list[dict]) -> dict:
    encoded = json.dumps(body.answers, default=str).encode("utf-8")
    if len(encoded) > settings.quiz_max_submission_kb * 1024:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            f"Submission is larger than {settings.quiz_max_submission_kb} KB.",
        )
    if len(body.answers) > len(questions) + 5:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "The submission contains too many answers.")

    by_id = {question["id"]: question for question in questions}
    cleaned = {}
    for question_id, value in body.answers.items():
        question = by_id.get(question_id)
        if question is None:
            continue  # ignore answers for questions that are not part of this attempt
        if isinstance(value, dict):
            code = str(value.get("code") or value.get("source") or value.get("answer") or "")
            if len(code) > settings.quiz_max_code_chars:
                raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "A submitted program is too large.")
        elif isinstance(value, str):
            limit = settings.quiz_max_code_chars if question.get("format") == "coding" else settings.quiz_max_answer_chars
            if len(value) > limit:
                raise HTTPException(
                    status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    f"Answer {question_id} is longer than the {limit}-character limit.",
                )
        cleaned[question_id] = value
    return cleaned


def _build_result(attempt: QuizAttempt, user: User, evaluation: dict) -> Result:
    summary = evaluation["summary"]
    config = attempt.config or {}
    categories = attempt.categories or config.get("categories") or ["aptitude"]
    catalog = quiz_catalog()
    labels = [catalog["categories"][c]["label"] for c in categories if c in catalog["categories"]]
    generation = attempt.generation or {}
    details = {
        "questionCount": summary["questionCount"],
        "attempted": summary["answered"],
        "correct": summary["correct"],
        "partial": summary["partial"],
        "category": attempt.category or categories[0],
        "categories": categories,
        "categoryLabels": labels,
        "difficulty": (config.get("difficulty") or "mixed").title(),
        "topics": config.get("topics") or [],
        "quizId": attempt.id,
        "scorePercent": summary["scorePercent"],
        "evaluationStatus": summary["evaluationStatus"],
        "notEvaluated": summary["notEvaluated"],
        "generationEngine": generation.get("engine"),
        "generationStatus": generation.get("status"),
        "generationProvider": generation.get("provider"),
        "warnings": (generation.get("warnings") or [])[:5],
        "sandboxAvailable": sandbox.status().get("available", False),
        "shortAnswerAvailable": providers.get_quiz_ai().capabilities()["shortAnswerEvaluation"],
    }
    return Result(
        user_id=user.id,
        mode="quiz",
        title=_quiz_title(categories),
        domain_id=user.assigned_domain_id,
        duration_seconds=int(attempt.duration_seconds or 0),
        status="completed" if summary["answered"] >= summary["questionCount"] else "incomplete",
        details=details,
        section_scores=evaluation["sections"],
        strengths=summary["strengths"],
        improvements=summary["improvements"],
        suggestions=summary["suggestions"],
    )


def _public_evaluation(attempt: QuizAttempt) -> dict:
    evaluation = attempt.evaluation or {}
    summary = evaluation.get("summary") or {}
    return {
        "summary": summary,
        "engines": evaluation.get("engines") or {},
        "sections": evaluation.get("sections") or [],
        "topics": evaluation.get("topics") or [],
    }


def _history_row(attempt: QuizAttempt) -> dict:
    config = attempt.config or {}
    evaluation = (attempt.evaluation or {}).get("summary") or {}
    categories = attempt.categories or config.get("categories") or ["aptitude"]
    return {
        "id": attempt.id,
        "quizId": attempt.id,
        "resultId": attempt.result_id,
        "title": _quiz_title(categories),
        "category": attempt.category or categories[0],
        "categories": categories,
        "date": iso(attempt.submitted_at or attempt.completed_at or attempt.created_at),
        "status": attempt.status,
        "score": round(float(attempt.score or 0), 1),
        "maxScore": round(float(attempt.max_score or 100), 1),
        "questionCount": evaluation.get("questionCount") or len(attempt.questions or []),
        "answered": evaluation.get("answered", 0),
        "evaluationStatus": evaluation.get("evaluationStatus", "unavailable" if attempt.status == "in_progress" else "unknown"),
        "difficulty": (config.get("difficulty") or "mixed").title(),
        "topics": config.get("topics") or [],
    }


# --------------------------------------------------------------------------- static routes


@router.get("/catalog")
def get_quiz_catalog(user: User = Depends(get_current_user)):
    """Options for the setup screen plus which evaluators are available."""
    catalog = quiz_generator.public_catalog()
    catalog["capabilities"] = {
        **providers.get_quiz_ai().capabilities(),
        "codingEvaluation": sandbox.status().get("available", False),
        "sandbox": sandbox.status(),
    }
    return catalog


@router.get("/aptitude")
def get_aptitude_quiz(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The original curated round, preserved exactly for existing clients."""
    bank = load("quiz_bank")
    now = utc_now()
    questions, keys = [], []
    for item in bank["questions"]:
        questions.append({
            "id": item["id"],
            "section": item["section"],
            "category": "aptitude",
            "topic": bank["sections"].get(item["section"], "Quantitative"),
            "subtopic": None,
            "difficulty": "medium",
            "format": "mcq",
            "text": item["text"],
            "options": list(item["options"]),
            "multiSelect": False,
            "points": 10,
        })
        keys.append({
            "id": item["id"],
            "format": "mcq",
            "multiSelect": False,
            "correctIndex": item["answerIndex"],
            "correctIndices": [],
            "explanation": f"The correct answer is “{item['options'][item['answerIndex']]}”.",
        })
    attempt = QuizAttempt(
        user_id=user.id,
        question_ids=[question["id"] for question in questions],
        category="aptitude",
        categories=["aptitude"],
        config={
            "category": "aptitude", "categories": ["aptitude"],
            "questionCount": len(questions), "difficulty": "mixed",
            "formats": ["mcq"], "language": "python", "basis": "general",
            "durationSeconds": bank["durationSeconds"],
        },
        questions=questions,
        answer_key=keys,
        generation={
            "engine": "curated_bank", "status": FALLBACK_GENERATED, "provider": None,
            "model": None, "verified": True, "attempts": 0,
            "requested": len(questions), "generated": len(questions), "warnings": [],
            "generatedAt": iso(now),
        },
        status="in_progress",
        score=0,
        max_score=100,
        duration_seconds=bank["durationSeconds"],
        started_at=now,
        expires_at=now + timedelta(seconds=bank["durationSeconds"]),
        updated_at=now,
    )
    db.add(attempt)
    db.commit()
    return {
        "quizId": attempt.id,
        "durationSeconds": bank["durationSeconds"],
        "questions": [{k: v for k, v in question.items() if k != "answerIndex"} for question in questions],
    }


@router.post("/generate")
def generate_quiz(
    body: GenerateQuizBody,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    allowed, retry_after = rate_limit.check(
        user.id, "quiz_generate", limit=settings.quiz_generate_per_hour, window_seconds=3600
    )
    if not allowed:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"You have generated the maximum number of quizzes for this hour. Try again in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    resume = user.resume.analysis if user.resume else None
    try:
        config = quiz_generator.normalize_config(body.model_dump(), has_resume=bool(resume))
        generated = quiz_generator.generate(config, resume)
    except quiz_generator.QuizConfigError as error:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": error.code, "message": str(error), "details": error.details},
        ) from error
    except quiz_generator.QuizGenerationUnavailable as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": error.code, "message": str(error), "details": error.details},
        ) from error
    except quiz_generator.QuizGenerationError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            detail={"code": error.code, "message": str(error), "details": error.details},
        ) from error

    now = utc_now()
    generation = {
        **generated["metadata"],
        "resumeUsed": bool(resume) and config["basis"] == "resume",
        "categories": config["categories"],
        "topics": config["topics"],
    }
    attempt = QuizAttempt(
        user_id=user.id,
        question_ids=[question["id"] for question in generated["questions"]],
        category=config["category"],
        categories=config["categories"],
        config=config,
        questions=generated["questions"],
        answer_key=generated["answer_key"],
        generation=generation,
        status="in_progress",
        score=0,
        max_score=100,
        duration_seconds=config["durationSeconds"],
        started_at=now,
        expires_at=now + timedelta(seconds=config["durationSeconds"]),
        updated_at=now,
    )
    db.add(attempt)
    db.commit()
    return _attempt_payload(attempt)


@router.get("/history")
def quiz_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempts = db.scalars(
        select(QuizAttempt)
        .where(
            QuizAttempt.user_id == user.id,
            QuizAttempt.result_id.is_not(None),
            QuizAttempt.status.in_(("completed", "incomplete")),
        )
        .order_by(QuizAttempt.submitted_at.desc(), QuizAttempt.created_at.desc())
    ).all()
    return [_history_row(attempt) for attempt in attempts]


@router.get("/analytics")
def quiz_analytics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempts = db.scalars(
        select(QuizAttempt)
        .where(
            QuizAttempt.user_id == user.id,
            QuizAttempt.result_id.is_not(None),
            QuizAttempt.status.in_(("completed", "incomplete")),
        )
        .order_by(QuizAttempt.submitted_at.asc(), QuizAttempt.created_at.asc())
    ).all()

    by_category: dict[str, dict] = {}
    by_topic: dict[str, dict] = {}
    by_difficulty: dict[str, dict] = {}
    evaluation_counts = {"complete": 0, "partial": 0, "unavailable": 0}
    total_questions = total_answered = total_correct = 0
    scores = []

    for attempt in attempts:
        evaluation = attempt.evaluation or {}
        summary = evaluation.get("summary") or {}
        total_questions += int(summary.get("questionCount") or 0)
        total_answered += int(summary.get("answered") or 0)
        total_correct += int(summary.get("correct") or 0)
        scores.append(float(attempt.score or 0))
        status_key = summary.get("evaluationStatus") or "unavailable"
        if status_key in evaluation_counts:
            evaluation_counts[status_key] += 1

        for section in evaluation.get("sections") or []:
            entry = by_category.setdefault(section["key"], {
                "key": section["key"], "label": section.get("label", section["key"]),
                "attempts": 0, "questions": 0, "correct": 0,
                "earnedPoints": 0.0, "evaluatedPoints": 0.0,
            })
            entry["attempts"] += 1
            entry["questions"] += int(section.get("total") or 0)
            entry["correct"] += int(section.get("correct") or 0)
            entry["earnedPoints"] += float(section.get("earnedPoints") or 0)
            entry["evaluatedPoints"] += float(section.get("evaluatedPoints") or 0)

        for topic in evaluation.get("topics") or []:
            entry = by_topic.setdefault(topic["key"], {
                "topic": topic["key"], "label": topic.get("label", topic["key"]),
                "questions": 0, "correct": 0, "earnedPoints": 0.0, "evaluatedPoints": 0.0,
            })
            entry["questions"] += int(topic.get("total") or 0)
            entry["correct"] += int(topic.get("correct") or 0)
            entry["earnedPoints"] += float(topic.get("earnedPoints") or 0)
            entry["evaluatedPoints"] += float(topic.get("evaluatedPoints") or 0)

        questions_by_id = {question["id"]: question for question in attempt.questions or []}
        for result in evaluation.get("questions") or []:
            difficulty = (questions_by_id.get(result.get("id")) or {}).get("difficulty") or "medium"
            entry = by_difficulty.setdefault(difficulty, {
                "key": difficulty, "label": difficulty.title(), "questions": 0, "correct": 0,
            })
            entry["questions"] += 1
            if result.get("status") == "correct":
                entry["correct"] += 1

    def finish(entries, key_name):
        output = []
        for entry in entries:
            evaluated = entry.pop("evaluatedPoints", None)
            earned = entry.pop("earnedPoints", None)
            if evaluated is not None:
                entry["averageScore"] = round((earned or 0) / evaluated * 100, 1) if evaluated else 0
            entry["correctRate"] = round(entry.get("correct", 0) / entry["questions"] * 100, 1) if entry.get("questions") else 0
            output.append(entry)
        return sorted(output, key=lambda item: (item.get("questions", 0), item.get(key_name, "")), reverse=True)

    trend = [
        {
            "date": iso(attempt.submitted_at or attempt.completed_at or attempt.created_at),
            "score": round(float(attempt.score or 0), 1),
            "title": _quiz_title(attempt.categories or (attempt.config or {}).get("categories") or ["aptitude"]),
            "quizId": attempt.id,
        }
        for attempt in attempts[-12:]
    ]

    return {
        "attempts": len(attempts),
        "averageScore": round(sum(scores) / len(scores), 1) if scores else 0,
        "bestScore": round(max(scores), 1) if scores else 0,
        "totalQuestions": total_questions,
        "totalAnswered": total_answered,
        "totalCorrect": total_correct,
        "correctRate": round(total_correct / total_questions * 100, 1) if total_questions else 0,
        "byCategory": finish(list(by_category.values()), "label"),
        "byTopic": finish(list(by_topic.values()), "label")[:12],
        "byDifficulty": finish(list(by_difficulty.values()), "label"),
        "evaluation": evaluation_counts,
        "trend": trend,
        "generatedAt": iso(utc_now()),
    }


# --------------------------------------------------------------------------- per-attempt routes


@router.get("/{quiz_id}")
def get_quiz(quiz_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempt = _get_attempt(quiz_id, user, db)
    if not attempt.questions:
        # A pre-migration attempt: return the same public shape the old client expects.
        questions, _ = _legacy_questions(attempt)
        return {
            "quizId": attempt.id,
            "status": attempt.status or "in_progress",
            "durationSeconds": attempt.duration_seconds or load("quiz_bank")["durationSeconds"],
            "questions": [{k: v for k, v in question.items() if k != "answerIndex"} for question in questions],
            "legacy": True,
        }
    return _attempt_payload(attempt)


@router.post("/{quiz_id}/submit")
def submit_quiz(
    quiz_id: str,
    body: SubmitQuizBody,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    attempt = _get_attempt(quiz_id, user, db)

    # Idempotent: a retry/duplicate request returns the first result unchanged.
    if attempt.result_id and attempt.status in ("completed", "incomplete"):
        result = db.get(Result, attempt.result_id)
        if result is not None and result.user_id == user.id:
            return result.to_dict()

    questions, keys = _attempt_questions_and_key(attempt)
    answers = _validate_submission(body, questions)
    evaluation = quiz_evaluator.evaluate(questions, keys, answers)
    summary = evaluation["summary"]
    now = utc_now()

    result = _build_result(attempt, user, evaluation)
    attempt.submitted_answers = answers
    attempt.evaluation = evaluation
    attempt.score = summary["scorePercent"]
    attempt.max_score = 100
    attempt.status = "completed" if summary["answered"] >= summary["questionCount"] else "incomplete"
    attempt.submitted_at = now
    attempt.completed_at = now
    attempt.updated_at = now
    if body.durationSeconds:
        attempt.duration_seconds = body.durationSeconds

    db.add(result)
    db.flush()
    attempt.result_id = result.id
    db.commit()
    return result.to_dict()


@router.get("/{quiz_id}/result")
def get_quiz_result(quiz_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempt = _get_attempt(quiz_id, user, db)
    result = _get_result(attempt, user, db)
    payload = result.to_dict()
    payload["quizId"] = attempt.id
    payload["evaluation"] = _public_evaluation(attempt)
    payload["generation"] = _public_generation(attempt.generation)
    return payload


@router.get("/{quiz_id}/review")
def review_quiz(quiz_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempt = _get_attempt(quiz_id, user, db)
    result = _get_result(attempt, user, db)
    questions, keys = _attempt_questions_and_key(attempt)
    key_by_id = {key.get("id"): key for key in keys if isinstance(key, dict)}
    evaluation = attempt.evaluation or {}
    results_by_id = {item.get("id"): item for item in evaluation.get("questions") or [] if isinstance(item, dict)}

    review_items = []
    for question in questions:
        key = key_by_id.get(question["id"], {})
        item = results_by_id.get(question["id"], {})
        review = {
            "id": question["id"],
            "text": question.get("text"),
            "format": question.get("format"),
            "category": question.get("category"),
            "topic": question.get("topic"),
            "difficulty": question.get("difficulty"),
            "points": question.get("points"),
            "options": question.get("options"),
            "multiSelect": question.get("multiSelect", False),
            "language": question.get("language"),
            "starterCode": question.get("starterCode"),
            "visibleTestCases": question.get("visibleTestCases"),
            "userAnswer": item.get("userAnswer"),
            "status": item.get("status", "unanswered"),
            "earnedPoints": item.get("earnedPoints", 0),
            "explanation": key.get("explanation"),
            "evaluationNote": item.get("evaluationNote"),
            "criteriaFeedback": item.get("feedback") or [],
            "overallFeedback": item.get("overallFeedback"),
            "tests": item.get("tests") or [],
        }
        if question.get("format") == "mcq":
            review["correctIndex"] = key.get("correctIndex")
            review["correctIndices"] = key.get("correctIndices") or []
            options = question.get("options") or []
            if key.get("multiSelect"):
                review["correctAnswer"] = [options[i] for i in key.get("correctIndices") or [] if 0 <= i < len(options)]
            elif key.get("correctIndex") is not None and 0 <= key["correctIndex"] < len(options):
                review["correctAnswer"] = options[key["correctIndex"]]
        elif question.get("format") == "numerical":
            review["correctAnswer"] = key.get("correctAnswer")
            review["tolerance"] = key.get("tolerance")
        elif question.get("format") == "short_answer":
            review["correctAnswer"] = key.get("modelAnswer")
            review["rubric"] = key.get("rubric") or []
        elif question.get("format") == "coding":
            # Hidden test inputs/expected outputs and the reference solution
            # are deliberately never included.
            review["passedTests"] = item.get("passedTests")
            review["totalTests"] = item.get("totalTests")
        review_items.append(review)

    return {
        "quizId": attempt.id,
        "title": result.title,
        "status": attempt.status,
        "score": attempt.score,
        "maxScore": attempt.max_score,
        "date": iso(attempt.submitted_at or attempt.completed_at),
        "evaluation": _public_evaluation(attempt),
        "questions": review_items,
    }


@router.post("/{quiz_id}/retry")
def retry_quiz(quiz_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempt = _get_attempt(quiz_id, user, db)
    allowed, retry_after = rate_limit.check(
        user.id, "quiz_generate", limit=settings.quiz_generate_per_hour, window_seconds=3600
    )
    if not allowed:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"You have generated the maximum number of quizzes for this hour. Try again in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    config = attempt.config or {
        "category": "aptitude", "categories": ["aptitude"],
        "questionCount": len(attempt.question_ids or []) or 10,
        "difficulty": "mixed", "formats": ["mcq"], "language": "python",
        "basis": "general", "durationSeconds": 900,
    }
    resume = user.resume.analysis if user.resume else None
    try:
        generated = quiz_generator.generate(config, resume)
    except quiz_generator.QuizConfigError as error:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": error.code, "message": str(error), "details": error.details},
        ) from error
    except quiz_generator.QuizGenerationUnavailable as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": error.code, "message": str(error), "details": error.details},
        ) from error

    now = utc_now()
    generation = {
        **generated["metadata"],
        "resumeUsed": bool(resume) and config.get("basis") == "resume",
        "categories": config.get("categories") or ["aptitude"],
        "topics": config.get("topics") or [],
    }
    new_attempt = QuizAttempt(
        user_id=user.id,
        question_ids=[question["id"] for question in generated["questions"]],
        category=config.get("category") or "aptitude",
        categories=config.get("categories") or ["aptitude"],
        config=config,
        questions=generated["questions"],
        answer_key=generated["answer_key"],
        generation=generation,
        status="in_progress",
        score=0,
        max_score=100,
        duration_seconds=int(config.get("durationSeconds") or 900),
        started_at=now,
        expires_at=now + timedelta(seconds=int(config.get("durationSeconds") or 900)),
        updated_at=now,
    )
    db.add(new_attempt)
    db.commit()
    return _attempt_payload(new_attempt)
