# MockMate — Code Reference

A guide to the source code: what each part does, where to find it, and the technology behind it.
For installation and running, see [README.md](README.md). For the AI Group Discussion design in
detail, see [docs/GROUP_DISCUSSION.md](docs/GROUP_DISCUSSION.md).

```
Mockmate_2026/
├── mockmate-frontend/      React web app (what the candidate sees)
├── mockmate-backend/       FastAPI server (accounts, AI, scoring, storage)
├── docs/                   design documents
├── docker-compose.yml      MySQL + backend + frontend in one command
├── README.md               setup and run guide
└── CODE_README.md          this file
```

---

## 1. Tech stack

| Layer | Technology | Used for |
| --- | --- | --- |
| Frontend | **React 19**, **Vite 6**, React Router 7 | Single-page web app, routing, fast builds |
| UI | CSS Modules + design tokens (`styles/tokens.css`), Framer Motion, Lucide icons | Styling, transitions, icons |
| 3D | **Three.js**, React Three Fiber 9, Drei 10, React Spring | Landing interview scene, dashboard laptop entrance, mesh-gradient background, GD conference table |
| Charts | Recharts | Performance trends and score breakdowns |
| Browser media | WebRTC `getUserMedia`, MediaRecorder, Web Audio API, Web Speech API | Camera/mic, answer recording, audio analysis, live captions, read-aloud |
| Backend | **FastAPI** (Python 3.11+), Uvicorn, Pydantic Settings | REST API, validation, configuration |
| Database | **MySQL 8** (production) / SQLite (local default), SQLAlchemy 2, PyMySQL | Users, sessions, answers, discussions, results |
| Security | bcrypt password hashing, JWT (PyJWT, HS256) | Login and API authorisation |
| Speech-to-text | **Whisper** (faster-whisper, runs locally), Google Speech-to-Text fallback, PyAV | Transcribing answers and GD contributions; pace, fillers, clarity |
| Computer vision | **YOLOv8** (Ultralytics) + **OpenCV** | Face ID liveness, presence, extra person / phone detection |
| Generative AI | **Google Gemini** (google-genai) — text and TTS models | Resume parsing, interview questions, answer evaluation, GD agents and voices |
| Documents | pypdf, python-docx, ReportLab | Resume text extraction, PDF scorecards |
| Testing | pytest + FastAPI TestClient; Playwright (end-to-end, during development) | Automated API and AI-layer tests |
| Load testing / monitoring (planned) | k6 + Grafana | Performance testing of the API |
| Deployment | Docker, Docker Compose, Nginx | Containers for MySQL, API and web app |

All AI API keys live only on the server (`mockmate-backend/.env`) — never in the React app.

---

## 2. How a request flows

```
Browser (React)
  │  services/apiClient.js  — every call goes through here; adds the JWT
  ▼
FastAPI  app/main.py → routers/*.py
  │  dependencies.get_current_user  — verifies the token on every protected call
  ├──▶ ai/*            Gemini · Whisper · YOLO + OpenCV · scoring
  ├──▶ agents/ + services/group_discussion/   AI Group Discussion
  └──▶ models.py       SQLAlchemy → MySQL / SQLite
```

---

## 3. Frontend — `mockmate-frontend/src`

| Path | What it contains |
| --- | --- |
| `main.jsx`, `app/App.jsx`, `app/router.jsx` | App start-up, providers, the route map |
| `context/AuthContext.jsx` | Signed-in candidate; restores a session only after the server confirms the token |
| `components/routing/` | `ProtectedRoute` (login required), `GuestRoute` (login/sign-up pages) |
| `components/layout/` | `PublicLayout`, `StudentLayout` (navbar + toggle sidebar), `SessionLayout` (focused sessions), `Logo` lives in `components/common/` |
| `components/common/` | Reusable UI: Button, Modal, ConfirmDialog, FormField, Loader, SegmentedControl, … |
| `components/three/` | Landing `InterviewScene`, `MeshGradientBackground`, navbar emblem, `laptop/` dashboard entrance |
| `pages/` | One folder per page: landing, how-it-works, auth, dashboard, resume, practice, interview, quiz, results, history, profile, errors |
| `features/` | Building blocks per area (landing, auth, dashboard, resume, practice, interview, quiz, analytics, profile, session) |
| `features/group-discussion/` | The complete AI Group Discussion module (see below) |
| `hooks/` | `useMediaStream` (camera/mic), `useAnswerRecorder`, `useLiveCaptions`, `useSpeakText`, `useFrameSampler`, `useInterviewSession`, `useTabIntegrity`, `useTimer`, `useEnvironment` |
| `services/` | The only code that talks to the backend: `apiClient`, `authService`, `resumeService`, `interviewService`, `quizService`, `analyticsService` |
| `data/` | Domains, practice modes, scoring rubric, sample data for offline mode |
| `utils/` | Formatters, validators, score calculation, storage helpers, `captureFrame` |
| `styles/` | `tokens.css` (colours, spacing, type), global, components, animations |
| `public/brand/` | MockMate logo and icons |

### Group Discussion module — `features/group-discussion/`

| Folder | Files | Role |
| --- | --- | --- |
| `pages/` | `GroupDiscussionPage` | Setup → immersive full screen ⇄ normal layout → summary |
| `components/` | `DiscussionSetup`, `DiscussionStage`, `TalkingParticipant`, `ParticipantStatus`, `ModeratorPanel`, `DiscussionTranscript`, `DiscussionControls`, `DiscussionTimer`, `StartDiscussionOverlay`, `DiscussionSummary` | UI pieces |
| `three/` | `DiscussionScene`, `ConferenceTable`, `TableMaterials`, `SceneLighting`, `CameraController` | The 3D room and wooden table |
| `talking-head/` | `photoFaceMaterial` (WebGL shader), `visemes` | Animating the participant photographs: lips, jaw, blinks, head |
| `hooks/` | `useDiscussionSession`, `useAgentSpeech`, `useLipSync`, `useParticipantAnimation`, `useWhisperTranscription` | Conversation loop, voices, lip-sync, body language, microphone |
| `services/` | `discussionApi`, `audioManager`, `talkingHeadService` | API calls, single audio channel, shared speech clock |
| `data/` | `agentProfiles` | AVA, LEO, MAX, MOD identity and facial rig |

---

## 4. Backend — `mockmate-backend/app`

| Path | What it contains |
| --- | --- |
| `main.py` | FastAPI app, CORS, start-up (tables, sample data, AI model preload), `/api/health` |
| `config.py` | All settings from environment variables / `.env` |
| `database.py`, `models.py` | SQLAlchemy engine and tables: users, resumes, interview_sessions, answers, group_discussions, group_discussion_turns, quiz_attempts, results |
| `security.py`, `dependencies.py` | bcrypt, JWT creation/verification, current-user dependency |
| `seed.py` | Sample candidate account with practice history |
| `catalog.py`, `data/*.json` | Domains, rubric, question bank, quiz bank, GD topics |
| `routers/` | `auth` (sign-up, login, Face ID liveness), `users`, `resumes`, `interviews`, `group_discussions`, `quizzes`, `sessions` (history, reports, PDF) |
| `ai/gemini.py` | Shared Gemini client — JSON answers with safe fallback |
| `ai/speech.py` | Whisper transcription, Google STT fallback, pace / filler / clarity metrics |
| `ai/vision.py` | YOLO + OpenCV: liveness, face presence, eye contact, extra people, phones |
| `ai/resume_parser.py` | PDF/DOCX → structured profile |
| `ai/question_engine.py` | Field-specific interview questions (Gemini, with question-bank fallback) |
| `ai/scoring.py` | The 100-point scorecard: Content, Delivery, Presence |
| `agents/` | GD agents: `AvaAgent`, `LeoAgent`, `MaxAgent`, `ModModerator`, `AgentOrchestrator`, `BaseAgent` |
| `services/group_discussion/` | `discussion_service`, `turn_manager`, `topic_manager`, `conversation_memory`, `speech_service` (TTS), `transcription_service`, `lip_sync_service`, `evaluation_service` |
| `services/reports.py` | PDF scorecards (ReportLab) |
| `tests/` | pytest: API end-to-end, AI layer, group discussion |

API documentation is generated automatically at **http://localhost:8000/docs** when the backend runs.

---

## 5. Security and data integrity

- **Login required:** every page except landing, how-it-works, login and sign-up is behind
  `ProtectedRoute`. A session is restored only after the server confirms the token (`GET /users/me`);
  user details are never read back from browser storage.
- **Short sessions:** the token is kept in `sessionStorage` (ends when the tab/browser closes) and
  expires on the server after `ACCESS_TOKEN_MINUTES` (default 8 hours).
- **No tampering with user data:** `PUT /users/me` accepts only name, phone, semester, graduation year,
  enrolment number and preferences. Email, assigned domain and Face ID status cannot be changed by
  the browser.
- **Face data:** Face ID is set only by the server's liveness check (`POST /auth/face/register`).
  Camera frames are analysed in memory and discarded — no face images, video or face templates are
  stored (DPDP Act, 2023).
- **Secrets:** API keys and `SECRET_KEY` live in `mockmate-backend/.env`, which is excluded from Git.
  The server warns at start-up if `SECRET_KEY` is still the default.
- **Passwords:** stored only as bcrypt hashes.

---

## 6. Running the tests

```powershell
cd mockmate-backend
.venv\Scripts\activate
pip install -r requirements-dev.txt
pytest
```
