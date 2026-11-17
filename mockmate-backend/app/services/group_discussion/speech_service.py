"""
Speech service — text-to-speech for the agents' voices.

Provider chain:
  gemini   Gemini TTS (gemini-2.5-flash-preview-tts) using the existing
           GEMINI_API_KEY. Each agent has its own prebuilt voice and
           delivery style. Returns 24 kHz 16-bit mono PCM, stored as WAV.
  browser  No server audio. The web app speaks with the browser's own
           voices and drives lip-sync from the browser's word events.
           Used when no key is set or Gemini TTS fails (quota, network).

Whisper is NOT used here — it is only for speech-to-text.
"""
import io
import logging
import time
import wave
from dataclasses import dataclass
from pathlib import Path

from ...ai import gemini
from ...agents.base_agent import VoiceProfile
from ...config import get_settings

logger = logging.getLogger("mockmate.gd.speech")
settings = get_settings()

PCM_RATE = 24_000
COOL_DOWN_SECONDS = 120  # after a failure (e.g. quota), skip Gemini TTS for a while
_paused_until = 0.0


@dataclass
class SpeechAudio:
    wav: bytes
    duration_ms: int
    engine: str


def provider() -> str:
    choice = (settings.gd_tts_provider or "auto").lower()
    if choice == "browser":
        return "browser"
    return "gemini" if gemini.is_enabled() else "browser"


def pcm_to_wav(pcm: bytes, rate: int = PCM_RATE) -> bytes:
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(pcm)
    return buffer.getvalue()


def _rate_from_mime(mime: str | None) -> int:
    for part in (mime or "").split(";"):
        if part.strip().startswith("rate="):
            try:
                return int(part.split("=", 1)[1])
            except ValueError:
                pass
    return PCM_RATE


def _gemini_tts(text: str, voice: VoiceProfile) -> SpeechAudio | None:
    try:
        from google.genai import types

        response = gemini._get_client().models.generate_content(  # reuse the shared client
            model=settings.gd_tts_model,
            contents=f"{voice.style}: {text}",
            config=types.GenerateContentConfig(
                response_modalities=["AUDIO"],
                speech_config=types.SpeechConfig(
                    voice_config=types.VoiceConfig(
                        prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice.gemini_voice)
                    )
                ),
            ),
        )
        part = response.candidates[0].content.parts[0]
        data = part.inline_data.data
        if isinstance(data, str):  # some SDK versions return base64 text
            import base64

            data = base64.b64decode(data)
        rate = _rate_from_mime(getattr(part.inline_data, "mime_type", None))
        if not data:
            return None
        duration_ms = int(len(data) / 2 / rate * 1000)
        return SpeechAudio(pcm_to_wav(data, rate), duration_ms, "gemini-tts")
    except Exception as error:  # quota, network, safety block …
        global _paused_until
        _paused_until = time.monotonic() + COOL_DOWN_SECONDS
        logger.warning("Gemini TTS failed, browser voices will be used for %ss: %s", COOL_DOWN_SECONDS, error)
        return None


def synthesize(text: str, voice: VoiceProfile) -> SpeechAudio | None:
    """Returns server audio, or None when the browser should speak the line."""
    if provider() == "gemini" and time.monotonic() >= _paused_until:
        return _gemini_tts(text, voice)
    return None


def audio_path(discussion_id: str, turn_id: str) -> Path:
    return Path(settings.media_dir) / "group-discussions" / discussion_id / f"{turn_id}.wav"


def save_audio(discussion_id: str, turn_id: str, audio: SpeechAudio) -> str:
    path = audio_path(discussion_id, turn_id)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(audio.wav)
    return str(path)
