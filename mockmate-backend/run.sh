#!/usr/bin/env bash
# Starts the MockMate API on http://localhost:8000 (docs: http://localhost:8000/docs)
cd "$(dirname "$0")"
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
