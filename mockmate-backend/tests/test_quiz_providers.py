"""Quiz AI provider tests.

Every external call is mocked: no Gemini or OpenRouter request ever leaves the
test process, and no real free-tier quota is consumed.
"""
import json
import logging

import httpx
import pytest

from app.ai import gemini, providers
from app.ai.provider_types import AI_GENERATED, FALLBACK_GENERATED
from app.services import quiz_evaluator, rate_limit


class StatusError(Exception):
    """Stand-in for an SDK/HTTP exception carrying a status code."""

    def __init__(self, status_code):
        super().__init__(f"HTTP {status_code}")
        self.status_code = status_code


@pytest.fixture(autouse=True)
def _offline_providers(monkeypatch):
    """Configures fast, fully mocked providers for every test in this module."""
    settings = providers.settings
    monkeypatch.setattr(settings, "gemini_api_key", "")
    monkeypatch.setattr(settings, "openrouter_api_key", "")
    monkeypatch.setattr(settings, "openrouter_enabled", True)
    monkeypatch.setattr(settings, "openrouter_base_url", "https://example.test/api/v1")
    monkeypatch.setattr(settings, "openrouter_model", "openrouter/free")
    monkeypatch.setattr(settings, "openrouter_timeout_seconds", 3.0)
    monkeypatch.setattr(settings, "openrouter_max_retries", 0)
    monkeypatch.setattr(settings, "quiz_provider_max_retries", 2)
    monkeypatch.setattr(settings, "quiz_provider_retry_base_seconds", 0.0)
    monkeypatch.setattr(settings, "quiz_provider_retry_max_seconds", 0.0)
    monkeypatch.setattr(settings, "quiz_openrouter_correction_attempts", 1)
    monkeypatch.setattr(settings, "openrouter_allow_resume_context", False)
    monkeypatch.setattr(providers, "sleep", lambda _: None)
    rate_limit.reset()
    yield
    rate_limit.reset()


def _question(text="Which SQL clause filters grouped rows?"):
    return {
        "category": "technical", "topic": "dbms", "difficulty": "medium", "format": "mcq",
        "text": text, "options": ["WHERE", "HAVING", "ORDER BY", "LIMIT"],
        "correctIndex": 1, "explanation": "HAVING filters grouped rows.",
    }


def _chat(content):
    return httpx.Response(
        200,
        json={"choices": [{"message": {"role": "assistant", "content": content}}]},
        request=httpx.Request("POST", "https://example.test/api/v1/chat/completions"),
    )


def _install_gemini(monkeypatch, responder):
    calls = []

    def fake(prompt, temperature=0.4):
        calls.append({"prompt": prompt, "temperature": temperature})
        return responder(prompt, temperature)

    monkeypatch.setattr(gemini, "is_enabled", lambda: True)
    monkeypatch.setattr(gemini, "generate_json", fake)
    return calls


def _install_openrouter(monkeypatch, replies, *, calls=None):
    """Replies are httpx.Response objects or exceptions; verification auto-replies."""
    pending = list(replies)
    recorded = calls if calls is not None else []

    def post(url, headers, payload, timeout):
        recorded.append({"url": url, "headers": headers, "payload": payload, "timeout": timeout})
        prompt = payload["messages"][0]["content"]
        if "independent answer-key reviewer" in prompt:
            return _chat(json.dumps({"checks": [{"id": f"q{i}", "status": "ok"} for i in range(1, 6)]}))
        # Repeat the last reply so multi-generation API requests stay deterministic.
        reply = pending.pop(0) if len(pending) > 1 else (
            pending[0] if pending else _chat(json.dumps({"questions": []}))
        )
        if isinstance(reply, Exception):
            raise reply
        return reply

    monkeypatch.setattr(providers, "post_chat_completion", post)
    return recorded


def _enable_openrouter(monkeypatch, key="sk-or-v1-SUPERSECRETTESTKEY"):
    monkeypatch.setattr(providers.settings, "openrouter_api_key", key)
    assert providers.settings.openrouter_available is True


# --------------------------------------------------------------------------- provider chain


def test_gemini_success_does_not_call_openrouter(monkeypatch):
    _enable_openrouter(monkeypatch)  # available, but must not be touched
    gemini_calls = _install_gemini(monkeypatch, lambda prompt, temperature: {"questions": [_question()]})
    openrouter_calls = _install_openrouter(monkeypatch, [], calls=[])

    result = providers.get_quiz_ai().generate_json("generate questions", validator=lambda data: "questions" in data)

    assert result.status == AI_GENERATED
    assert result.provider == "gemini" and result.model == providers.settings.gemini_model
    assert result.attempts == 1 and result.ok
    assert len(gemini_calls) == 1 and openrouter_calls == []


def test_gemini_503_triggers_bounded_retries(monkeypatch):
    gemini_calls = _install_gemini(monkeypatch, lambda prompt, temperature: (_ for _ in ()).throw(StatusError(503)))
    openrouter_calls = _install_openrouter(monkeypatch, [], calls=[])

    result = providers.get_quiz_ai().generate_json("generate questions")

    assert len(gemini_calls) == 3  # initial + 2 bounded retries
    assert result.attempts == 3 and not result.ok
    assert openrouter_calls == []  # no key configured in this test


def test_gemini_429_triggers_retry_handling(monkeypatch):
    calls = _install_gemini(monkeypatch, lambda prompt, temperature: (_ for _ in ()).throw(StatusError(429)))

    result = providers.get_quiz_ai().generate_json("generate questions")

    assert len(calls) == 3
    assert result.attempts == 3 and not result.ok


def test_gemini_authentication_failure_does_not_retry(monkeypatch):
    calls = _install_gemini(monkeypatch, lambda prompt, temperature: (_ for _ in ()).throw(StatusError(401)))
    openrouter_calls = _install_openrouter(monkeypatch, [], calls=[])

    result = providers.get_quiz_ai().generate_json("generate questions")

    assert len(calls) == 1  # never retry 401/403
    assert result.attempts == 1 and not result.ok
    assert openrouter_calls == []


def test_gemini_unavailable_triggers_openrouter(monkeypatch):
    _install_gemini(monkeypatch, lambda prompt, temperature: (_ for _ in ()).throw(StatusError(503)))
    _enable_openrouter(monkeypatch)
    openrouter_calls = _install_openrouter(
        monkeypatch, [_chat(json.dumps({"questions": [_question()]}))], calls=[]
    )

    result = providers.get_quiz_ai().generate_json(
        "generate questions", validator=lambda data: "questions" in data
    )

    assert result.ok and result.provider == "openrouter"
    assert result.status == AI_GENERATED and result.model == "openrouter/free"
    assert len(openrouter_calls) == 1


# --------------------------------------------------------------------------- OpenRouter responses


def test_openrouter_success_is_parsed_correctly(monkeypatch):
    _enable_openrouter(monkeypatch)
    # A fenced response with surrounding commentary is tolerated.
    content = 'Here is the JSON:\n```json\n{"questions": [' + json.dumps(_question()) + ']}\n```'
    calls = _install_openrouter(monkeypatch, [_chat(content)], calls=[])

    result = providers.get_quiz_ai().generate_json("generate questions")

    assert result.ok and result.provider == "openrouter"
    assert result.data["questions"][0]["text"] == _question()["text"]
    assert len(calls) == 1 and calls[0]["timeout"] == 3.0
    assert calls[0]["headers"]["Authorization"] == "Bearer sk-or-v1-SUPERSECRETTESTKEY"
    assert calls[0]["payload"]["model"] == "openrouter/free"


def test_openrouter_malformed_json_is_rejected(monkeypatch):
    _enable_openrouter(monkeypatch)
    calls = _install_openrouter(monkeypatch, [_chat("not json {")], calls=[])

    result = providers.get_quiz_ai().generate_json("generate questions")

    assert not result.ok and result.status == "AI_UNAVAILABLE"
    assert len(calls) == 2  # one bounded correction, then reject
    assert any("correction" in call["payload"]["messages"][0]["content"] or "not valid JSON" in
               call["payload"]["messages"][0]["content"] for call in calls)


def test_openrouter_timeout_is_handled(monkeypatch):
    _enable_openrouter(monkeypatch)
    monkeypatch.setattr(providers.settings, "openrouter_max_retries", 1)
    calls = _install_openrouter(
        monkeypatch, [httpx.TimeoutException("timeout"), httpx.TimeoutException("timeout")], calls=[]
    )

    result = providers.get_quiz_ai().generate_json("generate questions")

    assert not result.ok and len(calls) == 2
    assert result.attempts == 2


def test_openrouter_invalid_structure_is_corrected_then_rejected(monkeypatch):
    _enable_openrouter(monkeypatch)
    calls = _install_openrouter(
        monkeypatch,
        [_chat(json.dumps({"unexpected": "shape"}))] * 2,
        calls=[],
    )

    result = providers.get_quiz_ai().generate_json(
        "generate questions", validator=lambda data: "questions" in data
    )

    assert not result.ok and len(calls) == 2


# --------------------------------------------------------------------------- quiz integration


def test_both_providers_fail_triggers_compatible_local_fallback(client, demo_headers, monkeypatch):
    _install_gemini(monkeypatch, lambda prompt, temperature: (_ for _ in ()).throw(StatusError(503)))
    _enable_openrouter(monkeypatch)
    _install_openrouter(monkeypatch, [httpx.Response(503)], calls=[])

    response = client.post(
        "/api/quizzes/generate",
        json={"categories": ["aptitude"], "formats": ["mcq"], "questionCount": 5},
        headers=demo_headers,
    )

    assert response.status_code == 200
    data = response.json()
    assert data["generation"]["engine"] == "fallback_bank"
    assert data["generation"]["status"] == FALLBACK_GENERATED
    assert len(data["questions"]) == 5


def test_unsupported_fallback_configuration_returns_clear_error(client, demo_headers, monkeypatch):
    _install_gemini(monkeypatch, lambda prompt, temperature: (_ for _ in ()).throw(StatusError(503)))
    _enable_openrouter(monkeypatch)
    _install_openrouter(monkeypatch, [httpx.Response(503)], calls=[])

    response = client.post(
        "/api/quizzes/generate",
        json={"categories": ["technical"], "formats": ["mcq"], "questionCount": 5},
        headers=demo_headers,
    )

    assert response.status_code == 503
    detail = response.json()["detail"]
    assert detail["code"] == "quiz_generation_unavailable"
    assert "No questions or marks were fabricated" in detail["message"]
    assert "OPENROUTER_API_KEY" in detail["message"]


def test_short_answer_evaluation_uses_selected_provider(monkeypatch):
    _enable_openrouter(monkeypatch)
    grade = {
        "criteria": [{"criterion": "Accuracy", "score": 8, "feedback": "Mostly correct."}],
        "overall": "Good answer.", "strengths": ["Clear"], "improvements": ["Add detail"],
    }
    calls = _install_openrouter(monkeypatch, [_chat(json.dumps(grade))], calls=[])
    questions = [{
        "id": "q1", "format": "short_answer", "category": "technical", "topic": "oop",
        "difficulty": "medium", "points": 10,
    }]
    keys = [{
        "id": "q1", "format": "short_answer",
        "rubric": [{"criterion": "Accuracy", "points": 10, "guidance": "Correct facts."}],
        "modelAnswer": "A complete answer.",
    }]

    evaluation = quiz_evaluator.evaluate(questions, keys, {"q1": "My written answer."})
    result = evaluation["questions"][0]

    assert result["earnedPoints"] == 8
    assert result["evaluationProvider"] == "openrouter"
    assert evaluation["engines"]["short_answer"] == "openrouter"
    assert "grading a short written answer" in calls[0]["payload"]["messages"][0]["content"]


def test_provider_metadata_is_recorded_correctly(client, demo_headers, monkeypatch):
    _install_gemini(monkeypatch, lambda prompt, temperature: {"questions": [_question()]})
    _enable_openrouter(monkeypatch)
    _install_openrouter(monkeypatch, [], calls=[])

    response = client.post(
        "/api/quizzes/generate",
        json={"categories": ["technical"], "formats": ["mcq"], "questionCount": 5},
        headers=demo_headers,
    )

    assert response.status_code == 200
    generation = response.json()["generation"]
    assert generation["status"] == AI_GENERATED
    assert generation["provider"] == "gemini"
    assert generation["providers"] == ["gemini"]
    assert generation["model"] == providers.settings.gemini_model
    assert generation["engine"] == "gemini"


def test_legacy_aptitude_and_ownership_checks_still_work(client, demo_headers, monkeypatch):
    quiz = client.get("/api/quizzes/aptitude", headers=demo_headers).json()
    assert len(quiz["questions"]) == 10
    snapshot = client.get(f"/api/quizzes/{quiz['quizId']}", headers=demo_headers).json()
    assert snapshot["generation"]["status"] == FALLBACK_GENERATED

    registration = client.post(
        "/api/auth/register",
        json={"fullName": "Provider Intruder", "email": "provider.intruder@example.com",
              "password": "Intruder@123", "programme": "B.Tech CSE"},
    )
    other_headers = {"Authorization": f"Bearer {registration.json()['token']}"}
    assert client.get(f"/api/quizzes/{quiz['quizId']}", headers=other_headers).status_code == 404


def test_no_api_key_appears_in_logs_or_frontend_responses(client, demo_headers, monkeypatch, caplog):
    secret = "sk-or-v1-SUPERSECRETTESTKEY"
    _install_gemini(monkeypatch, lambda prompt, temperature: (_ for _ in ()).throw(StatusError(503)))
    _enable_openrouter(monkeypatch, key=secret)
    _install_openrouter(monkeypatch, [_chat(json.dumps({"questions": [_question()]}))], calls=[])

    with caplog.at_level(logging.DEBUG, logger="mockmate.providers"):
        response = client.post(
            "/api/quizzes/generate",
            json={"categories": ["technical"], "formats": ["mcq"], "questionCount": 5},
            headers=demo_headers,
        )

    assert response.status_code == 200
    assert secret not in response.text
    assert secret not in caplog.text


def test_resume_context_is_not_sent_to_openrouter_without_opt_in(monkeypatch):
    _install_gemini(monkeypatch, lambda prompt, temperature: (_ for _ in ()).throw(StatusError(503)))
    _enable_openrouter(monkeypatch)
    calls = _install_openrouter(monkeypatch, [_chat(json.dumps({"questions": [_question()]}))], calls=[])

    result = providers.get_quiz_ai().generate_json(
        "RESUME FACTS (JSON): a confidential skills summary", resume_context=True
    )

    assert not result.ok
    assert any("OPENROUTER_ALLOW_RESUME_CONTEXT" in warning for warning in result.warnings)
    assert calls == []  # no resume data leaves the server implicitly
