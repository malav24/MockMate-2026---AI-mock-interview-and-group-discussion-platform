"""
Speech analysis — Whisper speech-to-text with Google Speech-to-Text as a
fallback, plus the delivery metrics used in the scorecard:

  • transcript       what the student said
  • paceWpm          words per minute
  • fillerWords      "um", "uh", "like", "basically", "actually", "you know" …
  • clarity          0–1, from Whisper's confidence in what it heard

Whisper runs locally through faster-whisper (CPU friendly). The model is
downloaded automatically the first time it is used and then cached.
Audio from the browser (WebM/Opus, MP4, OGG, WAV) is decoded with PyAV —
no separate FFmpeg installation is needed.
"""
import io
import logging
import math
import re
import threading

import numpy as np

from ..config import get_settings

logger = logging.getLogger("mockmate.speech")
settings = get_settings()

SAMPLE_RATE = 16_000
FILLER_WORDS = {"um", "umm", "uh", "uhh", "er", "erm", "hmm", "like", "basically", "actually", "literally"}

# Whisper tends to drop disfluencies; this prompt keeps fillers in the transcript.
FILLER_PROMPT = "Umm, let me think, like, hmm... Okay, uh, so basically, here's what I'm, you know, thinking."

_model = None
_model_status = "not loaded"
_model_lock = threading.Lock()


def model_status() -> str:
    return _model_status


def load_model():
    """Loads Whisper once (thread-safe). Returns the model or None."""
    global _model, _model_status
    with _model_lock:
        if _model is not None or _model_status.startswith("unavailable"):
            return _model
        try:
            _model_status = "loading"
            from faster_whisper import WhisperModel

            _model = WhisperModel(
                settings.whisper_model,
                device=settings.whisper_device,
                compute_type=settings.whisper_compute_type,
            )
            _model_status = "ready"
            logger.info("Whisper model '%s' ready", settings.whisper_model)
        except Exception as error:
            _model_status = f"unavailable ({error.__class__.__name__})"
            logger.warning("Whisper could not be loaded: %s", error)
        return _model


def preload_in_background():
    threading.Thread(target=load_model, daemon=True).start()


def decode_audio(data: bytes) -> np.ndarray:
    """Any browser audio format → mono float32 samples at 16 kHz."""
    import av

    samples = []
    with av.open(io.BytesIO(data)) as container:
        resampler = av.AudioResampler(format="flt", layout="mono", rate=SAMPLE_RATE)
        for frame in container.decode(audio=0):
            for resampled in resampler.resample(frame):
                samples.append(resampled.to_ndarray().reshape(-1))
        for resampled in resampler.resample(None):  # flush
            samples.append(resampled.to_ndarray().reshape(-1))
    return np.concatenate(samples).astype(np.float32) if samples else np.zeros(0, dtype=np.float32)


def count_filler_words(text: str) -> int:
    words = re.findall(r"[a-z']+", text.lower())
    count = sum(1 for word in words if word in FILLER_WORDS)
    count += sum(1 for i in range(1, len(words)) if words[i - 1] == "you" and words[i] == "know")
    return count


def _speaking_seconds(audio: np.ndarray) -> float:
    """Seconds that contain speech (simple energy-based voice activity)."""
    if audio.size == 0:
        return 0.0
    frame = SAMPLE_RATE // 50  # 20 ms
    usable = audio[: audio.size - audio.size % frame].reshape(-1, frame)
    energy = np.sqrt((usable**2).mean(axis=1))
    threshold = max(0.01, float(np.percentile(energy, 90)) * 0.15)
    return float((energy > threshold).sum() * frame / SAMPLE_RATE)


def _transcribe_whisper(audio: np.ndarray):
    model = load_model()
    if model is None:
        return None
    segments, _info = model.transcribe(
        audio,
        language="en",
        beam_size=1,
        vad_filter=True,
        initial_prompt=FILLER_PROMPT,
    )
    segments = list(segments)
    text = " ".join(segment.text.strip() for segment in segments).strip()
    if segments:
        # Confidence: average token probability, reduced where the model heard no speech.
        confidences = [math.exp(s.avg_logprob) * (1 - s.no_speech_prob) for s in segments]
        clarity = float(np.clip(np.mean(confidences) * 1.25, 0, 1))
    else:
        clarity = 0.0
    return text, clarity, "whisper"


def _transcribe_google(audio: np.ndarray):
    if not settings.google_stt_fallback:
        return None
    try:
        import speech_recognition as sr

        pcm = (np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes()
        text = sr.Recognizer().recognize_google(sr.AudioData(pcm, SAMPLE_RATE, 2), language="en-IN")
        return text, 0.75, "google-stt"
    except Exception as error:
        logger.warning("Google Speech-to-Text fallback failed: %s", error)
        return None


def analyse_answer(audio_bytes: bytes) -> dict:
    """Transcribes one recorded answer and measures its delivery."""
    try:
        audio = decode_audio(audio_bytes)
    except Exception as error:
        logger.warning("Could not decode audio: %s", error)
        audio = np.zeros(0, dtype=np.float32)

    duration = audio.size / SAMPLE_RATE
    result = None
    if duration >= 0.3:
        try:
            result = _transcribe_whisper(audio)
        except Exception as error:
            logger.warning("Whisper transcription failed: %s", error)
        if result is None:
            result = _transcribe_google(audio)

    transcript, clarity, engine = result if result else ("", 0.0, "unavailable")
    words = len(re.findall(r"[A-Za-z0-9']+", transcript))
    speaking = max(_speaking_seconds(audio), 1.0) if words else 0.0
    return {
        "transcript": transcript,
        "durationSeconds": round(duration, 1),
        "words": words,
        "paceWpm": round(words / speaking * 60) if speaking else 0,
        "fillerWords": count_filler_words(transcript),
        "clarity": round(clarity, 2),
        "engine": engine,
    }
