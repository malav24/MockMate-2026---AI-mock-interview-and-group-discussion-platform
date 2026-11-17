"""
Application settings, read from environment variables or a `.env` file.

Every value has a safe default so the backend starts with zero setup:
SQLite database, local AI models, and Gemini switched on only when an API
key is provided.
"""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    # --- App ---
    app_name: str = "MockMate API"
    api_prefix: str = "/api"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"
    # Also accept the web app from any port on this computer or the local network
    # (Vite moves to 5174, 5175 … when 5173 is busy).
    cors_allow_local: bool = True

    # --- Database (MySQL in production, SQLite for local development) ---
    database_url: str = f"sqlite:///{(BASE_DIR / 'mockmate.db').as_posix()}"

    # --- Security ---
    secret_key: str = "change-this-secret-key-in-production"
    access_token_minutes: int = 60 * 8  # a sign-in lasts at most 8 hours

    # --- AI: Gemini (resume parsing, questions, scoring, group discussion) ---
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # --- AI: Whisper speech-to-text ---
    whisper_model: str = "base"  # tiny | base | small | medium
    whisper_device: str = "cpu"  # cpu | cuda
    whisper_compute_type: str = "int8"
    google_stt_fallback: bool = True

    # --- Group discussion: voices, lip-sync and cost limits ---
    # TTS: auto = Gemini TTS when a key is set, otherwise the browser's voices.
    gd_tts_provider: str = "auto"  # auto | gemini | browser
    gd_tts_model: str = "gemini-2.5-flash-preview-tts"
    # Lip-sync timing: whisper = word timestamps measured on the generated audio,
    # estimate = timing spread over the audio length by syllable weight.
    gd_lipsync_alignment: str = "whisper"  # whisper | estimate
    gd_max_agent_turns: int = 36  # per discussion, caps Gemini usage
    gd_max_minutes: int = 20

    # --- AI: computer vision ---
    yolo_weights: str = "yolov8n.pt"

    # --- Files written by the app (generated discussion audio) ---
    media_dir: str = str(BASE_DIR / "media")

    # --- Uploads ---
    max_resume_mb: int = 5
    max_audio_mb: int = 25

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
