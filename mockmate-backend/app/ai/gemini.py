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

from ..config import get_settings

logger = logging.getLogger("mockmate.gemini")
settings = get_settings()

_client = None


def is_enabled() -> bool:
    return bool(settings.gemini_api_key)


def _get_client():
    global _client
    if _client is None:
        from google import genai  # imported lazily: optional at runtime

        _client = genai.Client(api_key=settings.gemini_api_key)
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
        logger.warning("Gemini request failed, using the local fallback: %s", error)
        return None
