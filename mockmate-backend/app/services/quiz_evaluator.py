"""Hybrid quiz evaluation.

* MCQ / multi-select — exact option matching on the server.
* Numerical           — normalisation (currency, commas, %, fractions) + tolerance.
* Short answer        — Gemini against the stored rubric, with criterion feedback.
* Coding              — isolated sandbox, visible + hidden tests, partial marks.

A question whose evaluator is unavailable is marked ``not_evaluated`` and is
excluded from the percentage. MockMate never awards a guessed mark.
"""
from __future__ import annotations

import math
import re

from ..ai import providers
from . import sandbox

STATUS_CORRECT = "correct"
STATUS_PARTIAL = "partial"
STATUS_INCORRECT = "incorrect"
STATUS_UNANSWERED = "unanswered"
STATUS_NOT_EVALUATED = "not_evaluated"


# --------------------------------------------------------------------------- answers


def _extract_code(value) -> str:
    if isinstance(value, dict):
        return str(value.get("code") or value.get("source") or value.get("answer") or "")
    return str(value or "")


def _is_answered(value) -> bool:
    if value is None:
        return False
    if isinstance(value, str):
        return bool(value.strip())
    if isinstance(value, (list, tuple, set)):
        return any(_is_answered(item) for item in value)
    if isinstance(value, dict):
        if "code" in value or "source" in value:
            return bool(_extract_code(value).strip())
        return any(_is_answered(item) for item in value.values())
    return True


def _option_index(value, options: list[str]) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)) and float(value).is_integer():
        index = int(value)
        return index if 0 <= index < len(options) else None
    text = str(value or "").strip()
    if not text:
        return None
    if re.fullmatch(r"\d+", text):
        index = int(text)
        return index if 0 <= index < len(options) else None
    if len(text) == 1 and text.upper() in "ABCDEF":
        index = ord(text.upper()) - 65
        return index if index < len(options) else None
    for index, option in enumerate(options):
        if text.casefold() == str(option).strip().casefold():
            return index
    return None


def _option_indices(value, options: list[str]) -> list[int]:
    if isinstance(value, (list, tuple, set)):
        indices = []
        for item in value:
            index = _option_index(item, options)
            if index is not None and index not in indices:
                indices.append(index)
        return sorted(indices)
    single = _option_index(value, options)
    if single is not None:
        return [single]
    text = str(value or "").strip()
    if not text:
        return []
    indices = []
    for part in re.split(r"[,;/|]+", text):
        index = _option_index(part.strip(), options)
        if index is not None and index not in indices:
            indices.append(index)
    return sorted(indices)


# --------------------------------------------------------------------------- numbers


def _number_candidates(value) -> list[float]:
    if isinstance(value, bool) or value is None:
        return []
    if isinstance(value, (int, float)):
        return [float(value)] if math.isfinite(float(value)) else []
    text = str(value).strip()
    if not text:
        return []
    text = text.replace(",", "").replace("₹", "").replace("$", "").replace("€", "").replace("£", "")
    fraction = re.fullmatch(r"\s*(-?\d+(?:\.\d+)?)\s*/\s*(-?\d+(?:\.\d+)?)\s*", text)
    if fraction and float(fraction.group(2)) != 0:
        return [float(fraction.group(1)) / float(fraction.group(2))]
    percent = "%" in text
    match = re.search(r"-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?", text)
    if not match:
        return []
    try:
        number = float(match.group(0))
    except ValueError:
        return []
    if not math.isfinite(number):
        return []
    return [number / 100, number] if percent else [number]


def _numeric_match(value, key: dict) -> bool:
    expected = key.get("correctValue")
    if expected is None:
        candidates = _number_candidates(key.get("correctAnswer"))
        expected = candidates[-1] if candidates else None
    if expected is None:
        return False
    tolerance = abs(float(key.get("tolerance") or 0))
    for candidate in _number_candidates(value):
        if abs(candidate - float(expected)) <= max(tolerance, 1e-6):
            return True
        # A small relative tolerance handles floating-point answers such as 1/3.
        if expected and abs(candidate - float(expected)) / abs(float(expected)) <= 1e-6:
            return True
    return False


# --------------------------------------------------------------------------- short answer


def _clamp(value: float, maximum: float) -> float:
    return max(0.0, min(float(maximum), float(value)))


def _valid_grade(data) -> bool:
    return isinstance(data, dict) and isinstance(data.get("criteria"), list)


def _ai_short_answer(question: dict, key: dict, answer: str) -> tuple[dict | None, str | None]:
    """Grades a written answer with the selected provider. Returns (grade, provider)."""
    criteria = key.get("rubric") or []
    if not criteria:
        return None, None
    rubric_text = "\n".join(
        f"- {criterion['criterion']} ({criterion['points']} points): {criterion.get('guidance', '')}"
        for criterion in criteria
    )
    result = providers.get_quiz_ai().generate_json(f"""You are a strict but fair placement examiner grading a short written answer.
Grade each rubric criterion independently. Do not give points for facts that are absent or wrong.
Return JSON only:
{{"criteria": [{{"criterion": "exact criterion label", "score": 0, "feedback": "one specific sentence"}}],
  "overall": "one short sentence",
  "strengths": ["0-2 specific points"], "improvements": ["0-2 specific points"]}}

QUESTION: {question.get('text')}
MODEL ANSWER: {key.get('modelAnswer')}
RUBRIC:
{rubric_text}

STUDENT ANSWER: {answer[:6000]}""", temperature=0.1, operation="short_answer_evaluation", validator=_valid_grade)
    data = result.data
    provider = result.provider
    if not isinstance(data, dict) or not isinstance(data.get("criteria"), list):
        return None, provider

    returned = [item for item in data["criteria"] if isinstance(item, dict)]
    by_label = {str(item.get("criterion") or "").strip().casefold(): item for item in returned}
    feedback = []
    for position, criterion in enumerate(criteria):
        item = by_label.get(criterion["criterion"].strip().casefold())
        if item is None and position < len(returned):
            item = returned[position]
        if item is None:
            return None, provider
        score = item.get("score")
        try:
            score = _clamp(float(score), criterion["points"])
        except (TypeError, ValueError):
            return None, provider
        feedback.append({
            "criterion": criterion["criterion"],
            "score": round(score, 2),
            "maxScore": criterion["points"],
            "feedback": str(item.get("feedback") or "").strip()[:500],
        })

    return ({
        "criteria": feedback,
        "overall": str(data.get("overall") or "").strip()[:500],
        "strengths": [str(item)[:300] for item in data.get("strengths") or []][:2],
        "improvements": [str(item)[:300] for item in data.get("improvements") or []][:2],
    }, provider)


# --------------------------------------------------------------------------- one question


def _evaluate_question(question: dict, key: dict, answer) -> dict:
    question_format = question.get("format") or key.get("format")
    points = float(question.get("points") or 0)
    result = {
        "id": question["id"],
        "format": question_format,
        "category": question.get("category"),
        "topic": question.get("topic"),
        "difficulty": question.get("difficulty"),
        "points": points,
        "earnedPoints": 0.0,
        "status": STATUS_UNANSWERED,
        "userAnswer": answer,
        "feedback": [],
        "tests": [],
        "evaluationNote": None,
    }

    if not _is_answered(answer):
        result["status"] = STATUS_UNANSWERED
        return result

    if question_format == "mcq":
        options = question.get("options") or []
        if key.get("multiSelect"):
            correct = set(key.get("correctIndices") or [])
            chosen = set(_option_indices(answer, options))
            result["status"] = STATUS_CORRECT if chosen == correct else STATUS_INCORRECT
        else:
            chosen = _option_index(answer, options)
            result["status"] = STATUS_CORRECT if chosen == key.get("correctIndex") else STATUS_INCORRECT
        if result["status"] == STATUS_CORRECT:
            result["earnedPoints"] = points
        return result

    if question_format == "numerical":
        matched = _numeric_match(answer, key)
        result["status"] = STATUS_CORRECT if matched else STATUS_INCORRECT
        if matched:
            result["earnedPoints"] = points
        return result

    if question_format == "short_answer":
        ai = providers.get_quiz_ai()
        if not ai.available():
            result["status"] = STATUS_NOT_EVALUATED
            result["evaluationNote"] = (
                "Short-answer evaluation needs an AI provider (Gemini or OpenRouter), neither of which "
                "is configured. This question was excluded from the score."
            )
            return result
        graded, provider = _ai_short_answer(question, key, str(answer))
        if graded is None:
            result["status"] = STATUS_NOT_EVALUATED
            result["evaluationNote"] = (
                "The AI provider could not produce a verifiable grade for this short answer. "
                "It was excluded from the score."
            )
            return result
        result["evaluationProvider"] = provider
        earned = sum(item["score"] for item in graded["criteria"])
        result["earnedPoints"] = round(earned, 2)
        result["feedback"] = graded["criteria"]
        result["overallFeedback"] = graded["overall"]
        ratio = earned / points if points else 0
        result["status"] = STATUS_CORRECT if ratio >= 0.8 else STATUS_PARTIAL if earned > 0 else STATUS_INCORRECT
        return result

    if question_format == "coding":
        code = _extract_code(answer)
        if not code.strip():
            result["status"] = STATUS_UNANSWERED
            return result
        try:
            raw_results = sandbox.run_tests(
                question.get("language") or key.get("language"),
                code,
                key.get("testCases") or [],
            )
        except sandbox.SandboxUnavailable as error:
            result["status"] = STATUS_NOT_EVALUATED
            result["evaluationNote"] = f"{error} This question was excluded from the score."
            return result
        except sandbox.SandboxError as error:
            result["status"] = STATUS_NOT_EVALUATED
            result["evaluationNote"] = f"The sandbox failed safely: {error}. This question was excluded from the score."
            return result

        test_cases = key.get("testCases") or []
        passed = 0
        for index, test in enumerate(test_cases):
            outcome = raw_results[index] if index < len(raw_results) else {"passed": False}
            did_pass = bool(outcome.get("passed"))
            passed += int(did_pass)
            visible = not test.get("hidden")
            entry = {
                "name": test.get("description") or f"Test {index + 1}",
                "hidden": not visible,
                "passed": did_pass,
                "durationMs": outcome.get("durationMs", 0),
            }
            if visible:
                entry.update({
                    "input": test.get("input"),
                    "expectedOutput": test.get("expectedOutput"),
                    "actualOutput": outcome.get("output", ""),
                    "error": outcome.get("error", ""),
                })
            else:
                # Hidden tests never leave the server, even after submission.
                entry["message"] = "Passed" if did_pass else "Hidden test failed."
            result["tests"].append(entry)

        total = len(test_cases) or 1
        result["earnedPoints"] = round(points * passed / total, 2)
        result["passedTests"] = passed
        result["totalTests"] = len(test_cases)
        if passed == len(test_cases):
            result["status"] = STATUS_CORRECT
        elif passed:
            result["status"] = STATUS_PARTIAL
        else:
            result["status"] = STATUS_INCORRECT
        return result

    result["status"] = STATUS_NOT_EVALUATED
    result["evaluationNote"] = f"No evaluator is available for format '{question_format}'."
    return result


# --------------------------------------------------------------------------- aggregate


def _group(questions: list[dict], evaluated: list[dict], field: str, labels: dict[str, str] | None = None):
    groups: dict[str, dict] = {}
    for question, result in zip(questions, evaluated):
        key = str(question.get(field) or "other")
        group = groups.setdefault(key, {
            "key": key,
            "label": (labels or {}).get(key, question.get("topic") if field == "topic" else key.replace("-", " ").title()),
            "correct": 0,
            "total": 0,
            "earnedPoints": 0.0,
            "totalPoints": 0.0,
            "evaluatedPoints": 0.0,
        })
        group["total"] += 1
        group["totalPoints"] += float(question.get("points") or 0)
        group["earnedPoints"] += float(result.get("earnedPoints") or 0)
        if result["status"] == STATUS_CORRECT:
            group["correct"] += 1
        if result["status"] != STATUS_NOT_EVALUATED:
            group["evaluatedPoints"] += float(question.get("points") or 0)
    output = []
    for group in groups.values():
        group["score"] = round(group["earnedPoints"], 2)
        group["maxScore"] = round(group["totalPoints"], 2)
        group["earnedPoints"] = round(group["earnedPoints"], 2)
        group["totalPoints"] = round(group["totalPoints"], 2)
        group["evaluatedPoints"] = round(group["evaluatedPoints"], 2)
        output.append(group)
    return output


def _feedback(questions, evaluated, summary):
    strengths, improvements, suggestions = [], [], []
    sections = summary["sections"]
    ranked = sorted(
        [section for section in sections if section["evaluatedPoints"]],
        key=lambda section: section["earnedPoints"] / max(1, section["evaluatedPoints"]),
        reverse=True,
    )
    if ranked:
        best = ranked[0]
        ratio = best["earnedPoints"] / max(1, best["evaluatedPoints"])
        if ratio >= 0.6:
            strengths.append(f"Strongest area: {best['label']} ({round(ratio * 100)}% of evaluated points).")
    if summary["correct"]:
        strengths.append(f"{summary['correct']} of {summary['questionCount']} questions were fully correct.")
    if summary["answered"] == summary["questionCount"]:
        strengths.append("Every question was attempted — good assessment discipline.")

    if ranked:
        worst = ranked[-1]
        ratio = worst["earnedPoints"] / max(1, worst["evaluatedPoints"])
        if ratio < 0.6:
            improvements.append(
                f"Focus next on {worst['label']}: {round(ratio * 100)}% of evaluated points."
            )
            suggestions.append(f"Revise the core {worst['label']} topics and retry a short focused set.")
    if summary["unanswered"]:
        improvements.append(f"{summary['unanswered']} question(s) were left unanswered and scored zero.")
        suggestions.append("Attempt every question — there is no negative marking in this assessment.")
    if summary["notEvaluated"]:
        improvements.append(
            f"{summary['notEvaluated']} question(s) could not be evaluated and were excluded from the score."
        )
        if any(q.get("format") == "coding" for q in questions):
            suggestions.append("Ask the administrator to configure the isolated code sandbox for coding marks.")
        if any(q.get("format") == "short_answer" for q in questions):
            suggestions.append(
                "Short-answer marks need Gemini or OpenRouter; add GEMINI_API_KEY or "
                "OPENROUTER_API_KEY on the server."
            )
    if summary["partial"]:
        suggestions.append("Review the explanations for partially correct coding and written answers.")

    return (
        strengths[:4] or ["You completed the assessment — use the review to target the next practice set."],
        improvements[:4] or ["Keep practising under the same time limit to build speed and accuracy."],
        suggestions[:4] or ["Retry with a harder difficulty once you are comfortable with this set."],
    )


def evaluate(questions: list[dict], answer_key: list[dict], answers: dict) -> dict:
    """Evaluates one submission. ``answers`` maps question id to any answer shape."""
    key_by_id = {key.get("id"): key for key in answer_key or [] if isinstance(key, dict)}
    evaluated = [
        _evaluate_question(question, key_by_id.get(question["id"], {}), (answers or {}).get(question["id"]))
        for question in questions
    ]

    total_points = sum(float(question.get("points") or 0) for question in questions)
    earned_points = sum(float(result["earnedPoints"] or 0) for result in evaluated)
    evaluated_points = sum(
        float(question.get("points") or 0)
        for question, result in zip(questions, evaluated)
        if result["status"] != STATUS_NOT_EVALUATED
    )
    counts = {status: 0 for status in (STATUS_CORRECT, STATUS_PARTIAL, STATUS_INCORRECT, STATUS_UNANSWERED, STATUS_NOT_EVALUATED)}
    for result in evaluated:
        counts[result["status"]] = counts.get(result["status"], 0) + 1

    if evaluated_points <= 0 and counts[STATUS_NOT_EVALUATED]:
        evaluation_status = "unavailable"
    elif counts[STATUS_NOT_EVALUATED]:
        evaluation_status = "partial"
    else:
        evaluation_status = "complete"

    score_percent = round(earned_points / evaluated_points * 100, 1) if evaluated_points else 0.0
    sections = _group(questions, evaluated, "category", {
        "aptitude": "Aptitude",
        "programming": "Programming",
        "technical": "Technical",
    })
    topics = _group(questions, evaluated, "topic")

    summary = {
        "questionCount": len(questions),
        "answered": sum(1 for answer in (answers or {}).values() if _is_answered(answer)),
        "correct": counts[STATUS_CORRECT],
        "partial": counts[STATUS_PARTIAL],
        "incorrect": counts[STATUS_INCORRECT],
        "unanswered": counts[STATUS_UNANSWERED],
        "notEvaluated": counts[STATUS_NOT_EVALUATED],
        "earnedPoints": round(earned_points, 2),
        "evaluatedPoints": round(evaluated_points, 2),
        "totalPoints": round(total_points, 2),
        "scorePercent": score_percent,
        "evaluationStatus": evaluation_status,
        "sections": sections,
        "topics": topics,
    }
    strengths, improvements, suggestions = _feedback(questions, evaluated, summary)
    summary.update({
        "strengths": strengths,
        "improvements": improvements,
        "suggestions": suggestions,
    })

    engines = {}
    formats = {question.get("format") for question in questions}
    if "mcq" in formats:
        engines["mcq"] = "deterministic"
    if "numerical" in formats:
        engines["numerical"] = "normalised"
    if "short_answer" in formats:
        graded_by = next(
            (item.get("evaluationProvider") for item in evaluated if item.get("evaluationProvider")), None
        )
        engines["short_answer"] = graded_by or (
            "gemini" if providers.get_quiz_ai().gemini_provider.available() else
            "openrouter" if providers.get_quiz_ai().openrouter_provider.available() else "unavailable"
        )
    if "coding" in formats:
        engines["coding"] = "sandbox" if sandbox.status().get("available") else "unavailable"

    return {
        "questions": evaluated,
        "summary": summary,
        "sections": sections,
        "topics": topics,
        "engines": engines,
    }
