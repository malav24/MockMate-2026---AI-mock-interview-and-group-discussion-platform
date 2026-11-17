# MockMate — AI Mock Interview & Group Discussion Platform

B.Tech CSE Major Project · Navrachana University, Vadodara · 2026–27
Team: Pathan Mohammed Sarhankhan · Malav Patel · Mohammad Arshil Mansuri · Harsh Chauhan
Guide: Dr. Shardav Bhatt

MockMate lets students practise realistic mock interviews, AI group discussions and aptitude
quizzes, then get an instant 100-point scorecard on **Content** (what they said), **Delivery**
(how they said it) and **Presence** (how they came across).

> Code walkthrough and tech stack: **[CODE_README.md](CODE_README.md)** · Group Discussion design: **[docs/GROUP_DISCUSSION.md](docs/GROUP_DISCUSSION.md)**

---

## Project structure

```
Mockmate_2026/
├── mockmate-frontend/      React web app (Vite, Three.js, WebRTC)
├── mockmate-backend/       FastAPI server + AI/ML (Whisper, YOLO + OpenCV, Gemini) + database
├── docker-compose.yml      runs MySQL + backend + frontend together
└── README.md               this guide
```

| Part      | Technology                                              | Responsibility                                     |
| --------- | ------------------------------------------------------- | -------------------------------------------------- |
| Web app   | React, Vite, React Router, Three.js, WebRTC             | Every screen; camera, microphone, answer recording |
| API       | Python FastAPI, SQLAlchemy, JWT                         | Accounts, sessions, scoring, reports               |
| Speech    | Whisper (faster-whisper), Google Speech-to-Text fallback | Transcripts, pace, filler words, clarity          |
| Vision    | YOLO + OpenCV                                           | Face ID liveness, eye contact, extra people, phones |
| Language  | Gemini                                                  | Resume parsing, questions, answer scoring, GD participants |
| Database  | MySQL (SQLite for local development)                    | Users, resumes, sessions, answers, results         |
| Ops       | Docker, k6 + Grafana                                    | Deployment, load testing                           |

---

## Run it on your computer (Windows)

You need, once:
- **Python 3.11 or 3.12** — https://www.python.org/downloads/ (tick *“Add python.exe to PATH”*)
- **Node.js 18+** — https://nodejs.org

### 1. Backend (first terminal)

```powershell
cd Mockmate_2026\mockmate-backend
.\setup.bat        # first time only: creates .venv and installs everything (takes a few minutes)
.\run.bat          # starts the API → http://localhost:8000  (docs: http://localhost:8000/docs)
```

Optional but recommended: open `mockmate-backend\.env` and paste a free Gemini key
(https://aistudio.google.com/apikey) after `GEMINI_API_KEY=`, then restart `.\run.bat`.
Without a key MockMate still works fully, using its built-in question bank and scoring rules.

On the **first start** the backend downloads the Whisper speech model (~140 MB) and the YOLO
weights (~6 MB) once. Check http://localhost:8000/api/health — when `whisper` and `yolo` say
`ready`, everything is loaded.

### 2. Frontend (second terminal)

```powershell
cd Mockmate_2026\mockmate-frontend
npm install        # first time only
npm run dev        # → http://localhost:5173
```

### 3. Use it

Open **http://localhost:5173**, then either create an account (the Face ID step uses your webcam)
or log in with the sample student:

| Email                    | Password    |
| ------------------------ | ----------- |
| `candidate@mockmate.app` | `Demo@1234` |

Allow the **camera and microphone** when the browser asks — answers are transcribed by Whisper and
your presence is measured by YOLO + OpenCV.

> macOS / Linux: use `./setup.sh` and `./run.sh` instead of the `.bat` files.

---

## Run everything with Docker (MySQL included)

```bash
cd Mockmate_2026
docker compose up --build
```

Web app: http://localhost:8080 · API docs: http://localhost:8000/docs.
To use Gemini, create `mockmate-backend/.env` with `GEMINI_API_KEY=...` before starting.

## Use MySQL without Docker

Create a database, then set this line in `mockmate-backend/.env` (tables are created automatically):

```
DATABASE_URL=mysql+pymysql://USER:PASSWORD@localhost:3306/mockmate
```

---

## How the AI works

| Step                 | Where                          | What happens                                                                 |
| -------------------- | ------------------------------ | ---------------------------------------------------------------------------- |
| Face ID (sign-up)    | `ai/vision.py`                 | 3 frames during the prompts → OpenCV finds one face, YOLO checks nobody else is in view, movement between frames proves liveness |
| Resume               | `ai/resume_parser.py`          | Text from PDF/DOCX → Gemini returns skills, projects, experience, focus areas |
| Questions            | `ai/question_engine.py`        | Gemini writes questions from the resume + assigned domain + difficulty       |
| Each spoken answer   | `ai/speech.py`                 | Browser records audio (MediaRecorder) → Whisper transcript → pace (wpm), filler words, clarity |
| During the interview | `ai/vision.py`                 | A camera frame every 3 s → face present, looking at the camera, extra people, phone |
| Group discussion     | `agents/` + `services/group_discussion/` | MOD's orchestrator picks the next speaker; AVA, LEO and MAX each reason with Gemini; Gemini TTS voices; lip-sync timed with Whisper; your turns go through Whisper — see [docs/GROUP_DISCUSSION.md](docs/GROUP_DISCUSSION.md) |
| Scorecard            | `ai/scoring.py`                | Content by Gemini (or transparent rules), Delivery from speech, Presence from vision → 100 points |
| Report               | `services/reports.py`          | Downloadable PDF scorecard                                                   |

Every AI step has a fallback, so the platform never stops working: no Gemini key → question bank
and rule-based scoring; Whisper unavailable → Google Speech-to-Text; YOLO unavailable → OpenCV only.

**Privacy (DPDP Act, 2023):** camera frames are analysed in memory and discarded — no face images
or video are stored. Answer audio is used only for transcription.

---

## Tests

```powershell
cd mockmate-backend
.venv\Scripts\activate
pip install -r requirements-dev.txt
pytest
```

30 automated tests cover every endpoint (accounts, Face ID, resume, interview, group discussion,
quiz, history, PDF report) and the AI layer. They pass on both SQLite and MySQL.

## Troubleshooting

| Problem                                   | Fix                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------- |
| “Can’t reach the MockMate server”         | Start the backend (`.\run.bat`) and keep its window open                       |
| `pip install` fails on a package          | Use Python 3.11 or 3.12 (`py -3.12 -m venv .venv`)                           |
| Answers show “We couldn’t transcribe it”  | Allow the microphone; wait until `/api/health` shows `whisper: ready`        |
| Face ID says no movement / no face        | Face the camera in good light, blink and turn slightly during the prompts    |
| Want the app without any backend          | In `mockmate-frontend/.env` set `VITE_USE_MOCK_API=true` (offline sample data) |

---

## Publishing on GitHub

The repository root is this folder. `.gitignore` already excludes secrets (`.env`), the local
database, AI model weights, `node_modules`, `.venv` and build output. Only `.env.example` files are
committed — each developer copies them to `.env` and adds their own keys.
