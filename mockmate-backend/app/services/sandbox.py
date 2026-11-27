"""Isolated code runner for coding questions.

Student code is NEVER executed in the FastAPI process. Two adapters are
supported:

* ``docker`` — each test runs in a throwaway container with no network,
  a read-only workspace, a memory cap, a CPU cap, a PID cap and a timeout.
* ``http``  — the code is forwarded to an external sandbox service configured
  with ``QUIZ_SANDBOX_URL``.

When no adapter is configured (the default), ``SandboxUnavailable`` is raised
and the evaluator reports coding questions as *not evaluated*. It never
awards a guessed mark.
"""
from __future__ import annotations

import json
import logging
import shutil
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

from ..config import get_settings

logger = logging.getLogger("mockmate.sandbox")
settings = get_settings()

SUPPORTED_LANGUAGES = {"python", "java", "c", "cpp", "javascript"}

_IMAGE_SETTING = {
    "python": "quiz_sandbox_image_python",
    "javascript": "quiz_sandbox_image_javascript",
    "java": "quiz_sandbox_image_java",
    "c": "quiz_sandbox_image_c",
    "cpp": "quiz_sandbox_image_cpp",
}

_SOURCE_FILE = {
    "python": "main.py",
    "javascript": "main.js",
    "java": "Main.java",
    "c": "main.c",
    "cpp": "main.cpp",
}

_PREFLIGHTED_IMAGES: set[str] = set()


class SandboxError(Exception):
    pass


class SandboxUnavailable(SandboxError):
    """No isolated runner is configured or the runner cannot be reached."""


def _image(language: str) -> str:
    return str(getattr(settings, _IMAGE_SETTING[language]))


def status() -> dict:
    provider = (settings.quiz_sandbox_provider or "none").strip().lower()
    if provider == "docker":
        if shutil.which("docker") is None:
            return {"provider": "docker", "available": False, "reason": "Docker is not installed or not on PATH."}
        return {
            "provider": "docker",
            "available": True,
            "reason": "Each test runs in a network-less, read-only Docker container.",
            "images": {language: _image(language) for language in SUPPORTED_LANGUAGES},
        }
    if provider == "http":
        if not settings.quiz_sandbox_url:
            return {"provider": "http", "available": False, "reason": "QUIZ_SANDBOX_URL is not set."}
        return {"provider": "http", "available": True, "reason": "Code is sent to the configured sandbox service."}
    return {
        "provider": "none",
        "available": False,
        "reason": "No isolated code runner is configured. Set QUIZ_SANDBOX_PROVIDER=docker or http.",
    }


def _normalise_output(value: str) -> str:
    lines = str(value or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")
    return "\n".join(line.rstrip() for line in lines).strip()


def _run_docker(language: str, code: str, test_cases: list[dict], timeout_seconds: int) -> list[dict]:
    if shutil.which("docker") is None:
        raise SandboxUnavailable("Docker is not installed or not on PATH.")

    image = _image(language)
    if image not in _PREFLIGHTED_IMAGES:
        probe = subprocess.run(
            ["docker", "image", "inspect", image],
            capture_output=True,
            text=True,
            timeout=20,
        )
        if probe.returncode != 0:
            raise SandboxUnavailable(
                f"The sandbox image '{image}' is not available locally. Pull it with "
                f"`docker pull {image}` or configure QUIZ_SANDBOX_PROVIDER=http."
            )
        _PREFLIGHTED_IMAGES.add(image)

    results = []
    with tempfile.TemporaryDirectory(prefix="mockmate-sandbox-") as directory:
        workspace = Path(directory)
        (workspace / _SOURCE_FILE[language]).write_text(code, encoding="utf-8")

        if language == "python":
            command = ["python", "/work/main.py"]
        elif language == "javascript":
            command = ["node", "/work/main.js"]
        elif language == "java":
            command = ["sh", "-c", "javac -d /tmp /work/Main.java && java -cp /tmp Main"]
        elif language == "c":
            command = ["sh", "-c", "gcc -O2 -std=c11 -o /tmp/a.out /work/main.c && /tmp/a.out"]
        else:  # cpp
            command = ["sh", "-c", "g++ -O2 -std=c++17 -o /tmp/a.out /work/main.cpp && /tmp/a.out"]

        docker_command = [
            "docker", "run", "--rm", "-i",
            "--network", "none",
            "--memory", f"{settings.quiz_sandbox_memory_mb}m",
            "--memory-swap", f"{settings.quiz_sandbox_memory_mb}m",
            "--cpus", str(settings.quiz_sandbox_cpus),
            "--pids-limit", "64",
            "--read-only",
            "--tmpfs", "/tmp:rw,noexec,nosuid,size=64m",
            "-v", f"{workspace}:/work:ro",
            "-w", "/work",
            image,
            *command,
        ]

        for index, case in enumerate(test_cases):
            started = time.monotonic()
            try:
                completed = subprocess.run(
                    docker_command,
                    input=str(case.get("input") or "").encode("utf-8"),
                    capture_output=True,
                    timeout=timeout_seconds,
                )
            except subprocess.TimeoutExpired:
                results.append({
                    "index": index,
                    "passed": False,
                    "output": "",
                    "error": f"Timed out after {timeout_seconds}s.",
                    "durationMs": int((time.monotonic() - started) * 1000),
                })
                continue
            output = _normalise_output(completed.stdout.decode("utf-8", errors="replace"))
            expected = _normalise_output(case.get("expectedOutput"))
            error = completed.stderr.decode("utf-8", errors="replace")[-1200:]
            results.append({
                "index": index,
                "passed": completed.returncode == 0 and output == expected,
                "output": output[:4000],
                "error": error,
                "durationMs": int((time.monotonic() - started) * 1000),
            })
    return results


def _run_http(language: str, code: str, test_cases: list[dict], timeout_seconds: int) -> list[dict]:
    if not settings.quiz_sandbox_url:
        raise SandboxUnavailable("QUIZ_SANDBOX_URL is not set.")
    payload = {
        "language": language,
        "code": code,
        "tests": [
            {"input": str(case.get("input") or ""), "expectedOutput": str(case.get("expectedOutput") or "")}
            for case in test_cases
        ],
        "limits": {"timeoutMs": timeout_seconds * 1000, "memoryMb": settings.quiz_sandbox_memory_mb},
    }
    request = urllib.request.Request(
        settings.quiz_sandbox_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout_seconds * max(1, len(test_cases)) + 10) as response:
            data = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as error:
        raise SandboxUnavailable(f"The sandbox service could not be reached: {error}") from error

    results = data.get("results") if isinstance(data, dict) else None
    if not isinstance(results, list) or len(results) != len(test_cases):
        raise SandboxUnavailable("The sandbox service returned an unexpected response.")
    cleaned = []
    for index, result in enumerate(results):
        if not isinstance(result, dict):
            raise SandboxUnavailable("The sandbox service returned an unexpected test result.")
        cleaned.append({
            "index": index,
            "passed": bool(result.get("passed")),
            "output": str(result.get("output") or "")[:4000],
            "error": str(result.get("error") or "")[-1200:],
            "durationMs": int(result.get("durationMs") or 0),
        })
    return cleaned


def run_tests(language: str, code: str, test_cases: list[dict], timeout_seconds: int | None = None) -> list[dict]:
    """Runs every test case outside the API process. Raises SandboxUnavailable."""
    language = str(language or "").lower()
    if language not in SUPPORTED_LANGUAGES:
        raise SandboxUnavailable(f"Unsupported sandbox language: {language}.")
    if not str(code or "").strip():
        raise SandboxUnavailable("No code was submitted.")
    if len(code) > settings.quiz_max_code_chars:
        raise SandboxUnavailable("The submitted program is too large.")
    if not test_cases:
        raise SandboxUnavailable("This coding question has no test cases.")

    provider = (settings.quiz_sandbox_provider or "none").strip().lower()
    timeout = int(timeout_seconds or settings.quiz_sandbox_timeout_seconds)
    if provider == "docker":
        return _run_docker(language, code, test_cases, timeout)
    if provider == "http":
        return _run_http(language, code, test_cases, timeout)
    raise SandboxUnavailable(
        "Coding evaluation is not available because no isolated sandbox is configured. "
        "Set QUIZ_SANDBOX_PROVIDER=docker or http on the server. No mark was fabricated."
    )
