"""
MockMate API — FastAPI application.

Run:  uvicorn app.main:app --reload --port 8000
Docs: http://localhost:8000/docs
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models  # noqa: F401 — registers the tables
from .ai import gemini, providers, speech, vision
from .config import get_settings
from .database import Base, SessionLocal, engine
from .migrations import ensure_schema
from .routers import auth, group_discussions, interviews, quizzes, resumes, sessions, users
from .seed import seed_demo_data

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(name)s  %(message)s")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # create_all never adds columns to an existing table, so installed
    # databases get the dynamic-quiz columns added in place (additive only).
    ensure_schema(engine)
    with SessionLocal() as db:
        seed_demo_data(db)
    if gemini.is_enabled():
        logging.getLogger("mockmate").info("Gemini is enabled for questions, resume parsing, scoring and discussions")
    else:
        logging.getLogger("mockmate").warning(
            "GEMINI_API_KEY is not set — quiz requests will try OpenRouter (when configured) "
            "and then the built-in question bank. Add a key to mockmate-backend/.env and restart."
        )
    if providers.get_quiz_ai().openrouter_provider.available():
        logging.getLogger("mockmate").info(
            "OpenRouter is enabled as the secondary quiz provider (model: %s).", settings.openrouter_model
        )
    if settings.secret_key == "change-this-secret-key-in-production":
        logging.getLogger("mockmate").warning(
            "SECRET_KEY is the default value — set a long random SECRET_KEY in mockmate-backend/.env "
            "so login tokens cannot be forged."
        )
    # Load the AI models in the background so the first request is fast.
    speech.preload_in_background()
    vision.preload_in_background()
    yield


app = FastAPI(
    title=settings.app_name,
    description="AI-powered mock interview and group discussion platform.",
    lifespan=lifespan,
)

LOCAL_ORIGINS = r"https?://(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?"

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=LOCAL_ORIGINS if settings.cors_allow_local else None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (auth.router, users.router, resumes.router, interviews.router, group_discussions.router, quizzes.router, sessions.router):
    app.include_router(router, prefix=settings.api_prefix)


@app.get(f"{settings.api_prefix}/health", tags=["health"])
def health():
    """Shows which AI engines are ready."""
    from .services import sandbox

    capabilities = providers.get_quiz_ai().capabilities()
    generation = (
        "gemini + openrouter" if capabilities["gemini"] and capabilities["openrouter"]
        else "gemini" if capabilities["gemini"]
        else "openrouter" if capabilities["openrouter"]
        else "curated aptitude bank only"
    )
    return {
        "status": "ok",
        "ai": {
            "gemini": "ready" if gemini.is_enabled() else "not configured (local fallback in use)",
            "whisper": speech.model_status(),
            "yolo": vision.yolo_status(),
            "opencv": "ready",
        },
        "quiz": {
            "generation": generation,
            "openrouter": "ready" if capabilities["openrouter"] else "not configured",
            "shortAnswerEvaluation": "ready" if capabilities["shortAnswerEvaluation"] else "unavailable",
            "codingEvaluation": sandbox.status(),
        },
    }
