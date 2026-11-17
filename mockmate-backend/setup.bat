@echo off
REM MockMate API — one-time setup on Windows (Python 3.11 or 3.12)
cd /d "%~dp0"
python -m venv .venv || goto :error
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt || goto :error
if not exist .env copy .env.example .env
echo.
echo Setup complete. Add your GEMINI_API_KEY to .env (optional), then run: .\run.bat
goto :eof
:error
echo Setup failed. Make sure Python 3.11 or 3.12 is installed and on PATH.
exit /b 1
