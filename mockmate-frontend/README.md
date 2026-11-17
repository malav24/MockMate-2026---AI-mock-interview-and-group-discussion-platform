# MockMate

**AI-powered mock interview and group discussion platform**

MockMate gives every student realistic, on-demand practice for placement interviews and group
discussions, with an instant 100-point scorecard on what they said (Content), how they said it
(Delivery) and how they came across (Presence).

B.Tech CSE Major Project · Navrachana University, Vadodara · 2026–27

---

## 1. Tech stack

MockMate is a responsive web app that runs in any laptop or mobile browser — no install.

| Layer         | Technology                                   | Used for                                                        |
| ------------- | -------------------------------------------- | --------------------------------------------------------------- |
| Web app       | React, Vite, JavaScript                      | The whole student experience (this repository)                  |
|               | React Router                                 | Page routing, lazy-loaded pages                                 |
|               | WebRTC (`getUserMedia`, `MediaRecorder`)     | Camera preview, microphone, recording each spoken answer        |
|               | Three.js (React Three Fiber, Drei)           | 3D landing scene, dashboard entrance, interactive background    |
|               | Framer Motion, React Spring                  | Page transitions, spring-based animation                        |
|               | Recharts, Lucide                             | Performance charts, icons                                       |
|               | CSS Modules + design tokens                  | Styling                                                         |
| Backend       | Python FastAPI                               | REST + WebSocket API, async grading                             |
| AI / ML       | Whisper (Google Speech-to-Text as fallback)  | Transcribing answers; pace, clarity and filler-word analysis    |
|               | YOLO + OpenCV                                | Face liveness, gaze and posture                                 |
|               | Gemini                                       | Resume parsing, question generation, answer scoring, AI GD participants |
| Data & ops    | MySQL                                        | Users, resumes, sessions, scores                                |
|               | Docker, cloud hosting                        | Deployment                                                      |
|               | k6 + Grafana                                 | Load testing and monitoring                                     |

**How a session flows**

```
Student (browser)                 FastAPI backend                    AI services
──────────────────                ───────────────                    ───────────
Camera + mic (WebRTC) ──frames──▶ Auth & face liveness ───────────▶ YOLO + OpenCV
Resume (PDF / DOCX)  ──upload──▶  Resume parser ──────────────────▶ Gemini
Interview answers    ──audio───▶  Session service ────────────────▶ Whisper / Google STT
                                  Question engine ────────────────▶ Gemini
Group discussion     ──HTTPS────▶ MOD orchestrator + agents ───────▶ Gemini (reasoning + TTS), Whisper
                                  Scoring engine (100 points) ────▶ MySQL
Scorecard + PDF      ◀──report──  Reports & analytics
```

All AI API keys live on the FastAPI server only — never in the web app.

---

## 2. Run the web app

**Requirements:** Node.js 18 or newer and npm.

```bash
npm install        # install dependencies (first time only)
npm run dev        # start the development server → http://localhost:5173
npm run build      # production build into /dist
npm run preview    # serve the production build locally
```

The web app talks to the MockMate API (`../mockmate-backend`) — start the backend first (see the
project root `README.md`). The address is set in `.env` (`VITE_API_BASE_URL`, default
`http://localhost:8000/api`).

**Offline mode:** set `VITE_USE_MOCK_API=true` in `.env` to run the web app on its own with local
sample data (no backend) — useful for a quick UI demo.

**Sample student account**

| Email                    | Password    |
| ------------------------ | ----------- |
| `candidate@mockmate.app` | `Demo@1234` |

The sample candidate is a final-year Civil Engineering student with a practice history. You can
also create a new account on the Sign-up page.

---

## 3. Product walkthrough

1. **Home** — the 3D interview workspace, how MockMate works, practice modes and a sample scorecard.
2. **Sign up** — account details, then a Face ID liveness check (verified, never stored).
3. **Dashboard** — a 3D laptop opens into your dashboard: your next action, practice modes, recent
   sessions, performance trend, assigned domain, resume and Face ID status.
4. **Resume** — upload a PDF or DOCX; MockMate extracts your profile, skills and projects.
5. **Practise** — choose an AI mock interview, an AI group discussion or the quiz & aptitude round.
6. **Live interview** — answer out loud on camera; each answer is recorded and transcribed, with a
   live transcript, speaking pace and filler words. Switching tabs raises an integrity alert.
7. **Group discussion** — sit at a 3D conference table with AVA, LEO and MAX (photographic
   talking participants) while MOD moderates; turn your mic on to speak, and finish with a summary.
8. **Quiz** — ten timed aptitude questions with a section-wise result.
9. **Scorecard** — 100 points across Content, Delivery and Presence, feedback, and a PDF report.
10. **History & Profile** — every past session, your details, preferences and Face ID.

---

## 4. Student workspace

Every logged-in page (Dashboard, Resume, Practise, Interview setup, History, Profile, Scorecard)
shares one layout, `StudentLayout`:

- **Navbar** — floating glass bar with the sidebar toggle, logo, quick links and Log out.
- **Sidebar** — full navigation (Workspace, Preparation, Account) and the student's profile.
  It is **closed by default** and opens with the toggle button. On wide screens it sits beside the
  content; on smaller screens it slides over the page and closes after you pick a page. Escape closes it.
- **Interactive mesh gradient** — soft, flowing ice-blue, sky, cyan and turquoise layers behind the
  content, with a gentle light that follows the mouse (`MeshGradientBackground.jsx`).
- **Dashboard entrance** — once per sign-in, the dashboard opens from a 3D laptop.

Live interview and quiz sessions use `SessionLayout`, a focused full-screen view with no
navigation. The group discussion has its own immersive full-screen and normal (transcript) layouts —
see `src/features/group-discussion/` and `docs/GROUP_DISCUSSION.md`.

---

## 5. The 100-point scorecard

Defined once in `src/data/scoringRubric.js` and used by every scorecard, chart and the How It Works page.

| Component | Points | Criteria                                          | Measured by                  |
| --------- | ------ | ------------------------------------------------- | ---------------------------- |
| Content   | 50     | Relevance 20 · Depth & accuracy 20 · Structure 10 | Gemini answer evaluation     |
| Delivery  | 30     | Pace 10 · Filler words & fluency 10 · Clarity 10  | Whisper speech analysis      |
| Presence  | 20     | Gaze & eye contact 10 · Posture & composure 10    | YOLO + OpenCV computer vision |

Totals are always calculated from the criteria (`src/utils/scoring.js`). The quiz scores 10 points
per correct answer.

---

## 6. Project structure

```
mockmate-frontend/
├── public/logo.svg
├── src/
│   ├── main.jsx                 entry point
│   ├── app/                     App, router (every route in one place), providers
│   ├── context/                 AuthContext, ToastContext
│   ├── components/
│   │   ├── common/              Button, Modal, ConfirmDialog, Loader, ProgressBar, StatusBadge,
│   │   │                        FormField, SegmentedControl, PageHeader, PageTransition, EmptyState, Logo
│   │   ├── layout/              PublicLayout, Navbar, Footer (public site)
│   │   │                        StudentLayout, StudentNavbar, Sidebar, WorkspaceBackground,
│   │   │                        NavbarEmblem, navigationItems (student workspace)
│   │   │                        SessionLayout (live sessions)
│   │   ├── routing/             ProtectedRoute, GuestRoute
│   │   └── three/               InterviewScene (+ fallback) — landing hero
│   │                            MeshGradientBackground (+ fallback) — workspace background
│   │                            NavbarEmblemScene, StudioLighting, ThreeErrorBoundary
│   │                            laptop/ — LaptopScene, LaptopModel, LaptopInteraction,
│   │                                      LaptopAnimation, DashboardScreen, DashboardTransition
│   ├── pages/                   one folder per page
│   ├── features/                building blocks per area: landing, auth, dashboard,
│   │                            dashboard-entrance, resume, practice, session, interview,
│   │                            group-discussion, quiz, analytics, profile
│   │                            group-discussion/ is a self-contained module:
│   │                              pages/ components/ three/ (3D table, camera, lighting)
│   │                              talking-head/ (photo face shader, visemes) hooks/ services/ data/
│   ├── hooks/
│   │   ├── useMediaStream.js    camera + microphone (WebRTC)
│   │   ├── useAnswerRecorder.js records each spoken answer (MediaRecorder)
│   │   ├── useInterviewSession.js interview state, transcripts and live metrics
│   │   ├── useFrameSampler.js   camera frames for presence analysis (every 3 s)
│   │   ├── useTabIntegrity.js   tab-switch detection (Page Visibility API)
│   │   ├── useTimer.js          count-up / countdown timer
│   │   └── useEnvironment.js    WebGL support, reduced motion, media queries, page titles
│   ├── services/                the only place that talks to the backend
│   │   ├── apiClient.js         fetch wrapper, base URL, offline-mode switch
│   │   ├── authService.js       resumeService.js   interviewService.js
│   │   └── quizService.js     analyticsService.js
│   ├── data/                    domains, practice modes, scoring rubric, sample data for offline mode
│   ├── styles/                  tokens.css, global.css, components.css, animations.css
│   └── utils/                   formatters, validators, scoring, storage, captureFrame
├── .env.example
├── index.html
├── package.json
└── vite.config.js
```

A *page* wires hooks and services together; a *feature* component draws one part of a page; a
*common* component is reusable everywhere; *services* talk to the backend.

---

## 7. The backend connection

Every function in `src/services/*.js` calls its FastAPI endpoint (see `../mockmate-backend/README.md`
for the full list). The JWT from login is kept in localStorage and sent as `Authorization: Bearer …`.

| Web-app action                 | Endpoint                                   | AI on the server              |
| ------------------------------ | ------------------------------------------ | ----------------------------- |
| Sign up / log in               | `POST /auth/register` · `POST /auth/login` | —                             |
| Face ID                        | `POST /auth/face/register` (3 frames)      | YOLO + OpenCV liveness        |
| Resume upload                  | `POST /resumes`                            | Gemini profile extraction     |
| Start interview                | `POST /interviews`                         | Gemini questions              |
| Submit an answer               | `POST /interviews/{id}/answers` (audio)    | Whisper transcript + delivery |
| During the interview           | `POST /interviews/{id}/frames` (every 3 s) | YOLO + OpenCV presence        |
| Finish                         | `POST /interviews/{id}/complete`           | Scoring engine                |
| Group discussion               | `/group-discussions` · `/next` · `/user-turns` · `/complete` | Gemini agents + TTS, Whisper |
| Quiz                           | `GET /quizzes/aptitude` · `POST /quizzes/{id}/submit` | —                  |
| History, scorecard, PDF        | `GET /sessions` · `/sessions/{id}/report(.pdf)` | —                        |

Anything prefixed `VITE_` is visible in the browser, so **never put API keys in the web app**.

---

## 8. Privacy, accessibility and performance

- **Privacy (DPDP Act, 2023):** camera frames are analysed for liveness and presence in memory and
  discarded — no face images or video are stored. Answer audio is used only for transcription and scoring.
- Semantic HTML, labelled form fields, visible focus rings, keyboard-operable controls, skip link.
- Respects the system *reduce motion* setting and the in-app **Reduce animations** preference.
- Every page is lazy-loaded; Three.js loads only where a 3D scene is shown.
- Every 3D scene has a capped pixel ratio, a static fallback (no WebGL, phones, errors, lost GPU
  context), a still frame for reduced motion, and `pointer-events: none` so it never blocks clicks.
- The mesh gradient is a single shader drawn at half resolution; the interactive layers are click-through.
- Tested at desktop (1440px), tablet (820px) and mobile (390px) widths.

---

## 9. Team

Pathan Mohammed Sarhankhan · Malav Patel · Mohammad Arshil Mansuri · Harsh Chauhan
Project guide: Dr. Shardav Bhatt
