"""
Transcription service — the student's spoken contributions.

Reuses the existing Whisper pipeline (app/ai/speech.py: faster-whisper,
with Google Speech-to-Text as its fallback). Each contribution is one
completed audio clip, recorded from "mic on" until the student stops or
pauses; it is transcribed after it ends. The browser's own live captions
are shown while the student speaks as a preview only, and are used as
the transcript only if Whisper heard nothing.
"""
from ...ai import speech


def transcribe_contribution(audio_bytes: bytes, live_caption: str | None = None) -> dict:
    analysis = speech.analyse_answer(audio_bytes)
    caption = (live_caption or "").strip()
    if not analysis["transcript"] and caption:
        words = len(caption.split())
        analysis.update(
            transcript=caption,
            words=words,
            fillerWords=speech.count_filler_words(caption),
            engine="browser-caption",
        )
        if analysis["durationSeconds"]:
            analysis["paceWpm"] = round(words / max(analysis["durationSeconds"], 1.0) * 60)
    return analysis
