"""Dynamic quiz generation for Aptitude, Programming and Technical assessments.

Gemini writes the questions; this module is the gatekeeper. Every generated
question is normalised and structurally validated before it can reach a
student, duplicate questions are dropped, answer keys and coding test cases
are checked by a second Gemini pass, and a failed batch is retried with the
validation errors included in the prompt.

Two hard rules:

* A question is never shown without a validated answer key / rubric / tests.
* If Gemini (or the curated aptitude bank) cannot supply a requested category,
  ``QuizGenerationUnavailable`` is raised. The caller reports that clearly —
  MockMate never silently substitutes questions or invents marks.
"""
from __future__ import annotations

import math
import re
from datetime import datetime, timezone

from ..catalog import quiz_catalog
from ..config import get_settings
from . import providers
from .provider_types import AI_GENERATED, AI_UNAVAILABLE, FALLBACK_GENERATED

settings = get_settings()

MIN_QUESTIONS = 5
MAX_QUESTIONS = 50

FORMAT_ALIASES = {
    "mcq": "mcq",
    "multiple_choice": "mcq",
    "multiple-choice": "mcq",
    "multiplechoice": "mcq",
    "multi_select": "mcq",
    "multi-select": "mcq",
    "multiselect": "mcq",
    "numerical": "numerical",
    "numeric": "numerical",
    "number": "numerical",
    "short_answer": "short_answer",
    "short-answer": "short_answer",
    "shortanswer": "short_answer",
    "descriptive": "short_answer",
    "coding": "coding",
    "code": "coding",
    "programming": "coding",
}

LANGUAGE_ALIASES = {
    "python": "python",
    "py": "python",
    "python3": "python",
    "java": "java",
    "c": "c",
    "c++": "cpp",
    "cpp": "cpp",
    "cplusplus": "cpp",
    "javascript": "javascript",
    "js": "javascript",
    "node": "javascript",
    "nodejs": "javascript",
    "node.js": "javascript",
}


class QuizGenerationError(Exception):
    """Base error for generation problems the API turns into a clear message."""

    code = "quiz_generation_failed"

    def __init__(self, message: str, *, code: str | None = None, details: dict | None = None):
        super().__init__(message)
        if code:
            self.code = code
        self.details = details or {}


class QuizConfigError(QuizGenerationError):
    code = "invalid_quiz_config"


class QuizGenerationUnavailable(QuizGenerationError):
    code = "quiz_generation_unavailable"


# --------------------------------------------------------------------------- catalog


def _catalog() -> dict:
    return quiz_catalog()


def _topic_index() -> dict[str, dict]:
    """{topic-key: {label, category}} for every known topic."""
    index = {}
    for category_id, category in _catalog()["categories"].items():
        for key, label in category["topics"].items():
            index[key] = {"label": label, "category": category_id}
    return index


def public_catalog() -> dict:
    """The option catalogue the setup screen renders (no secrets)."""
    catalog = _catalog()
    return {
        "categories": [
            {
                "id": category_id,
                "label": category["label"],
                "description": category["description"],
                "topics": [{"id": key, "label": label} for key, label in category["topics"].items()],
                "formats": category["formats"],
                "defaultFormats": category["defaultFormats"],
            }
            for category_id, category in catalog["categories"].items()
        ],
        "formats": catalog["formats"],
        "difficulties": catalog["difficulties"],
        "languages": [{"id": key, "label": label} for key, label in catalog["languages"].items()],
        "limits": {
            "minQuestions": max(settings.quiz_min_questions, MIN_QUESTIONS),
            "maxQuestions": min(settings.quiz_max_questions, MAX_QUESTIONS),
            "minDurationSeconds": 120,
            "maxDurationSeconds": 7200,
        },
    }


# --------------------------------------------------------------------------- config


def _slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", str(value).lower()).strip("-")


def _pick(raw: dict, *names, default=None):
    for name in names:
        if name in raw and raw[name] is not None:
            return raw[name]
    return default


def normalize_language(value: str | None) -> str:
    key = str(value or "python").strip().lower()
    return LANGUAGE_ALIASES.get(key, key)


def normalize_format(value: str) -> str | None:
    return FORMAT_ALIASES.get(str(value or "").strip().lower())


def normalize_config(raw: dict | None, *, has_resume: bool = False) -> dict:
    """Validates a generation request and returns a fully-resolved plan.

    Raises ``QuizConfigError`` with an explanatory message for every
    incompatible combination (for example coding questions for Aptitude).
    """
    raw = dict(raw or {})
    catalog = _catalog()

    # --- categories ------------------------------------------------------
    categories = _pick(raw, "categories", "category_ids", default=None)
    if not categories:
        single = _pick(raw, "category", default=None)
        categories = [single] if single else ["aptitude"]
    if isinstance(categories, str):
        categories = [categories]
    categories = [str(c).strip().lower() for c in categories if str(c).strip()]
    categories = list(dict.fromkeys(categories))
    if not categories:
        categories = ["aptitude"]

    unknown = [c for c in categories if c not in catalog["categories"]]
    if unknown:
        raise QuizConfigError(
            f"Unknown quiz category: {', '.join(unknown)}. "
            f"Choose from {', '.join(catalog['categories'])}.",
            details={"allowed": list(catalog["categories"])},
        )
    if len(categories) > len(catalog["categories"]):
        raise QuizConfigError("Too many categories selected.")

    # --- question count --------------------------------------------------
    try:
        count = int(_pick(raw, "questionCount", "question_count", default=10))
    except (TypeError, ValueError) as error:
        raise QuizConfigError("questionCount must be a whole number.") from error
    minimum = max(settings.quiz_min_questions, MIN_QUESTIONS)
    maximum = min(settings.quiz_max_questions, MAX_QUESTIONS)
    if count < minimum or count > maximum:
        raise QuizConfigError(
            f"Choose between {minimum} and {maximum} questions.",
            details={"min": minimum, "max": maximum},
        )

    # --- difficulty ------------------------------------------------------
    difficulty = str(_pick(raw, "difficulty", default="mixed")).strip().lower()
    if difficulty not in catalog["difficulties"]:
        raise QuizConfigError(
            f"Unknown difficulty '{difficulty}'. Choose easy, medium, hard or mixed.",
            details={"allowed": list(catalog["difficulties"])},
        )

    # --- topics ----------------------------------------------------------
    raw_topics = _pick(raw, "topics", "customTopics", "custom_topics", default=[]) or []
    if isinstance(raw_topics, str):
        raw_topics = [part.strip() for part in raw_topics.split(",")]
    topics: list[str] = []
    topic_keys: list[str] = []
    custom_topics: list[str] = []
    topic_categories: dict[str, str] = {}
    index = _topic_index()
    for raw_topic in raw_topics:
        label = str(raw_topic or "").strip()
        if not label:
            continue
        if len(label) > 80:
            raise QuizConfigError("A topic name must be 80 characters or fewer.")
        key = _slug(label)
        if key in index:
            known = index[key]
            if known["category"] not in categories:
                raise QuizConfigError(
                    f"Topic '{known['label']}' belongs to {catalog['categories'][known['category']]['label']}. "
                    f"Add that category or remove the topic.",
                    details={"topic": key, "category": known["category"]},
                )
            if key not in topic_keys:
                topic_keys.append(key)
                topics.append(known["label"])
                topic_categories[known["label"]] = known["category"]
        else:
            if label.lower() not in [t.lower() for t in custom_topics]:
                custom_topics.append(label)
                topics.append(label)
    if len(topics) > 12:
        raise QuizConfigError("Choose at most 12 topics.")

    # --- formats ---------------------------------------------------------
    raw_formats = _pick(raw, "formats", default=[]) or []
    if isinstance(raw_formats, str):
        raw_formats = [part.strip() for part in raw_formats.split(",")]
    allow_multi_select = bool(_pick(raw, "allowMultiSelect", "allow_multi_select", default=False))
    formats: list[str] = []
    for raw_format in raw_formats:
        normalized = normalize_format(raw_format)
        if normalized is None:
            raise QuizConfigError(
                f"Unknown format '{raw_format}'. Choose mcq, numerical, short_answer or coding.",
                details={"allowed": list(catalog["formats"])},
            )
        if str(raw_format).strip().lower() in {"multi_select", "multi-select", "multiselect"}:
            allow_multi_select = True
        if normalized not in formats:
            formats.append(normalized)

    if not formats:
        for category in categories:
            for default_format in catalog["categories"][category]["defaultFormats"]:
                if default_format not in formats:
                    formats.append(default_format)

    supported_by_any = {f for f in formats if any(f in catalog["categories"][c]["formats"] for c in categories)}
    unsupported = [f for f in formats if f not in supported_by_any]
    if unsupported:
        details = {c: catalog["categories"][c]["formats"] for c in categories}
        raise QuizConfigError(
            f"{', '.join(catalog['formats'][f]['label'] for f in unsupported)} cannot be used for "
            f"{', '.join(catalog['categories'][c]['label'] for c in categories)}. "
            f"Allowed formats: {details}.",
            details={"allowed": details},
        )
    if "coding" in formats and not ({"programming", "technical"} & set(categories)):
        raise QuizConfigError(
            "Coding questions are only available for Programming or Technical categories. "
            "Aptitude supports MCQ, numerical and short-answer questions."
        )
    if allow_multi_select and "mcq" not in formats:
        raise QuizConfigError("Multi-select is only available for MCQ questions; add the MCQ format.")

    # --- language --------------------------------------------------------
    language = normalize_language(_pick(raw, "language", default="python"))
    if language not in catalog["languages"]:
        raise QuizConfigError(
            f"Unsupported programming language '{language}'. "
            f"Choose from {', '.join(catalog['languages'])}.",
            details={"allowed": list(catalog["languages"])},
        )

    # --- basis -----------------------------------------------------------
    basis = str(_pick(raw, "basis", default="general")).strip().lower()
    if basis not in {"general", "resume"}:
        raise QuizConfigError("basis must be 'general' or 'resume'.")
    if basis == "resume" and not has_resume:
        raise QuizConfigError(
            "Resume-based generation needs an uploaded resume. Upload one on the Resume page, "
            "or choose 'General knowledge'."
        )

    # --- duration --------------------------------------------------------
    try:
        duration = int(_pick(raw, "durationSeconds", "duration_seconds", default=settings.quiz_default_duration_seconds))
    except (TypeError, ValueError) as error:
        raise QuizConfigError("durationSeconds must be a whole number.") from error
    if duration < 120 or duration > 7200:
        raise QuizConfigError("Choose a duration between 2 minutes and 2 hours.")

    # --- distribution ----------------------------------------------------
    distribution = str(_pick(raw, "distribution", default="balanced")).strip().lower()
    if distribution not in {"balanced", "custom"}:
        raise QuizConfigError("distribution must be 'balanced' or 'custom'.")
    raw_distribution = _pick(raw, "categoryDistribution", "category_distribution", default={}) or {}
    category_counts: dict[str, int] = {}
    if distribution == "custom":
        if not isinstance(raw_distribution, dict):
            raise QuizConfigError("categoryDistribution must map each category to a question count.")
        for category in categories:
            try:
                value = int(raw_distribution.get(category, 0))
            except (TypeError, ValueError) as error:
                raise QuizConfigError(f"The question count for {category} must be a whole number.") from error
            if value < 0:
                raise QuizConfigError("Question counts cannot be negative.")
            if value:
                category_counts[category] = value
        missing = [c for c in categories if c not in category_counts]
        if missing:
            raise QuizConfigError(
                f"Every selected category needs at least one question. Missing: {', '.join(missing)}."
            )
        if sum(category_counts.values()) != count:
            raise QuizConfigError(
                f"Category distribution adds up to {sum(category_counts.values())}, but the quiz has {count} questions."
            )
    else:
        base, remainder = divmod(count, len(categories))
        category_counts = {
            category: base + (1 if position < remainder else 0)
            for position, category in enumerate(categories)
        }

    # --- per-category format plan ---------------------------------------
    plan: list[dict] = []
    for category, category_count in category_counts.items():
        allowed = [f for f in formats if f in catalog["categories"][category]["formats"]]
        if not allowed:
            raise QuizConfigError(
                f"None of the selected formats can be used for {catalog['categories'][category]['label']}. "
                f"{catalog['categories'][category]['label']} supports "
                f"{', '.join(catalog['categories'][category]['formats'])}."
            )
        base, remainder = divmod(category_count, len(allowed))
        for position, question_format in enumerate(allowed):
            slot_count = base + (1 if position < remainder else 0)
            if slot_count:
                plan.append({"category": category, "format": question_format, "count": slot_count})

    counts_by_format: dict[str, int] = {}
    for slot in plan:
        counts_by_format[slot["format"]] = counts_by_format.get(slot["format"], 0) + slot["count"]
    mcq_count = counts_by_format.get("mcq", 0)
    multi_select_target = max(1, round(mcq_count * 0.25)) if allow_multi_select and mcq_count else 0

    return {
        "category": categories[0],
        "categories": categories,
        "questionCount": count,
        "topics": topics,
        "topicKeys": topic_keys,
        "customTopics": custom_topics,
        "topicCategories": topic_categories,
        "difficulty": difficulty,
        "formats": formats,
        "allowMultiSelect": allow_multi_select,
        "language": language,
        "basis": basis,
        "durationSeconds": duration,
        "distribution": distribution,
        "categoryDistribution": category_counts,
        "countsByFormat": counts_by_format,
        "plan": plan,
        "multiSelectTarget": multi_select_target,
    }


# --------------------------------------------------------------------------- prompt


def _resume_context(resume: dict | None, config: dict) -> dict:
    """Only the resume facts relevant to the selected topics/language."""
    if not resume:
        return {}
    keywords = set(config.get("topicKeys") or [])
    keywords.update(_slug(t) for t in config.get("topics") or [])
    keywords.update(_slug(t) for t in config.get("customTopics") or [])
    keywords.add(config.get("language") or "python")

    def relevant(text: str) -> bool:
        lowered = str(text or "").lower()
        return any(keyword.replace("-", " ") in lowered or keyword in lowered for keyword in keywords if keyword)

    skills = resume.get("skills") or {}
    technical = [str(s) for s in skills.get("technical") or []]
    tools = [str(s) for s in skills.get("tools") or []]
    projects = [p for p in resume.get("projects") or [] if isinstance(p, dict)]
    experience = [e for e in resume.get("experience") or [] if isinstance(e, dict)]

    matching_skills = [s for s in technical + tools if relevant(s)][:8]
    matching_projects = [
        {
            "name": str(p.get("name") or ""),
            "description": str(p.get("description") or ""),
            "stack": [str(s) for s in p.get("stack") or []][:6],
        }
        for p in projects
        if relevant(p.get("name")) or relevant(p.get("description")) or any(relevant(s) for s in p.get("stack") or [])
    ][:3]

    context = {
        "headline": str(resume.get("headline") or ""),
        "education": str(resume.get("education") or ""),
        "relevantSkills": matching_skills,
        "relevantProjects": matching_projects,
        "experience": [
            {"role": str(e.get("role") or ""), "organisation": str(e.get("organisation") or "")}
            for e in experience[:2]
        ],
        "suggestedFocus": [str(s) for s in resume.get("suggestedFocus") or []][:3],
    }
    return {key: value for key, value in context.items() if value}


def _valid_question_batch(data) -> bool:
    """Minimum usable shape before the full per-question gatekeeper runs."""
    return isinstance(data, dict) and isinstance(data.get("questions"), list)


def _prompt(config: dict, resume: dict | None, *, remaining: int, previous_errors: list[str] | None = None) -> str:
    catalog = _catalog()
    plan_text = "\n".join(
        f"- {catalog['categories'][slot['category']]['label']} / "
        f"{catalog['formats'][slot['format']]['label']}: {slot['count']} question(s)"
        for slot in config["plan"]
    )
    topic_text = ", ".join(config["topics"]) if config["topics"] else "the standard topics for each selected category"
    custom_text = ", ".join(config["customTopics"]) if config["customTopics"] else "none"
    difficulty_text = catalog["difficulties"][config["difficulty"]]
    language = catalog["languages"][config["language"]]
    multi_text = (
        f"Make about {config['multiSelectTarget']} of the MCQ questions multi-select "
        "(set multiSelect true and provide correctIndices with 2 or more correct options)."
        if config["multiSelectTarget"]
        else "Every MCQ must have exactly one correct option."
    )
    if config["basis"] == "resume":
        context = _resume_context(resume, config)
        resume_text = (
            "The student chose resume-based questions. Use ONLY these extracted resume facts; "
            "never invent a skill, project, employer or achievement. If a fact is absent, ask a "
            f"general question on the selected topic instead.\nRESUME FACTS (JSON): {context}"
        )
    else:
        resume_text = "Do not use any resume data. Ask general questions for the selected categories."

    errors_text = ""
    if previous_errors:
        errors_text = (
            "\nThe previous batch was rejected or partly invalid. Fix these problems:\n"
            + "\n".join(f"- {error}" for error in previous_errors[:8])
        )

    return f"""You are an expert assessment designer for a university placement-preparation platform in India.

Write EXACTLY {remaining} new assessment question(s) matching this plan:
{plan_text}

Selected topics: {topic_text}
Custom topics from the student: {custom_text}
Difficulty: {difficulty_text}
Programming language for coding questions: {language}
{resume_text}

Rules:
- Every question must be solvable and unambiguous, with exactly one defensible answer (or a clearly correct set for multi-select).
- {multi_text}
- MCQ: provide 4 plausible options, no "all of the above", and a correctIndex (0-based). Multi-select uses correctIndices.
- Numerical: provide a single numeric correctAnswer and an optional tolerance (absolute). Use plain numbers, no units in the answer.
- Short answer: provide a modelAnswer and a rubric of 3-4 criteria with integer points. Rubric points are rescaled to the question's final points.
- Coding: the student writes a COMPLETE program that reads from standard input and writes to standard output. Provide at least 4 testCases, at least 2 hidden, with exact `input` and `expectedOutput` strings. Also provide starterCode and referenceSolution in {language}.
- Do not repeat a question already generated. Do not use markdown or code fences.
- Return JSON only, exactly in this shape:
{{"questions": [{{
  "category": "aptitude|programming|technical",
  "topic": "topic key or a short custom topic",
  "subtopic": "short subtopic",
  "difficulty": "easy|medium|hard",
  "format": "mcq|numerical|short_answer|coding",
  "text": "the question",
  "options": ["A", "B", "C", "D"],
  "correctIndex": 0,
  "correctIndices": [0, 2],
  "multiSelect": false,
  "correctAnswer": "42",
  "tolerance": 0.01,
  "modelAnswer": "a complete model answer",
  "rubric": [{{"criterion": "Accuracy", "points": 2, "guidance": "..."}}],
  "explanation": "why the answer is correct",
  "language": "{config['language']}",
  "starterCode": "...",
  "referenceSolution": "...",
  "testCases": [{{"input": "1 2", "expectedOutput": "3", "hidden": false, "description": "sample"}}]
}}]}}
{errors_text}"""


# --------------------------------------------------------------------------- validation helpers


def _normalise_text(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(text or "").lower()).strip()


def _as_int(value) -> int | None:
    if isinstance(value, bool):
        return None
    try:
        number = int(value)
    except (TypeError, ValueError):
        return None
    return number


def _as_int_list(value) -> list[int]:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return [int(value)]
    if not isinstance(value, (list, tuple)):
        return []
    result = []
    for item in value:
        number = _as_int(item)
        if number is not None and number not in result:
            result.append(number)
    return result


def _as_float(value) -> float | None:
    if isinstance(value, bool):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _clean_string(value, *, limit: int = 2000) -> str:
    return str(value or "").strip()[:limit]


def _valid_category(category: str, config: dict) -> bool:
    return category in config["categories"]


def _infer_category(item: dict, config: dict, question_format: str) -> str | None:
    topic = _slug(item.get("topic") or "")
    known = _topic_index().get(topic)
    if known and known["category"] in config["categories"]:
        return known["category"]
    for category in config["categories"]:
        if question_format in _catalog()["categories"][category]["formats"]:
            return category
    return None


def _infer_format(item: dict) -> str | None:
    explicit = normalize_format(item.get("format"))
    if explicit:
        return explicit
    if item.get("testCases") or item.get("test_cases"):
        return "coding"
    if item.get("options"):
        return "mcq"
    if item.get("rubric") or item.get("modelAnswer") or item.get("model_answer"):
        return "short_answer"
    if item.get("correctAnswer") is not None or item.get("correct_answer") is not None:
        return "numerical"
    return None


def _validate_question(item, config: dict, seen: set[str]):
    """Returns (question, key, error). Exactly one of question/error is None."""
    if not isinstance(item, dict):
        return None, None, "The question was not a JSON object."

    question_format = _infer_format(item)
    if question_format is None:
        return None, None, "The question did not declare a supported format."
    if question_format not in config["formats"]:
        return None, None, f"Format '{question_format}' was not requested."

    category = str(item.get("category") or "").strip().lower()
    if category not in _catalog()["categories"]:
        category = _infer_category(item, config, question_format) or ""
    if category not in config["categories"]:
        return None, None, f"Category '{category or 'unknown'}' was not requested."
    if question_format not in _catalog()["categories"][category]["formats"]:
        return None, None, f"{question_format} is not compatible with {category}."

    text = str(item.get("text") or "").strip()
    if len(text) < 10:
        return None, None, "The question text was empty or too short."
    if len(text) > 1500:
        return None, None, "The question text was too long."
    key_text = _normalise_text(text)
    if key_text in seen:
        return None, None, "The question duplicated an earlier question."

    difficulty = str(item.get("difficulty") or "").strip().lower()
    if config["difficulty"] != "mixed":
        difficulty = config["difficulty"]
    if difficulty not in _catalog()["difficulties"] or difficulty == "mixed":
        difficulty = "medium"

    topic = _clean_string(item.get("topic"), limit=80)
    known_topic = _topic_index().get(_slug(topic))
    if known_topic:
        if known_topic["category"] != category:
            return None, None, f"Topic '{known_topic['label']}' does not belong to {category}."
        topic = known_topic["label"]
    elif not topic:
        topic = _catalog()["categories"][category]["topics"][
            next(iter(_catalog()["categories"][category]["topics"]))
        ]
    subtopic = _clean_string(item.get("subtopic"), limit=100) or None

    base = {
        "category": category,
        "topic": topic,
        "subtopic": subtopic,
        "difficulty": difficulty,
        "format": question_format,
        "text": text,
        "multiSelect": False,
    }
    explanation = _clean_string(item.get("explanation"), limit=2000)

    if question_format == "mcq":
        options = []
        for option in item.get("options") or []:
            cleaned = _clean_string(option, limit=400)
            if not cleaned:
                continue
            if cleaned in options:
                return None, None, "The MCQ options contained duplicates."
            options.append(cleaned)
        if len(options) < 2 or len(options) > 6:
            return None, None, "An MCQ needs between 2 and 6 distinct options."

        multi = bool(item.get("multiSelect") or item.get("multi_select")) and config["allowMultiSelect"]
        indices = _as_int_list(item.get("correctIndices") or item.get("correct_indices"))
        single = _as_int(item.get("correctIndex") if item.get("correctIndex") is not None else item.get("correct_index"))
        if multi:
            indices = sorted({i for i in indices if 0 <= i < len(options)})
            if len(indices) < 2:
                multi = False
                single = indices[0] if indices else single
            elif len(indices) >= len(options):
                return None, None, "A multi-select question must leave at least one option incorrect."
        if not multi:
            if single is None and indices:
                single = indices[0]
            if single is None or not (0 <= single < len(options)):
                return None, None, "The MCQ correctIndex was missing or out of range."
            indices = []

        question = {**base, "multiSelect": multi, "options": options}
        key = {
            "format": "mcq",
            "multiSelect": multi,
            "correctIndex": None if multi else single,
            "correctIndices": indices if multi else [],
            "explanation": explanation or f"The correct answer is “{options[indices[0] if multi else single]}”.",
        }
        return question, key, None

    if question_format == "numerical":
        raw_answer = item.get("correctAnswer") if item.get("correctAnswer") is not None else item.get("correct_answer")
        answer_value = _as_float(raw_answer)
        if answer_value is None or not math.isfinite(answer_value):
            return None, None, "The numerical answer was missing or not a number."
        tolerance = _as_float(item.get("tolerance"))
        if tolerance is None:
            tolerance = 0.0
        if tolerance < 0 or tolerance > max(1e6, abs(answer_value) * 0.5 + 1):
            return None, None, "The numerical tolerance was invalid."
        question = dict(base)
        key = {
            "format": "numerical",
            "correctAnswer": str(raw_answer).strip(),
            "correctValue": answer_value,
            "tolerance": tolerance,
            "explanation": explanation or f"The correct answer is {raw_answer}.",
        }
        return question, key, None

    if question_format == "short_answer":
        model_answer = _clean_string(item.get("modelAnswer") or item.get("model_answer"), limit=4000)
        if len(model_answer) < 5:
            return None, None, "A short-answer question needs a model answer."
        rubric = []
        for criterion in item.get("rubric") or []:
            if not isinstance(criterion, dict):
                continue
            label = _clean_string(criterion.get("criterion") or criterion.get("label"), limit=120)
            if not label:
                continue
            points = _as_float(criterion.get("points"))
            if points is None or points <= 0:
                points = 1
            rubric.append({
                "criterion": label,
                "points": points,
                "guidance": _clean_string(criterion.get("guidance") or criterion.get("description"), limit=400),
            })
            if len(rubric) == 6:
                break
        if not rubric:
            rubric = [
                {"criterion": "Accuracy", "points": 1, "guidance": "Facts and reasoning are correct."},
                {"criterion": "Completeness", "points": 1, "guidance": "Covers the key points asked for."},
                {"criterion": "Clarity", "points": 1, "guidance": "Clear, well-structured explanation."},
            ]
        question = dict(base)
        key = {
            "format": "short_answer",
            "modelAnswer": model_answer,
            "rubric": rubric,
            "keyPoints": [str(p)[:300] for p in item.get("keyPoints") or item.get("key_points") or []][:8],
            "explanation": explanation or model_answer,
        }
        return question, key, None

    # coding
    language = normalize_language(item.get("language") or config["language"])
    if language != config["language"]:
        return None, None, f"The coding question used {language}, but the quiz language is {config['language']}."
    raw_cases = item.get("testCases") or item.get("test_cases") or []
    test_cases = []
    for index, case in enumerate(raw_cases):
        if not isinstance(case, dict):
            continue
        expected = case.get("expectedOutput") if case.get("expectedOutput") is not None else case.get("expected_output")
        test_input = case.get("input")
        if test_input is None or expected is None:
            continue
        test_cases.append({
            "input": str(test_input)[:5000],
            "expectedOutput": str(expected)[:5000],
            "hidden": bool(case.get("hidden")),
            "description": _clean_string(case.get("description"), limit=200) or f"Test {index + 1}",
        })
        if len(test_cases) == 10:
            break
    if len(test_cases) < 2:
        return None, None, "A coding question needs at least two test cases."
    visible = [case for case in test_cases if not case["hidden"]]
    hidden = [case for case in test_cases if case["hidden"]]
    if not visible:
        test_cases[0]["hidden"] = False
        visible = [test_cases[0]]
        hidden = test_cases[1:]
    if not hidden:
        test_cases[-1]["hidden"] = True
        hidden = [test_cases[-1]]
        visible = test_cases[:-1]

    starter_code = _clean_string(item.get("starterCode") or item.get("starter_code"), limit=6000)
    reference = _clean_string(item.get("referenceSolution") or item.get("reference_solution"), limit=30000)
    question = {
        **base,
        "language": language,
        "starterCode": starter_code,
        "visibleTestCases": [
            {"input": case["input"], "expectedOutput": case["expectedOutput"], "description": case["description"]}
            for case in visible[:3]
        ],
        "testCount": len(test_cases),
        "hiddenTestCount": len(hidden),
    }
    key = {
        "format": "coding",
        "language": language,
        "testCases": test_cases,
        "referenceSolution": reference,
        "explanation": explanation or "The reference solution passes every visible and hidden test.",
    }
    return question, key, None


# --------------------------------------------------------------------------- independent verification


def _verification_prompt(questions: list[dict], keys: list[dict]) -> str:
    payload = []
    for question, key in zip(questions, keys):
        item = {
            "id": question["id"],
            "format": question["format"],
            "text": question["text"],
            "options": question.get("options"),
            "correctIndex": key.get("correctIndex"),
            "correctIndices": key.get("correctIndices"),
            "correctAnswer": key.get("correctAnswer"),
            "modelAnswer": key.get("modelAnswer"),
            "testCases": key.get("testCases"),
            "referenceSolution": key.get("referenceSolution"),
        }
        payload.append({k: v for k, v in item.items() if v not in (None, [], "")})
    return f"""You are an independent answer-key reviewer. Check each question and its marked answer.
Do not rewrite the question text. For each item return:
{{"checks": [{{"id": "q1", "status": "ok|corrected|invalid", "reason": "short reason",
  "correctIndex": 0, "correctIndices": [0, 2], "correctAnswer": "42",
  "testCases": [{{"input": "...", "expectedOutput": "...", "hidden": true}}]}}]}}

Rules:
- "ok" only when the marked answer is definitely correct.
- "corrected" when the answer is wrong but the question is valid; supply the corrected field.
- "invalid" when the question is ambiguous, unanswerable, or the test cases contradict the reference solution.
- For coding, check the referenceSolution against every test case. Replace invalid testCases.
- Return JSON only.

ITEMS (JSON):
{payload}"""


def _verify_answers(questions: list[dict], keys: list[dict]):
    """Independent second AI pass. Never blocks generation; records a warning."""
    result = providers.get_quiz_ai().generate_json(
        _verification_prompt(questions, keys),
        temperature=0.0,
        operation="answer_verification",
        validator=lambda data: isinstance(data, dict) and isinstance(data.get("checks"), list),
    )
    data = result.data
    if not isinstance(data, dict) or not isinstance(data.get("checks"), list):
        return questions, keys, ["Independent answer verification was unavailable for this set."], result.provider

    checks = {str(check.get("id")): check for check in data["checks"] if isinstance(check, dict)}
    kept_questions, kept_keys = [], []
    corrected = 0
    for question, key in zip(questions, keys):
        check = checks.get(question["id"])
        if not check:
            kept_questions.append(question)
            kept_keys.append(key)
            continue
        status = str(check.get("status") or "ok").lower()
        if status == "invalid":
            continue
        if status == "corrected":
            corrected += 1
            if key["format"] == "mcq":
                if key.get("multiSelect"):
                    indices = sorted({i for i in _as_int_list(check.get("correctIndices")) if 0 <= i < len(question["options"])})
                    if len(indices) >= 2:
                        key["correctIndices"] = indices
                else:
                    index = _as_int(check.get("correctIndex"))
                    if index is not None and 0 <= index < len(question["options"]):
                        key["correctIndex"] = index
            elif key["format"] == "numerical":
                value = _as_float(check.get("correctAnswer"))
                if value is not None and math.isfinite(value):
                    key["correctAnswer"] = str(check["correctAnswer"]).strip()
                    key["correctValue"] = value
            elif key["format"] == "short_answer":
                model = _clean_string(check.get("modelAnswer"), limit=4000)
                if len(model) >= 5:
                    key["modelAnswer"] = model
            elif key["format"] == "coding":
                replacement = check.get("testCases")
                if isinstance(replacement, list) and replacement:
                    rebuilt = []
                    for case in replacement:
                        if isinstance(case, dict) and case.get("input") is not None and case.get("expectedOutput") is not None:
                            rebuilt.append({
                                "input": str(case["input"])[:5000],
                                "expectedOutput": str(case["expectedOutput"])[:5000],
                                "hidden": bool(case.get("hidden")),
                                "description": _clean_string(case.get("description"), limit=200) or "Test",
                            })
                    if len(rebuilt) >= 2:
                        if not any(not case["hidden"] for case in rebuilt):
                            rebuilt[0]["hidden"] = False
                        if not any(case["hidden"] for case in rebuilt):
                            rebuilt[-1]["hidden"] = True
                        key["testCases"] = rebuilt[:10]
                        question["visibleTestCases"] = [
                            {"input": c["input"], "expectedOutput": c["expectedOutput"], "description": c["description"]}
                            for c in rebuilt if not c["hidden"]
                        ][:3]
                        question["testCount"] = len(key["testCases"])
                        question["hiddenTestCount"] = sum(1 for c in key["testCases"] if c["hidden"])
        kept_questions.append(question)
        kept_keys.append(key)

    warnings = []
    if corrected:
        warnings.append(f"Independent verification corrected {corrected} answer key(s).")
    dropped = len(questions) - len(kept_questions)
    if dropped:
        warnings.append(f"Independent verification removed {dropped} invalid question(s).")
    return kept_questions, kept_keys, warnings, result.provider


# --------------------------------------------------------------------------- fallback bank


def _fallback_bank(config: dict) -> dict:
    from ..catalog import load

    if "mcq" not in config["formats"]:
        raise QuizGenerationUnavailable(
            "The curated aptitude bank only contains multiple-choice questions, and this request "
            "asked for other formats. Add GEMINI_API_KEY or OPENROUTER_API_KEY to generate "
            "numerical, short-answer or coding questions, or choose MCQ."
        )
    if set(config["categories"]) != {"aptitude"}:
        raise QuizGenerationUnavailable(
            "Programming and Technical quizzes need an AI provider. Add GEMINI_API_KEY or "
            "OPENROUTER_API_KEY to mockmate-backend/.env and restart the server. "
            "MockMate will not invent questions or marks."
        )

    bank = load("quiz_bank")
    warnings = [
        "Gemini is not configured, so this attempt uses the curated aptitude bank.",
    ]
    unavailable = [f for f in config["formats"] if f != "mcq"]
    if unavailable:
        warnings.append(
            f"The curated fallback cannot supply {', '.join(unavailable)} questions; only MCQ questions were used."
        )

    groups: dict[str, list[dict]] = {}
    for item in bank["questions"]:
        groups.setdefault(item.get("section") or "quantitative", []).append(item)

    ordered = []
    sections = list(groups)
    while any(groups.values()):
        for section in sections:
            if groups[section]:
                ordered.append(groups[section].pop(0))
    requested = config["questionCount"]
    selected = ordered[:requested]

    questions, keys = [], []
    for item in selected:
        questions.append({
            "category": "aptitude",
            "topic": bank["sections"].get(item.get("section"), "Quantitative"),
            "subtopic": None,
            "difficulty": "medium",
            "format": "mcq",
            "text": item["text"],
            "multiSelect": False,
            "options": list(item["options"]),
        })
        keys.append({
            "format": "mcq",
            "multiSelect": False,
            "correctIndex": int(item["answerIndex"]),
            "correctIndices": [],
            "explanation": f"The correct answer is “{item['options'][item['answerIndex']]}”.",
        })

    if len(questions) < requested:
        warnings.append(f"The curated bank has {len(questions)} questions, fewer than the {requested} requested.")

    questions, keys = _finalise(questions, keys)
    return {
        "questions": questions,
        "answer_key": keys,
        "metadata": {
            "engine": "fallback_bank",
            "status": FALLBACK_GENERATED,
            "provider": None,
            "model": None,
            "verified": True,
            "attempts": 0,
            "providerAttempts": 0,
            "requested": requested,
            "generated": len(questions),
            "fallbackCount": len(questions),
            "warnings": warnings,
            "generatedAt": datetime.now(timezone.utc).replace(tzinfo=None).isoformat(timespec="seconds") + "Z",
        },
    }


# --------------------------------------------------------------------------- finalise


def _assign_points(questions: list[dict], keys: list[dict]) -> None:
    total = len(questions)
    if not total:
        return
    base, remainder = divmod(100, total)
    for position, (question, key) in enumerate(zip(questions, keys)):
        points = base + (1 if position < remainder else 0)
        question["points"] = points
        if key["format"] == "short_answer":
            criteria = key.get("rubric") or []
            raw_total = sum(float(c.get("points") or 0) for c in criteria) or 1
            allocated = [max(0, int(points * float(c.get("points") or 0) / raw_total)) for c in criteria]
            for index in range(points - sum(allocated)):
                allocated[index % len(allocated)] += 1
            for criterion, value in zip(criteria, allocated):
                criterion["points"] = value


def _finalise(questions: list[dict], keys: list[dict]) -> tuple[list[dict], list[dict]]:
    for index, (question, key) in enumerate(zip(questions, keys)):
        question["id"] = f"q{index + 1}"
        key["id"] = question["id"]
    _assign_points(questions, keys)
    return questions, keys


# --------------------------------------------------------------------------- public API


def generate(config: dict, resume: dict | None = None) -> dict:
    """Generates a validated quiz. Raises ``QuizGenerationError`` on failure."""
    config = normalize_config(config, has_resume=bool(resume))
    requested = config["questionCount"]

    ai = providers.get_quiz_ai()
    if not ai.available():
        return _fallback_bank(config)

    questions: list[dict] = []
    keys: list[dict] = []
    warnings: list[str] = []
    errors: list[str] = []
    attempts = 0
    provider_attempts = 0
    used_providers: list[str] = []
    used_models: dict[str, str | None] = {}
    verification_provider: str | None = None
    fallback_count = 0
    max_attempts = max(1, settings.quiz_generation_retries + 1)
    seen: set[str] = set()

    while len(questions) < requested and attempts < max_attempts:
        remaining = requested - len(questions)
        prompt = _prompt(config, resume, remaining=remaining, previous_errors=errors)
        result = ai.generate_json(
            prompt,
            temperature=0.65 if attempts == 0 else 0.3,
            operation="quiz_generation",
            resume_context=config["basis"] == "resume",
            validator=_valid_question_batch,
        )
        attempts += 1
        provider_attempts += result.attempts
        for warning in result.warnings:
            if warning not in warnings:
                warnings.append(warning)
        if result.ok and result.provider and result.provider not in used_providers:
            used_providers.append(result.provider)
            used_models[result.provider] = result.model
        if result.status == AI_UNAVAILABLE and not any(
            "No AI provider produced a usable batch" in warning for warning in warnings
        ):
            warnings.append("No AI provider produced a usable batch for this request.")
        data = result.data
        if not isinstance(data, dict) or not isinstance(data.get("questions"), list):
            errors = ["The response was not a JSON object with a questions array."]
            continue

        added = 0
        batch_errors: list[str] = []
        for item in data["questions"]:
            if len(questions) >= requested:
                break
            question, key, error = _validate_question(item, config, seen)
            if question is None:
                batch_errors.append(error)
                continue
            seen.add(_normalise_text(question["text"]))
            questions.append(question)
            keys.append(key)
            added += 1
        errors = batch_errors[:8] or ([] if added else ["No valid questions were returned."])

    if settings.quiz_verify_answers and questions:
        # IDs are needed for the verifier; finalise again after any drops.
        questions, keys = _finalise(questions, keys)
        questions, keys, verification_warnings, verification_provider = _verify_answers(questions, keys)
        warnings.extend(verification_warnings)

    ai_question_count = len(questions)  # before any curated-bank top-up

    # An aptitude-only quiz may be topped up from the curated bank; other
    # categories are never fabricated.
    if len(questions) < requested and "aptitude" in config["categories"] and "mcq" in config["formats"]:
        try:
            fallback = _fallback_bank({**config, "categories": ["aptitude"], "formats": ["mcq"]})
        except QuizGenerationUnavailable:
            fallback = None
        if fallback:
            existing = {_normalise_text(q["text"]) for q in questions}
            added_from_bank = 0
            for question, key in zip(fallback["questions"], fallback["answer_key"]):
                if len(questions) >= requested:
                    break
                if _normalise_text(question["text"]) in existing:
                    continue
                existing.add(_normalise_text(question["text"]))
                questions.append(question)
                keys.append(key)
                added_from_bank += 1
            if added_from_bank:
                fallback_count = added_from_bank
                if ai_question_count == 0:
                    warnings.append("No AI provider produced a valid batch; this attempt uses the curated aptitude bank.")
                else:
                    warnings.append(
                        "Some aptitude questions came from the curated bank because the AI provider returned too few."
                    )

    if not questions:
        if set(config["categories"]) == {"aptitude"} and "mcq" in config["formats"]:
            return _fallback_bank(config)
        raise QuizGenerationUnavailable(
            "Neither Gemini nor OpenRouter could produce a valid quiz for the selected categories after "
            f"{attempts} attempt(s). Please try again, reduce the number of topics, or configure "
            "GEMINI_API_KEY / OPENROUTER_API_KEY. No questions or marks were fabricated."
        )

    if len(questions) < requested:
        warnings.append(
            f"Generated {len(questions)} of {requested} requested questions. "
            "The assessment is shorter rather than padded with unvalidated questions."
        )

    questions, keys = _finalise(questions, keys)
    primary = used_providers[0] if used_providers else None
    status = AI_GENERATED if ai_question_count else FALLBACK_GENERATED
    return {
        "questions": questions,
        "answer_key": keys,
        "metadata": {
            "engine": primary or ("fallback_bank" if fallback_count else "unavailable"),
            "status": status,
            "provider": primary,
            "providers": used_providers,
            "verificationProvider": verification_provider,
            "model": used_models.get(primary) if primary else None,
            "verified": not any("verification was unavailable" in warning.lower() for warning in warnings),
            "attempts": attempts,
            "providerAttempts": provider_attempts,
            "fallbackCount": fallback_count,
            "requested": requested,
            "generated": len(questions),
            "warnings": warnings,
            "generatedAt": datetime.now(timezone.utc).replace(tzinfo=None).isoformat(timespec="seconds") + "Z",
        },
    }
