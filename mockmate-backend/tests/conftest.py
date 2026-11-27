"""Test set-up: a temporary SQLite database and no external AI calls."""
import io
import os
import tempfile
import wave

import numpy as np
import pytest

_db_dir = tempfile.mkdtemp()
os.environ.setdefault("DATABASE_URL", f"sqlite:///{_db_dir}/test.db")
# Tests must never consume real provider quota or send student data off-box.
# Both providers stay disabled unless an individual test opts in with a mock.
os.environ["GEMINI_API_KEY"] = ""
os.environ["OPENROUTER_API_KEY"] = ""
os.environ["GOOGLE_STT_FALLBACK"] = "false"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def demo_headers(client):
    response = client.post("/api/auth/login", json={"email": "candidate@mockmate.app", "password": "Demo@1234"})
    return {"Authorization": f"Bearer {response.json()['token']}"}


def make_wav(seconds: float = 2.0) -> bytes:
    """A short tone, encoded as WAV (stands in for a recorded answer)."""
    rate = 16_000
    t = np.linspace(0, seconds, int(rate * seconds), endpoint=False)
    samples = (0.3 * np.sin(2 * np.pi * 220 * t) * 32767).astype(np.int16)
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(samples.tobytes())
    return buffer.getvalue()


def make_jpeg(width: int = 320, height: int = 240) -> bytes:
    import cv2

    image = np.full((height, width, 3), 220, dtype=np.uint8)
    return cv2.imencode(".jpg", image)[1].tobytes()
