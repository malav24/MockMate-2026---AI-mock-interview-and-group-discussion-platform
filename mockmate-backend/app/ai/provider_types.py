"""Shared, dependency-free types for quiz AI providers.

These constants and errors are used by the Gemini adapter, the OpenRouter
adapter and the quiz provider manager. This module deliberately imports no
SDK or HTTP client so it can be used everywhere without side effects.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

# Internal execution status — never a claim that a fallback is AI-generated.
AI_GENERATED = "AI_GENERATED"
FALLBACK_GENERATED = "FALLBACK_GENERATED"
AI_UNAVAILABLE = "AI_UNAVAILABLE"


def redact(text: Any) -> str:
    """Removes credentials from anything that may be logged or returned."""
    value = str(text or "")
    value = re.sub(r"(?i)(bearer\s+)\S+", r"\1[redacted]", value)
    value = re.sub(r"sk-or-[A-Za-z0-9_-]+", "[redacted]", value)
    value = re.sub(r"(?i)(api[_-]?key\s*[=:]\s*)\S+", r"\1[redacted]", value)
    return value[:300]


class ProviderError(Exception):
    """Base class for a provider failure. Never carries a credential."""

    retryable = False

    def __init__(self, message: str, *, provider: str = "", status_code: int | None = None):
        super().__init__(redact(message))
        self.provider = provider
        self.status_code = status_code


class ProviderAuthError(ProviderError):
    """401/403 — do not retry, fall through to the next provider."""

    retryable = False


class ProviderRequestError(ProviderError):
    """400/404/422 — invalid or unsupported request; do not retry repeatedly."""

    retryable = False


class ProviderRateLimitError(ProviderError):
    """429 — retry a bounded number of times."""

    retryable = True


class ProviderUnavailableError(ProviderError):
    """503 and other 5xx — retry a bounded number of times."""

    retryable = True


class ProviderTimeoutError(ProviderError):
    """Explicit request timeout — retry a bounded number of times."""

    retryable = True


class ProviderNetworkError(ProviderError):
    """Connection/DNS failure — retry a bounded number of times."""

    retryable = True


class ProviderResponseError(ProviderError):
    """Malformed or unusable response body; corrected once, then rejected."""

    retryable = False


def classify_http_status(status: int, provider: str = "") -> ProviderError:
    """Maps an HTTP status to a provider error with the right retry policy."""
    if status in (401, 403):
        return ProviderAuthError(f"Provider authentication failed (HTTP {status}).", provider=provider, status_code=status)
    if status == 429:
        return ProviderRateLimitError(f"Provider rate limit reached (HTTP 429).", provider=provider, status_code=status)
    if status in (400, 404, 405, 409, 413, 422):
        return ProviderRequestError(f"Provider rejected the request (HTTP {status}).", provider=provider, status_code=status)
    if 500 <= status <= 599:
        return ProviderUnavailableError(f"Provider is temporarily unavailable (HTTP {status}).", provider=provider, status_code=status)
    return ProviderRequestError(f"Provider returned an unexpected HTTP {status}.", provider=provider, status_code=status)


def classify_exception(error: Exception, provider: str = "") -> ProviderError:
    """Best-effort classification for SDK/HTTP exceptions without logging data."""
    status = getattr(error, "status_code", None)
    if status is None:
        response = getattr(error, "response", None)
        status = getattr(response, "status_code", None)
    if status is None:
        status = getattr(error, "code", None)
    if isinstance(status, str) and status.isdigit():
        status = int(status)
    if isinstance(status, int) and 100 <= status <= 599:
        return classify_http_status(status, provider)

    name = type(error).__name__.lower()
    message = redact(error).lower()
    if "timeout" in name or "timeoutexception" in name or "timed out" in message or "deadline" in message:
        return ProviderTimeoutError("The provider request timed out.", provider=provider)
    if "network" in name or "connect" in name or "transport" in name or "unreachable" in message:
        return ProviderNetworkError("The provider could not be reached.", provider=provider)
    if "permission" in message or "unauthorized" in message or "api key" in message or "authentication" in message:
        return ProviderAuthError("The provider rejected the configured credentials.", provider=provider)
    if "quota" in message or "rate limit" in message or "resource exhausted" in message:
        return ProviderRateLimitError("The provider rate limit was reached.", provider=provider)
    if "unavailable" in message or "overloaded" in message or "capacity" in message or "internal error" in message:
        return ProviderUnavailableError("The provider is temporarily unavailable.", provider=provider)
    if "invalid" in message or "bad request" in message or "safety" in message:
        return ProviderRequestError("The provider rejected the request.", provider=provider)
    # Unknown SDK failures are treated as a transient capacity problem: one
    # bounded retry is useful, an infinite one is not.
    return ProviderUnavailableError("The provider request failed.", provider=provider)


@dataclass
class ProviderResult:
    """One completed AI operation, including who produced it and how."""

    data: Any = None
    status: str = AI_UNAVAILABLE
    provider: str | None = None
    model: str | None = None
    attempts: int = 0
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return self.status == AI_GENERATED and self.data is not None
