"""Quiz-scoped AI provider abstraction: Gemini (primary) → OpenRouter (secondary).

Only quiz generation and quiz short-answer evaluation use this module.
Gemini TTS, Whisper, YOLO, resume parsing, scoring and group-discussion agents
keep using their existing code paths unchanged.

Gemini is never re-implemented here: the Gemini adapter delegates to
``app.ai.gemini.generate_json``, which remains the single SDK call site.
"""
from __future__ import annotations

import json
import logging
import random
import re
from time import sleep
from typing import Callable

import httpx

from ..config import get_settings
from . import gemini
from .provider_types import (
    AI_GENERATED,
    AI_UNAVAILABLE,
    FALLBACK_GENERATED,
    ProviderError,
    ProviderResponseError,
    ProviderResult,
    classify_exception,
    classify_http_status,
    redact,
)

logger = logging.getLogger("mockmate.providers")
settings = get_settings()


# --------------------------------------------------------------------------- response parsing


def parse_json_text(text, *, provider: str = "ai"):
    """Parses a provider reply, tolerating ```json fences and surrounding text."""
    if isinstance(text, (dict, list)):
        return text
    raw = str(text or "").strip()
    if not raw:
        raise ProviderResponseError("The provider returned an empty reply.", provider=provider)

    candidates = [raw]
    candidates.extend(block.strip() for block in re.findall(r"```(?:json)?\s*(.*?)```", raw, re.S))
    for opener, closer in (("{", "}"), ("[", "]")):
        start, end = raw.find(opener), raw.rfind(closer)
        if start >= 0 and end > start:
            candidates.append(raw[start : end + 1])

    for candidate in candidates:
        if not candidate:
            continue
        try:
            return json.loads(candidate)
        except (ValueError, TypeError):
            continue
    raise ProviderResponseError("The provider reply was not valid JSON.", provider=provider)


# --------------------------------------------------------------------------- HTTP transport


def post_chat_completion(url: str, headers: dict, payload: dict, timeout: float) -> httpx.Response:
    """One HTTP call. Kept separate so tests never touch the network."""
    with httpx.Client(timeout=timeout) as client:
        return client.post(url, headers=headers, json=payload)


# --------------------------------------------------------------------------- providers


class GeminiProvider:
    name = "gemini"

    def available(self) -> bool:
        return gemini.is_enabled()

    def model(self) -> str | None:
        return settings.gemini_model

    def generate_json(self, prompt: str, temperature: float = 0.4):
        gemini.consume_last_error()  # discard anything left by an earlier operation
        data = gemini.generate_json(prompt, temperature=temperature)
        error = gemini.consume_last_error()
        if error is not None:
            raise error
        if data is None:
            raise ProviderResponseError("Gemini returned no JSON.", provider=self.name)
        return data


class OpenRouterProvider:
    name = "openrouter"

    def available(self) -> bool:
        return settings.openrouter_available

    def model(self) -> str | None:
        return settings.openrouter_model

    def generate_json(self, prompt: str, temperature: float = 0.4):
        url = settings.openrouter_base_url.rstrip("/") + "/chat/completions"
        # The key is only ever placed in the outgoing header, never in logs,
        # metadata or an exception message.
        headers = {
            "Authorization": f"Bearer {settings.openrouter_api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": settings.openrouter_model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": temperature,
        }
        try:
            response = post_chat_completion(url, headers, payload, settings.openrouter_timeout_seconds)
        except httpx.TimeoutException as error:
            raise ProviderTimeoutError("The OpenRouter request timed out.", provider=self.name) from error
        except httpx.TransportError as error:
            raise ProviderNetworkError("OpenRouter could not be reached.", provider=self.name) from error

        status = getattr(response, "status_code", 200)
        if status >= 400:
            logger.warning("OpenRouter request failed with HTTP %s", status)
            raise classify_http_status(int(status), self.name)
        try:
            body = response.json()
        except (ValueError, TypeError) as error:
            raise ProviderResponseError("OpenRouter returned an unreadable body.", provider=self.name) from error
        if not isinstance(body, dict):
            raise ProviderResponseError("OpenRouter returned an unexpected body.", provider=self.name)
        choices = body.get("choices")
        if not isinstance(choices, list) or not choices:
            raise ProviderResponseError("OpenRouter returned no completion choices.", provider=self.name)
        first = choices[0]
        message = first.get("message") if isinstance(first, dict) else None
        content = message.get("content") if isinstance(message, dict) else None
        if isinstance(content, list):  # some free models use OpenAI's part-list format
            content = "".join(
                str(part.get("text") or part.get("content") or "")
                for part in content
                if isinstance(part, dict)
            )
        if not isinstance(content, str):
            raise ProviderResponseError("OpenRouter returned no message content.", provider=self.name)
        return parse_json_text(content, provider=self.name)


# --------------------------------------------------------------------------- manager


class QuizAIManager:
    """Runs one AI operation with bounded retries and a single fallback chain.

    Transport retries live here only. ``quiz_generator``'s own loop handles
    *validation* regeneration with corrected prompts, so the two layers do not
    retry the same transport error repeatedly.
    """

    def __init__(self, gemini_provider=None, openrouter_provider=None):
        self.gemini_provider = gemini_provider or GeminiProvider()
        self.openrouter_provider = openrouter_provider or OpenRouterProvider()

    def available(self) -> bool:
        return self.gemini_provider.available() or self.openrouter_provider.available()

    def capabilities(self) -> dict:
        return {
            "gemini": self.gemini_provider.available(),
            "openrouter": self.openrouter_provider.available(),
            "generation": self.available(),
            "shortAnswerEvaluation": self.available(),
            "resumeOpenRouter": settings.openrouter_available and settings.openrouter_allow_resume_context,
        }

    def _invoke_with_retries(
        self,
        provider,
        prompt: str,
        temperature: float,
        retries: int,
        validator: Callable | None = None,
    ):
        attempts = 0
        max_retries = max(0, min(int(retries or 0), 5))
        while True:
            attempts += 1
            try:
                try:
                    data = provider.generate_json(prompt, temperature)
                except ProviderError:
                    raise
                except Exception as error:  # defensive: SDKs throw many shapes
                    raise classify_exception(error, provider.name) from error
                if validator is not None and not validator(data):
                    raise ProviderResponseError(
                        "The provider reply did not have the required structure.", provider=provider.name
                    )
                return data, attempts, None
            except Exception as error:
                failure = error if isinstance(error, ProviderError) else classify_exception(error, provider.name)
                if not failure.retryable or attempts > max_retries:
                    return None, attempts, failure
                base = max(0.0, float(settings.quiz_provider_retry_base_seconds))
                ceiling = max(0.0, float(settings.quiz_provider_retry_max_seconds))
                delay = min(ceiling, base * (2 ** (attempts - 1))) * (0.75 + random.random() * 0.5)
                logger.info(
                    "%s request failed (%s); retry %d/%d in %.2fs",
                    provider.name,
                    type(failure).__name__,
                    attempts,
                    max_retries,
                    delay,
                )
                sleep(delay)

    def _invoke_openrouter(self, prompt: str, temperature: float, validator: Callable | None = None):
        data, attempts, failure = self._invoke_with_retries(
            self.openrouter_provider, prompt, temperature, settings.openrouter_max_retries, validator
        )
        corrections = max(0, min(int(settings.quiz_openrouter_correction_attempts or 0), 2))
        if isinstance(failure, ProviderResponseError) and corrections:
            corrected = (
                prompt
                + "\n\nYour previous reply was not valid JSON. Return one valid JSON object only, "
                "with no markdown fences or commentary."
            )
            for _ in range(corrections):
                new_data, new_attempts, new_failure = self._invoke_with_retries(
                    self.openrouter_provider, corrected, temperature, retries=0, validator=validator
                )
                attempts += new_attempts
                if new_data is not None:
                    return new_data, attempts, None
                failure = new_failure
        return data, attempts, failure

    def generate_json(
        self,
        prompt: str,
        temperature: float = 0.4,
        *,
        operation: str = "generation",
        resume_context: bool = False,
        validator: Callable | None = None,
    ) -> ProviderResult:
        """Executes one AI JSON operation. Never raises for provider failures."""
        attempts = 0
        warnings: list[str] = []
        errors: list[str] = []

        if self.gemini_provider.available():
            data, used, failure = self._invoke_with_retries(
                self.gemini_provider, prompt, temperature, settings.quiz_provider_max_retries, validator
            )
            attempts += used
            if data is not None:
                return ProviderResult(
                    data=data,
                    status=AI_GENERATED,
                    provider=self.gemini_provider.name,
                    model=self.gemini_provider.model(),
                    attempts=attempts,
                )
            errors.append(f"gemini: {failure}")
        else:
            warnings.append("Gemini is not configured; OpenRouter was tried next.")

        if self.openrouter_provider.available():
            if resume_context and not settings.openrouter_allow_resume_context:
                warnings.append(
                    "OpenRouter fallback was skipped for resume-based questions; "
                    "set OPENROUTER_ALLOW_RESUME_CONTEXT=true to opt in."
                )
            else:
                data, used, failure = self._invoke_openrouter(prompt, temperature, validator)
                attempts += used
                if data is not None:
                    return ProviderResult(
                        data=data,
                        status=AI_GENERATED,
                        provider=self.openrouter_provider.name,
                        model=self.openrouter_provider.model(),
                        attempts=attempts,
                        warnings=warnings,
                    )
                errors.append(f"openrouter: {failure}")
        else:
            warnings.append("OpenRouter is not configured.")

        logger.warning("Quiz AI operation '%s' had no available provider result.", operation)
        return ProviderResult(
            status=AI_UNAVAILABLE,
            attempts=attempts,
            warnings=warnings,
            errors=[redact(error) for error in errors],
        )


_manager = QuizAIManager()


def get_quiz_ai() -> QuizAIManager:
    return _manager


__all__ = [
    "AI_GENERATED",
    "AI_UNAVAILABLE",
    "FALLBACK_GENERATED",
    "GeminiProvider",
    "OpenRouterProvider",
    "ProviderResult",
    "QuizAIManager",
    "get_quiz_ai",
    "parse_json_text",
    "post_chat_completion",
]
