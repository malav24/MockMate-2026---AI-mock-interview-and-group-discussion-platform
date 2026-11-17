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

| Variable          | Default                  | Meaning                                         |
| ----------------- | ------------------------ | ----------------------------------------------- |
| `DATABASE_URL`    | SQLite file `mockmate.db`| `mysql+pymysql://user:pass@host:3306/mockmate` for MySQL |
| `SECRET_KEY`      | development value        | Signs login tokens — change it in production    |
| `GEMINI_API_KEY`  | empty                    | Enables Gemini; empty → built-in fallbacks      |
| `WHISPER_MODEL`   | `base`                   | `tiny`, `base`, `small` or `medium`             |
| `WHISPER_DEVICE`  | `cpu`                    | `cuda` with an NVIDIA GPU                       |
| `CORS_ORIGINS`    | local dev addresses      | Web-app addresses allowed to call the API       |
