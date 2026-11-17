#!/usr/bin/env bash
# MockMate API — one-time setup on macOS / Linux (Python 3.11 or 3.12)
set -e
cd "$(dirname "$0")"
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
[ -f .env ] || cp .env.example .env
echo "Setup complete. Add your GEMINI_API_KEY to .env (optional), then run: ./run.sh"
