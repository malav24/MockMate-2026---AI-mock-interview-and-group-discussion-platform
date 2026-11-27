"""
Gemini client — used for resume parsing, question generation, answer
evaluation and the AI group-discussion participants.

Every call asks Gemini for JSON and returns the parsed object, or None if
Gemini is not configured or the call fails. Callers always have a local
fallback, so MockMate keeps working without an API key or network access.
"""
import json
import logging
import re
from contextvars import ContextVar

from ..config import get_settings
from .provider_types import classify_exception, redact

logger = logging.getLogger("mockmate.gemini")
settings = get_settings()

_client = None

# The quiz provider manager needs to know *why* a call failed in order to
# classify retries. Keeping the last error in a ContextVar preserves the
# existing single SDK call site and the simple `generate_json()` contract used
# by the interview, resume and group-discussion modules.
_last_error: ContextVar = ContextVar("mockmate_gemini_last_error", default=None)


def consume_last_error():
    """Returns and clears the classified error from the most recent call."""
    error = _last_error.get()
    _last_error.set(None)
    return error


def is_enabled() -> bool:
    return bool(settings.gemini_api_key)


def _get_client():
    global _client
    if _client is None:
        from google import genai  # imported lazily: optional at runtime
        from google.genai import types

        # Gemini rejects deadlines below 10 s as INVALID_ARGUMENT.
        timeout_ms = int(max(10.0, float(settings.gemini_timeout_seconds)) * 1000)
        # Retrying lives in the quiz provider manager; SDK-level retries would
        # multiply attempts across layers and hide the real provider status.
        _client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(
                timeout=timeout_ms,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
    return _client


def _parse_json(text: str):
    """Parses JSON, tolerating a ```json fenced block around it."""
    text = text.strip()
    fenced = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if fenced:
        text = fenced.group(1)
    return json.loads(text)


def generate_json(prompt: str, temperature: float = 0.4):
    """Sends `prompt` to Gemini and returns the JSON it replies with (or None)."""
    _last_error.set(None)
    if not is_enabled():
        return None
    try:
        from google.genai import types

        response = _get_client().models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=temperature,
                response_mime_type="application/json",
            ),
        )
        return _parse_json(response.text or "")
    except Exception as error:  # network, quota, safety block, invalid JSON …
        _last_error.set(classify_exception(error, "gemini"))
        # Log the class and a redacted reason only: no prompt, student data or key.
        logger.warning("Gemini request failed (%s): %s", type(error).__name__, redact(error))
        return None
