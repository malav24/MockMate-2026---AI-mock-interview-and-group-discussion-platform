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

# Values that look like documentation placeholders are not usable credentials.
_PLACEHOLDER_KEYS = {"", "your-api-key", "your-key-here", "your-key", "changeme", "placeholder", "none"}


def _has_usable_key(value: str) -> bool:
    return str(value or "").strip().lower() not in _PLACEHOLDER_KEYS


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
    gemini_model: str = "gemini-3.8-flash"
    gemini_timeout_seconds: float = 20.0   # explicit SDK request timeout

    # --- AI: OpenRouter (secondary provider for quiz operations only) ---
    # Secrets come from the environment / .env only; nothing here is sent to
    # the frontend. OPENROUTER_ENABLED defaults to on, but takes effect only
    # when a real key, model and base URL are configured.
    openrouter_api_key: str = ""
    openrouter_model: str = "openrouter/free"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_enabled: bool = True
    openrouter_timeout_seconds: float = 20.0
    openrouter_max_retries: int = 1
    # Resume facts are filtered before any AI call, but there is no separate
    # consent flag for a second external provider: opt in explicitly.
    openrouter_allow_resume_context: bool = False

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

    # --- Quiz engine (AI-generated assessments + hybrid evaluation) ---
    quiz_min_questions: int = 5
    quiz_max_questions: int = 50
    quiz_default_duration_seconds: int = 900
    quiz_generation_retries: int = 2          # extra validation attempts after a failed/invalid batch
    quiz_verify_answers: bool = True          # second AI pass validates generated answer keys
    # Bounded transport retries inside the provider manager. Validation
    # regeneration stays in quiz_generator; the two layers do not multiply.
    quiz_provider_max_retries: int = 2        # extra Gemini attempts on retryable errors
    quiz_provider_retry_base_seconds: float = 0.5
    quiz_provider_retry_max_seconds: float = 4.0
    quiz_openrouter_correction_attempts: int = 1  # bounded JSON-format correction retries
    quiz_generate_per_hour: int = 60          # per-student quota for POST /quizzes/generate
    quiz_max_answer_chars: int = 20000        # one written answer
    quiz_max_code_chars: int = 50000          # one submitted program
    quiz_max_submission_kb: int = 256         # whole submission payload

    # Isolated code runner. "none" reports coding evaluation as unavailable;
    # "docker" runs each test in a throwaway, network-less container;
    # "http" forwards to an external sandbox service (QUIZ_SANDBOX_URL).
    quiz_sandbox_provider: str = "none"       # none | docker | http
    quiz_sandbox_url: str = ""
    quiz_sandbox_timeout_seconds: int = 10
    quiz_sandbox_memory_mb: int = 256
    quiz_sandbox_cpus: float = 0.5
    quiz_sandbox_image_python: str = "python:3.12-alpine"
    quiz_sandbox_image_javascript: str = "node:20-alpine"
    quiz_sandbox_image_java: str = "eclipse-temurin:21-jdk-alpine"
    quiz_sandbox_image_c: str = "gcc:13"
    quiz_sandbox_image_cpp: str = "gcc:13"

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

    @property
    def openrouter_available(self) -> bool:
        """True only when OpenRouter is explicitly usable from the environment."""
        return bool(
            self.openrouter_enabled
            and _has_usable_key(self.openrouter_api_key)
            and str(self.openrouter_model or "").strip()
            and str(self.openrouter_base_url or "").strip()
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
