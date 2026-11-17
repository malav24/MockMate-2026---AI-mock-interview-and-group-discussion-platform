@echo off
REM Starts the MockMate API on http://localhost:8000 (docs: http://localhost:8000/docs)
cd /d "%~dp0"
call .venv\Scripts\activate.bat
uvicorn app.main:app --reload --port 8000
