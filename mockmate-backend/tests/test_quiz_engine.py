"""Tests for the dynamic quiz engine.

Gemini and the code sandbox are mocked, so these run offline and never
execute student code in the test process.
"""
import copy

import pytest

from app.ai import gemini, quiz_generator
from app.services import quiz_evaluator, rate_limit, sandbox


@pytest.fixture(autouse=True)
def _reset_rate_limit():
    rate_limit.reset()
    yield
    rate_limit.reset()


# --------------------------------------------------------------------------- fixtures


def _mcq(text, options, correct_index, *, multi=False, correct_indices=None, topic="dbms"):
    item = {
        "category": "technical",
        "topic": topic,
        "subtopic": "SQL",
        "difficulty": "medium",
        "format": "mcq",
        "text": text,
        "options": options,
        "correctIndex": correct_index,
        "explanation": "The marked option is the only correct one.",
    }
    if multi:
        item["multiSelect"] = True
        item["correctIndices"] = correct_indices
        item.pop("correctIndex", None)
    return item


def _numerical(text, answer="42", tolerance=0.5):
    return {
        "category": "technical",
        "topic": "dbms",
        "difficulty": "medium",
        "format": "numerical",
        "text": text,
        "correctAnswer": answer,
        "tolerance": tolerance,
        "explanation": "Straight arithmetic.",
    }


def _short_answer(text="Explain polymorphism in one paragraph."):
    return {
        "category": "technical",
        "topic": "oop",
        "difficulty": "medium",
        "format": "short_answer",
        "text": text,
        "modelAnswer": "Polymorphism lets one interface represent different concrete behaviours.",
        "rubric": [
            {"criterion": "Accuracy", "points": 2, "guidance": "Definition is correct."},
            {"criterion": "Completeness", "points": 1, "guidance": "Mentions an example."},
            {"criterion": "Clarity", "points": 1, "guidance": "Readable explanation."},
        ],
        "explanation": "Polymorphism means many forms.",
    }


def _coding(text="Read two integers and print their sum."):
    return {
        "category": "technical",
        "topic": "python",
        "difficulty": "medium",
        "format": "coding",
        "text": text,
        "language": "python",
        "starterCode": "a, b = map(int, input().split())\n",
        "referenceSolution": "a, b = map(int, input().split())\nprint(a + b)\n",
        "testCases": [
            {"input": "1 2", "expectedOutput": "3", "hidden": False, "description": "sample"},
            {"input": "5 7", "expectedOutput": "12", "hidden": True, "description": "hidden"},
        ],
        "explanation": "Add the two numbers.",
    }


def _fake_questions():
    return [
        _mcq("Which SQL clause filters grouped rows?", ["WHERE", "HAVING", "ORDER BY", "LIMIT"], 1),
        _mcq(
            "Which of these are SQL aggregate functions?",
            ["COUNT", "SELECT", "SUM", "FROM"],
            None,
            multi=True,
            correct_indices=[0, 2],
        ),
        _numerical("What is 6 multiplied by 7?"),
        _short_answer(),
        _coding(),
    ]


def _install_fake_gemini(monkeypatch):
    """Mocks Gemini generation, verification and short-answer grading."""
    state = {"enabled": True}

    def fake_generate_json(prompt, temperature=0.4):
        if "independent answer-key reviewer" in prompt:
            return {"checks": [{"id": f"q{i}", "status": "ok", "reason": "verified"} for i in range(1, 6)]}
        if "grading a short written answer" in prompt:
            return {
                "criteria": [
                    {"criterion": "Accuracy", "score": 10, "feedback": "Accurate definition."},
                    {"criterion": "Completeness", "score": 5, "feedback": "Example included."},
                    {"criterion": "Clarity", "score": 5, "feedback": "Clear writing."},
                ],
                "overall": "A solid answer.",
                "strengths": ["Accurate"],
                "improvements": ["Add one more example"],
            }
        return {"questions": copy.deepcopy(_fake_questions())}

    monkeypatch.setattr(gemini, "is_enabled", lambda: state["enabled"])
    monkeypatch.setattr(gemini, "generate_json", fake_generate_json)
    return state


def _generate(client, headers, **overrides):
    body = {
        "categories": ["technical"],
        "questionCount": 5,
        "formats": ["mcq", "numerical", "short_answer", "coding"],
        "difficulty": "medium",
        "allowMultiSelect": True,
        "language": "python",
        "durationSeconds": 600,
        **overrides,
    }
    return client.post("/api/quizzes/generate", json=body, headers=headers)


# --------------------------------------------------------------------------- catalog & config


def test_catalog_lists_every_category_and_capability(client, demo_headers):
    response = client.get("/api/quizzes/catalog", headers=demo_headers)
    assert response.status_code == 200
    data = response.json()
    assert [category["id"] for category in data["categories"]] == ["aptitude", "programming", "technical"]
    assert {"mcq", "numerical", "short_answer", "coding"} <= set(data["formats"])
    assert data["limits"] == {"minQuestions": 5, "maxQuestions": 50, "minDurationSeconds": 120, "maxDurationSeconds": 7200}
    assert data["capabilities"]["gemini"] is False
    assert data["capabilities"]["codingEvaluation"] is False


def test_config_rejects_incompatible_formats():
    with pytest.raises(quiz_generator.QuizConfigError) as error:
        quiz_generator.normalize_config(
            {"categories": ["aptitude"], "questionCount": 5, "formats": ["coding"]}
        )
    assert "Coding" in str(error.value) or "cannot be used" in str(error.value)


def test_config_rejects_question_count_outside_limits():
    for count in (4, 51):
        with pytest.raises(quiz_generator.QuizConfigError):
            quiz_generator.normalize_config({"categories": ["aptitude"], "questionCount": count})


def test_config_rejects_topic_from_another_category():
    with pytest.raises(quiz_generator.QuizConfigError):
        quiz_generator.normalize_config(
            {"categories": ["aptitude"], "topics": ["dbms"], "questionCount": 5}
        )


def test_config_requires_a_resume_for_resume_basis():
    with pytest.raises(quiz_generator.QuizConfigError) as error:
        quiz_generator.normalize_config(
            {"categories": ["aptitude"], "basis": "resume", "questionCount": 5},
            has_resume=False,
        )
    assert "resume" in str(error.value).lower()


def test_config_validates_custom_distribution():
    with pytest.raises(quiz_generator.QuizConfigError) as error:
        quiz_generator.normalize_config(
            {
                "categories": ["aptitude", "technical"],
                "questionCount": 10,
                "distribution": "custom",
                "categoryDistribution": {"aptitude": 4},
            }
        )
    assert "technical" in str(error.value)


def test_config_builds_a_format_plan_per_category():
    config = quiz_generator.normalize_config(
        {
            "categories": ["aptitude", "technical"],
            "questionCount": 10,
            "formats": ["mcq", "short_answer"],
        }
    )
    assert config["categoryDistribution"] == {"aptitude": 5, "technical": 5}
    assert config["countsByFormat"]["mcq"] + config["countsByFormat"]["short_answer"] == 10
    assert sum(slot["count"] for slot in config["plan"]) == 10
    catalog = quiz_generator.public_catalog()
    allowed = {category["id"]: set(category["formats"]) for category in catalog["categories"]}
    assert all(slot["format"] in allowed[slot["category"]] for slot in config["plan"])


# --------------------------------------------------------------------------- generation


def test_aptitude_falls_back_to_the_curated_bank(client, demo_headers):
    response = _generate(client, demo_headers, categories=["aptitude"], formats=["mcq"], questionCount=10)
    assert response.status_code == 200
    data = response.json()
    assert data["generation"]["engine"] == "fallback_bank"
    assert len(data["questions"]) == 10
    assert all("answerIndex" not in question for question in data["questions"])
    assert all("correctIndex" not in question for question in data["questions"])
    assert data["remainingSeconds"] > 0
    assert any("curated aptitude bank" in warning for warning in data["generation"]["warnings"])


def test_programming_without_gemini_is_reported_not_faked(client, demo_headers):
    response = _generate(client, demo_headers, categories=["programming"], formats=["mcq"], questionCount=5)
    assert response.status_code == 503
    detail = response.json()["detail"]
    assert detail["code"] == "quiz_generation_unavailable"
    assert "GEMINI_API_KEY" in detail["message"]


def test_generate_returns_422_for_invalid_combination(client, demo_headers):
    response = _generate(client, demo_headers, categories=["aptitude"], formats=["coding"], questionCount=5)
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "invalid_quiz_config"


def test_generation_is_validated_verified_and_never_padded(client, demo_headers, monkeypatch):
    _install_fake_gemini(monkeypatch)
    response = _generate(client, demo_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["generation"]["engine"] == "gemini"
    assert data["generation"]["verified"] is True
    assert len(data["questions"]) == 5
    assert sum(question["points"] for question in data["questions"]) == 100
    assert all("correctIndex" not in question for question in data["questions"])
    assert all("modelAnswer" not in question for question in data["questions"])

    formats = [question["format"] for question in data["questions"]]
    assert formats.count("mcq") == 2
    assert {"numerical", "short_answer", "coding"} <= set(formats)


def test_duplicate_questions_are_dropped_and_short_sets_are_not_padded(client, demo_headers, monkeypatch):
    state = _install_fake_gemini(monkeypatch)
    duplicate = _fake_questions()[0]

    def only_duplicates(prompt, temperature=0.4):
        if "independent answer-key reviewer" in prompt:
            return {"checks": [{"id": "q1", "status": "ok"}]}
        return {"questions": [copy.deepcopy(duplicate), copy.deepcopy(duplicate)]}

    monkeypatch.setattr(gemini, "generate_json", only_duplicates)
    response = _generate(
        client,
        demo_headers,
        categories=["technical"],
        formats=["mcq"],
        allowMultiSelect=False,
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data["questions"]) == 1
    assert data["generation"]["generated"] == 1
    assert any("shorter rather than padded" in warning for warning in data["generation"]["warnings"])
    assert state["enabled"] is True


def test_invalid_generation_is_not_shown_to_the_student(client, demo_headers, monkeypatch):
    _install_fake_gemini(monkeypatch)

    def malformed(prompt, temperature=0.4):
        return {"questions": [{"format": "mcq", "text": "short", "options": ["only one"]}]}

    monkeypatch.setattr(gemini, "generate_json", malformed)
    response = _generate(client, demo_headers)
    assert response.status_code == 503
    assert "No questions or marks were fabricated" in response.json()["detail"]["message"]


# --------------------------------------------------------------------------- evaluation units


def test_numerical_matching_normalises_input():
    key = {"correctValue": 1200.0, "tolerance": 0}
    assert quiz_evaluator._numeric_match("1,200", key)
    assert quiz_evaluator._numeric_match("1200.0", key)
    assert not quiz_evaluator._numeric_match("1201", key)
    percent = {"correctValue": 0.5, "tolerance": 0.001}
    assert quiz_evaluator._numeric_match("50%", percent)
    fraction = {"correctValue": 0.25, "tolerance": 0.0001}
    assert quiz_evaluator._numeric_match("1/4", fraction)
    tolerance = {"correctValue": 42.0, "tolerance": 0.5}
    assert quiz_evaluator._numeric_match("42.4", tolerance)
    assert not quiz_evaluator._numeric_match("43", tolerance)


def test_option_parsing_accepts_letters_indices_and_text():
    options = ["Alpha", "Beta", "Gamma", "Delta"]
    assert quiz_evaluator._option_index("B", options) == 1
    assert quiz_evaluator._option_index("2", options) == 2
    assert quiz_evaluator._option_index("gamma", options) == 2
    assert quiz_evaluator._option_indices("A,C", options) == [0, 2]
    assert quiz_evaluator._option_indices([3, 0, 0], options) == [0, 3]


def test_coding_marks_are_partial_and_hidden_tests_stay_private(monkeypatch):
    monkeypatch.setattr(sandbox, "status", lambda: {"provider": "test", "available": True})

    def fake_run(language, code, test_cases, timeout_seconds=None):
        return [
            {"index": 0, "passed": True, "output": "3", "error": "", "durationMs": 4},
            {"index": 1, "passed": False, "output": "4", "error": "", "durationMs": 5},
        ]

    monkeypatch.setattr(sandbox, "run_tests", fake_run)
    questions = [
        {
            "id": "q1",
            "format": "coding",
            "category": "technical",
            "topic": "Python",
            "difficulty": "medium",
            "language": "python",
            "points": 20,
        }
    ]
    keys = [
        {
            "id": "q1",
            "format": "coding",
            "language": "python",
            "testCases": [
                {"input": "1 2", "expectedOutput": "3", "hidden": False, "description": "sample"},
                {"input": "5 7", "expectedOutput": "12", "hidden": True, "description": "hidden"},
            ],
        }
    ]
    evaluation = quiz_evaluator.evaluate(questions, keys, {"q1": {"code": "print(1)"}})
    result = evaluation["questions"][0]
    assert result["status"] == "partial"
    assert result["earnedPoints"] == 10
    assert result["passedTests"] == 1 and result["totalTests"] == 2
    hidden = result["tests"][1]
    assert hidden["hidden"] is True
    assert "input" not in hidden and "expectedOutput" not in hidden
    assert hidden["message"] == "Hidden test failed."


def test_sandbox_unavailable_excludes_coding_without_a_mark(monkeypatch):
    monkeypatch.setattr(sandbox, "status", lambda: {"provider": "none", "available": False})

    def unavailable(*args, **kwargs):
        raise sandbox.SandboxUnavailable("No sandbox configured.")

    monkeypatch.setattr(sandbox, "run_tests", unavailable)
    questions = [
        {
            "id": "q1",
            "format": "coding",
            "category": "technical",
            "topic": "Python",
            "difficulty": "medium",
            "language": "python",
            "points": 20,
        }
    ]
    keys = [{"id": "q1", "format": "coding", "language": "python", "testCases": [{"input": "", "expectedOutput": ""}]}]
    evaluation = quiz_evaluator.evaluate(questions, keys, {"q1": {"code": "print(1)"}})
    result = evaluation["questions"][0]
    assert result["status"] == "not_evaluated"
    assert result["earnedPoints"] == 0
    assert "excluded from the score" in result["evaluationNote"]
    assert evaluation["summary"]["evaluationStatus"] == "unavailable"


# --------------------------------------------------------------------------- submission & security


def test_full_hybrid_submission_scores_and_hides_answers(client, demo_headers, monkeypatch):
    state = _install_fake_gemini(monkeypatch)
    monkeypatch.setattr(sandbox, "status", lambda: {"provider": "test", "available": True})
    monkeypatch.setattr(
        sandbox,
        "run_tests",
        lambda language, code, test_cases, timeout_seconds=None: [
            {"index": index, "passed": True, "output": "ok", "error": "", "durationMs": 3}
            for index in range(len(test_cases))
        ],
    )

    quiz = _generate(client, demo_headers).json()
    quiz_id = quiz["quizId"]

    # Before submission the snapshot must not leak any answer key.
    snapshot = client.get(f"/api/quizzes/{quiz_id}", headers=demo_headers).json()
    serialised = str(snapshot)
    for secret in ("correctIndex", "correctIndices", "correctAnswer", "modelAnswer", "referenceSolution", "testCases"):
        assert secret not in serialised
    assert snapshot["status"] == "in_progress"

    answers = {
        "q1": 1,
        "q2": [0, 2],
        "q3": "42.4",
        "q4": "Polymorphism lets one interface represent different concrete behaviours.",
        "q5": {"code": "a, b = map(int, input().split())\nprint(a + b)"},
    }
    result = client.post(
        f"/api/quizzes/{quiz_id}/submit",
        json={"answers": answers, "durationSeconds": 321},
        headers=demo_headers,
    )
    assert result.status_code == 200
    payload = result.json()
    assert payload["mode"] == "quiz"
    assert payload["status"] == "completed"
    assert payload["details"]["scorePercent"] == 100.0
    assert payload["details"]["correct"] == 5
    assert payload["details"]["evaluationStatus"] == "complete"
    assert sum(section["score"] for section in payload["sectionScores"]) == 100

    # Idempotent: a duplicate submission returns the original result.
    duplicate = client.post(
        f"/api/quizzes/{quiz_id}/submit",
        json={"answers": {"q1": 0}},
        headers=demo_headers,
    ).json()
    assert duplicate["id"] == payload["id"]
    assert duplicate["details"]["scorePercent"] == 100.0

    review = client.get(f"/api/quizzes/{quiz_id}/review", headers=demo_headers).json()
    assert review["score"] == 100.0
    coding = next(item for item in review["questions"] if item["format"] == "coding")
    assert "testCases" not in coding and "referenceSolution" not in coding
    assert all("input" not in test for test in coding["tests"] if test["hidden"])

    scorecard = client.get(f"/api/quizzes/{quiz_id}/result", headers=demo_headers).json()
    assert scorecard["quizId"] == quiz_id
    assert scorecard["evaluation"]["summary"]["scorePercent"] == 100.0
    assert scorecard["generation"]["engine"] == "gemini"
    assert state["enabled"] is True


def test_unavailable_evaluators_are_excluded_from_the_score(client, demo_headers, monkeypatch):
    state = _install_fake_gemini(monkeypatch)
    quiz = _generate(client, demo_headers).json()
    quiz_id = quiz["quizId"]

    # Gemini is switched off after generation, and no sandbox is configured.
    state["enabled"] = False
    monkeypatch.setattr(sandbox, "status", lambda: {"provider": "none", "available": False})

    result = client.post(
        f"/api/quizzes/{quiz_id}/submit",
        json={
            "answers": {
                "q1": 1,
                "q2": [0, 2],
                "q3": "42",
                "q4": "An attempt at a written answer.",
                "q5": {"code": "print('hello')"},
            }
        },
        headers=demo_headers,
    ).json()

    assert result["status"] == "completed"
    assert result["details"]["evaluationStatus"] == "partial"
    assert result["details"]["notEvaluated"] == 2
    # 3 deterministic questions, 60 points, all correct → 100% of evaluated points.
    assert result["details"]["scorePercent"] == 100.0
    summary = client.get(f"/api/quizzes/{quiz_id}/result", headers=demo_headers).json()["evaluation"]["summary"]
    assert summary["notEvaluated"] == 2
    assert summary["correct"] == 3


def test_ownership_is_enforced_for_every_attempt_endpoint(client, demo_headers, monkeypatch):
    _install_fake_gemini(monkeypatch)
    quiz_id = _generate(client, demo_headers).json()["quizId"]

    registration = client.post(
        "/api/auth/register",
        json={
            "fullName": "Quiz Intruder",
            "email": "quiz.intruder@example.com",
            "password": "Intruder@123",
            "programme": "B.Tech CSE",
        },
    )
    other_headers = {"Authorization": f"Bearer {registration.json()['token']}"}

    for method, path in (
        ("get", f"/api/quizzes/{quiz_id}"),
        ("get", f"/api/quizzes/{quiz_id}/result"),
        ("get", f"/api/quizzes/{quiz_id}/review"),
        ("post", f"/api/quizzes/{quiz_id}/submit"),
        ("post", f"/api/quizzes/{quiz_id}/retry"),
    ):
        response = getattr(client, method)(path, headers=other_headers, json={"answers": {}}) if method == "post" else getattr(client, method)(path, headers=other_headers)
        assert response.status_code == 404, (method, path, response.status_code)


def test_oversized_answers_are_rejected(client, demo_headers, monkeypatch):
    _install_fake_gemini(monkeypatch)
    quiz_id = _generate(client, demo_headers).json()["quizId"]
    response = client.post(
        f"/api/quizzes/{quiz_id}/submit",
        json={"answers": {"q4": "x" * 25_000}},
        headers=demo_headers,
    )
    assert response.status_code == 413


def test_result_is_not_available_before_submission(client, demo_headers, monkeypatch):
    _install_fake_gemini(monkeypatch)
    quiz_id = _generate(client, demo_headers).json()["quizId"]
    assert client.get(f"/api/quizzes/{quiz_id}/result", headers=demo_headers).status_code == 409
    assert client.get(f"/api/quizzes/{quiz_id}/review", headers=demo_headers).status_code == 409


# --------------------------------------------------------------------------- history, analytics, retry


def test_history_analytics_and_retry_use_persisted_attempts(client, demo_headers, monkeypatch):
    _install_fake_gemini(monkeypatch)
    quiz_id = _generate(client, demo_headers).json()["quizId"]
    client.post(
        f"/api/quizzes/{quiz_id}/submit",
        json={"answers": {"q1": 1, "q2": [0, 2], "q3": "42"}},
        headers=demo_headers,
    )

    history = client.get("/api/quizzes/history", headers=demo_headers).json()
    entry = next(item for item in history if item["quizId"] == quiz_id)
    assert entry["status"] == "incomplete"
    assert entry["resultId"]
    assert entry["questionCount"] == 5

    analytics = client.get("/api/quizzes/analytics", headers=demo_headers).json()
    assert analytics["attempts"] >= 1
    assert any(item["key"] == "technical" for item in analytics["byCategory"])
    assert analytics["trend"] and analytics["trend"][-1]["quizId"] == quiz_id

    retry = client.post(f"/api/quizzes/{quiz_id}/retry", headers=demo_headers)
    assert retry.status_code == 200
    new_quiz = retry.json()
    assert new_quiz["quizId"] != quiz_id
    assert new_quiz["status"] == "in_progress"
    assert new_quiz["config"]["categories"] == ["technical"]
    assert len(new_quiz["questions"]) == 5


def test_retry_of_an_aptitude_attempt_without_gemini_uses_the_bank(client, demo_headers):
    quiz = client.get("/api/quizzes/aptitude", headers=demo_headers).json()
    retry = client.post(f"/api/quizzes/{quiz['quizId']}/retry", headers=demo_headers)
    assert retry.status_code == 200
    assert retry.json()["generation"]["engine"] == "fallback_bank"


def test_generation_rate_limit_is_enforced(client, demo_headers, monkeypatch):
    monkeypatch.setattr("app.routers.quizzes.settings.quiz_generate_per_hour", 1)
    first = _generate(client, demo_headers, categories=["aptitude"], formats=["mcq"], questionCount=5)
    assert first.status_code == 200
    second = _generate(client, demo_headers, categories=["aptitude"], formats=["mcq"], questionCount=5)
    assert second.status_code == 429
    assert second.headers.get("Retry-After")


def test_result_total_score_supports_dynamic_sections():
    from app.models import Result

    dynamic = Result(
        user_id="stu-test",
        mode="quiz",
        title="AI Quiz",
        domain_id="cse",
        section_scores=[{"score": 42.5}, {"score": 17.5}],
    )
    assert dynamic.total_score() == 60
    legacy = Result(
        user_id="stu-test",
        mode="quiz",
        title="Aptitude",
        domain_id="cse",
        section_scores=[{"correct": 3, "total": 10}],
    )
    assert legacy.total_score() == 30


def test_schema_upgrade_is_additive_and_idempotent(tmp_path):
    from sqlalchemy import create_engine, text

    from app.migrations import ensure_schema

    engine = create_engine(f"sqlite:///{(tmp_path / 'legacy.db').as_posix()}")
    with engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE quiz_attempts (id VARCHAR(32) PRIMARY KEY, user_id VARCHAR(32), "
                "question_ids TEXT, created_at DATETIME)"
            )
        )
        connection.execute(
            text(
                "INSERT INTO quiz_attempts (id, user_id, question_ids, created_at) "
                "VALUES ('quiz-legacy', 'stu-legacy', '[\"q1\"]', '2026-01-01 10:00:00')"
            )
        )

    added = ensure_schema(engine)
    assert "answer_key" in added and "status" in added and "evaluation" in added
    assert ensure_schema(engine) == []  # idempotent

    with engine.connect() as connection:
        row = connection.execute(text("SELECT id, question_ids, status FROM quiz_attempts")).one()
    assert row[0] == "quiz-legacy"
    assert row[1] == '["q1"]'
    assert row[2] == "in_progress"


# --------------------------------------------------------------------------- legacy compatibility


def test_legacy_aptitude_flow_still_works(client, demo_headers):
    quiz = client.get("/api/quizzes/aptitude", headers=demo_headers).json()
    assert len(quiz["questions"]) == 10
    assert all("answerIndex" not in question for question in quiz["questions"])

    snapshot = client.get(f"/api/quizzes/{quiz['quizId']}", headers=demo_headers).json()
    assert snapshot["questions"] and "correctIndex" not in str(snapshot)

    result = client.post(
        f"/api/quizzes/{quiz['quizId']}/submit",
        json={"answers": {"q1": 1, "q2": 2, "q3": 0}, "durationSeconds": 200},
        headers=demo_headers,
    ).json()
    assert sum(section["correct"] for section in result["sectionScores"]) == 2
    assert result["status"] == "incomplete"
