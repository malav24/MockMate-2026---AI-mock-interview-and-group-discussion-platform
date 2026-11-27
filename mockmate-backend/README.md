# MockMate API (FastAPI)

The server behind the MockMate web app: accounts, practice sessions, AI analysis, scoring and
reports. See the project root `README.md` for how to run everything.

```
mockmate-backend/
├── app/
│   ├── main.py              FastAPI app, CORS, start-up (tables, sample data, model preload), /api/health
│   ├── config.py            settings from environment variables / .env
│   ├── database.py          SQLAlchemy engine and sessions (MySQL or SQLite)
│   ├── models.py            tables: users, resumes, interview_sessions, answers, group_discussions,
│   │                        group_discussion_turns, quiz_attempts, results
│   ├── security.py          bcrypt passwords, JWT tokens
│   ├── dependencies.py      current-user dependency
│   ├── catalog.py           domains, rubric, question bank, quiz (app/data/*.json)
│   ├── seed.py              sample student account with practice history
│   ├── routers/             auth · users · resumes · interviews · group_discussions · quizzes · sessions
│   ├── ai/
│   │   ├── gemini.py            Gemini client (JSON answers, safe fallback)
│   │   ├── speech.py            Whisper speech-to-text + Google STT fallback, delivery metrics
│   │   ├── vision.py            YOLO + OpenCV: liveness, presence, extra people, phones
│   │   ├── resume_parser.py     PDF/DOCX text → structured profile
│   │   ├── question_engine.py   interview questions from resume + domain
│   │   └── scoring.py           the 100-point scorecard
│   ├── agents/              group-discussion agents (see docs/GROUP_DISCUSSION.md)
│   │   ├── base_agent.py        shared prompt building, Gemini call, validation
│   │   ├── ava_agent.py         AvaAgent — Discussion Facilitator
│   │   ├── leo_agent.py         LeoAgent — Analytical Thinker
│   │   ├── max_agent.py         MaxAgent — Critical Challenger
│   │   ├── mod_moderator.py     ModModerator — Moderator (not seated)
│   │   └── agent_orchestrator.py  MOD's coordination of the three agents
│   ├── services/
│   │   ├── reports.py           PDF scorecard (ReportLab)
│   │   └── group_discussion/    discussion_service · turn_manager · topic_manager · conversation_memory
│   │                            speech_service (TTS) · transcription_service (Whisper) · lip_sync_service
│   │                            evaluation_service
│   └── data/                question bank, quiz, rubric, domains, sample data
├── tests/                   pytest: API end-to-end + AI unit tests
├── requirements.txt         requirements-dev.txt
├── .env.example             all settings, documented
├── setup.bat / run.bat      Windows      setup.sh / run.sh   macOS & Linux
└── Dockerfile
```

## Endpoints (all under `/api`)

Interactive documentation: **http://localhost:8000/docs**

| Method | Path                               | Purpose                                              |
| ------ | ---------------------------------- | ---------------------------------------------------- |
| POST   | `/auth/register`                   | Create an account (domain allocated from programme)  |
| POST   | `/auth/login`                      | Log in → `{ user, token }`                           |
| POST   | `/auth/face/register`              | Face ID liveness check (frames, YOLO + OpenCV)       |
| POST   | `/auth/logout`                     | Log out                                              |
| GET/PUT| `/users/me`                        | Profile and preferences                              |
| POST   | `/resumes`                         | Upload PDF/DOCX → analysis                           |
| GET/DELETE | `/resumes/me`                  | Saved resume (null if none)                          |
| POST   | `/interviews`                      | New interview → questions                            |
| POST   | `/interviews/{id}/answers`         | One recorded answer → Whisper transcript + metrics   |
| POST   | `/interviews/{id}/frames`          | One camera frame → presence signals                  |
| POST   | `/interviews/{id}/complete`        | Scorecard                                            |
| GET    | `/group-discussions/topics`        | Topic catalogue + which AI engines are active        |
| POST   | `/group-discussions`               | Start a discussion (topic, difficulty, duration)     |
| POST   | `/group-discussions/{id}/next`     | Next agent turn: text, voice, lip-sync (prefetchable)|
| POST   | `/group-discussions/{id}/turns/{t}/started` | The app started playing a turn              |
| GET    | `/group-discussions/{id}/turns/{t}/audio`   | The turn's generated voice (WAV)            |
| POST   | `/group-discussions/{id}/user-turns` | One spoken contribution → Whisper transcript       |
| POST   | `/group-discussions/{id}/complete` | End, save, summary + scorecard                       |
| GET    | `/quizzes/aptitude`                | 10 questions (answers stay on the server)            |
| POST   | `/quizzes/{id}/submit`             | Scorecard                                            |
| GET    | `/sessions`                        | Practice history                                     |
| GET    | `/sessions/{id}/report`            | One scorecard                                        |
| GET    | `/sessions/{id}/report.pdf`        | PDF report                                           |
| GET    | `/health`                          | Status of Gemini, Whisper, YOLO and OpenCV           |

All endpoints except register, login and health need `Authorization: Bearer <token>`.

## Settings (`.env`)

The backend reads `mockmate-backend/.env` (or environment variables), not
`.env.example`. Run `setup.bat` to create `.env` from the template, then put your
key after `GEMINI_API_KEY=` in `.env` and restart the backend. Keep real keys out
of `.env.example`.

For quizzes, Gemini is the primary provider. A bounded retry handles temporary
429/503/timeout failures; if Gemini remains unavailable, OpenRouter is tried
with its free model router. If both fail, only the curated aptitude bank is
used — and only where it supports the requested configuration. Every quiz
response reports `generation.status` as `AI_GENERATED`, `FALLBACK_GENERATED`
or `AI_UNAVAILABLE`. API keys are never returned to the frontend or logged.

| Variable          | Default                  | Meaning                                         |
| ----------------- | ------------------------ | ----------------------------------------------- |
| `DATABASE_URL`    | SQLite file `mockmate.db`| `mysql+pymysql://user:pass@host:3306/mockmate` for MySQL |
| `SECRET_KEY`      | development value        | Signs login tokens — change it in production    |
| `GEMINI_API_KEY`  | empty                    | Enables Gemini; empty → OpenRouter/fallbacks    |
| `GEMINI_TIMEOUT_SECONDS` | `20`               | Gemini SDK timeout (minimum 10 s, API enforced) |
| `OPENROUTER_API_KEY` | empty                 | Enables the secondary quiz AI provider          |
| `OPENROUTER_MODEL`| `openrouter/free`        | Model router used for chat completions          |
| `OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | API base URL                           |
| `OPENROUTER_ENABLED` | `true`                | Set `false` to disable OpenRouter explicitly    |
| `OPENROUTER_TIMEOUT_SECONDS` | `20`           | Explicit per-request timeout                    |
| `OPENROUTER_MAX_RETRIES` | `1`               | Extra attempts on retryable OpenRouter errors   |
| `OPENROUTER_ALLOW_RESUME_CONTEXT` | `false` | Opt-in to sending filtered resume facts to OpenRouter |
| `QUIZ_PROVIDER_MAX_RETRIES` | `2`         | Bounded Gemini backoff retries                  |
| `QUIZ_PROVIDER_RETRY_BASE_SECONDS` | `0.5` | Exponential backoff base                   |
| `QUIZ_PROVIDER_RETRY_MAX_SECONDS` | `4`  | Exponential backoff ceiling                     |
| `WHISPER_MODEL`   | `base`                   | `tiny`, `base`, `small` or `medium`             |
| `WHISPER_DEVICE`  | `cpu`                    | `cuda` with an NVIDIA GPU                       |
| `CORS_ORIGINS`    | local dev addresses      | Web-app addresses allowed to call the API       |
