# Report Sources — Technical Claim Mapping

This document maps every technical claim in the MockMate project report to the actual
source files in the repository. It is intended as a verification reference for the
project guide and external reviewers.

## Repository Root

```
D:\Mockmate\MockMate-2026---AI-mock-interview-and-group-discussion-platform\
  mockmate-backend/   FastAPI backend (Python 3.11)
  mockmate-frontend/  React 19 + Vite 6 frontend
  README.md           Project overview and run instructions
  docker-compose.yml  MySQL + backend service definitions
```

---

## Backend — Core

| Claim in report | Source file | Lines / detail |
|---|---|---|
| FastAPI app, CORS, start-up lifespan, `/api/health` | `mockmate-backend/app/main.py` | Whole file; lifespan lines 25-48; health lines 72-90 |
| Settings from `.env` / environment (Gemini, Whisper, quiz limits, sandbox) | `mockmate-backend/app/config.py` | Whole file; quiz settings lines 54-77 |
| SQLAlchemy engine and session | `mockmate-backend/app/database.py` | Referenced by models and routers |
| ORM models (users, resumes, interviews, answers, quiz_attempts, results, GD) | `mockmate-backend/app/models.py` | User 28-66, Resume 69-88, InterviewSession 91-105, Answer 108-135, QuizAttempt 210-243, Result 246-297 |
| Password hashing (bcrypt) and JWT (HS256) | `mockmate-backend/app/security.py` | Whole file; create_access_token line 24 |
| Current-user dependency | `mockmate-backend/app/dependencies.py` | Referenced by routers |
| Additive schema migration (`ensure_schema`) | `mockmate-backend/app/migrations.py` | Whole file; columns lines 19-38 |
| Alembic migration revision | `mockmate-backend/alembic/versions/20261126_0001_extend_quiz_attempts.py` | Additive `quiz_attempts` columns |
| Alembic config | `mockmate-backend/alembic.ini`, `mockmate-backend/alembic/env.py` | Scaffolding for production migrations |
| Demo data seeding | `mockmate-backend/app/seed.py` | Referenced in main.py lifespan |
| Static content loader (domains, rubric, question bank, quiz catalogue) | `mockmate-backend/app/catalog.py` | Whole file; `quiz_catalog()` lines 32-38 |

---

## Backend — AI

| Claim in report | Source file | Lines / detail |
|---|---|---|
| Gemini client (JSON responses, safe fallback, `is_enabled`) | `mockmate-backend/app/ai/gemini.py` | Whole file; `generate_json` lines 43-61 |
| Resume parsing (PDF/DOCX → structured profile) | `mockmate-backend/app/ai/resume_parser.py` | Referenced by resumes router |
| Interview question generation (domain syllabus + resume) | `mockmate-backend/app/ai/question_engine.py` | Whole file; `FIELD_SYLLABUS` lines 27-47 |
| Interview scoring (Content 50 / Delivery 30 / Presence 20) | `mockmate-backend/app/ai/scoring.py` | Whole file; module docstring lines 9-13 |
| Whisper speech-to-text + Google STT fallback, delivery metrics | `mockmate-backend/app/ai/speech.py` | Referenced by interviews router |
| YOLOv8 + OpenCV vision (liveness, presence) | `mockmate-backend/app/ai/vision.py` | Referenced by auth and interviews routers |

---

## Backend — Dynamic Quiz Engine

| Claim in report | Source file | Lines / detail |
|---|---|---|
| Quiz catalogue (categories, topics, formats, languages) | `mockmate-backend/app/data/quiz_catalog.json` | Whole file |
| Config normalisation & validation (`normalize_config`) | `mockmate-backend/app/ai/quiz_generator.py` | Lines 154-385 |
| Format/category compatibility rules | `mockmate-backend/app/ai/quiz_generator.py` | Lines 241-281 |
| Resume context filtering (relevant skills/projects only) | `mockmate-backend/app/ai/quiz_generator.py` | Lines 391-432 (`_resume_context`) |
| Gemini prompt + retries + dedupe | `mockmate-backend/app/ai/quiz_generator.py` | Lines 435-510 (`_prompt`), 1019-1116 (`generate`) |
| Independent answer-key verification (second Gemini pass) | `mockmate-backend/app/ai/quiz_generator.py` | Lines 799-903 (`_verify_answers`) |
| Curated aptitude bank fallback | `mockmate-backend/app/ai/quiz_generator.py` | Lines 909-984 (`_fallback_bank`) |
| Error classes (`QuizConfigError`, `QuizGenerationUnavailable`) | `mockmate-backend/app/ai/quiz_generator.py` | Lines 68-86 |
| Public catalogue (no secrets) | `mockmate-backend/app/ai/quiz_generator.py` | Lines 104-128 (`public_catalog`) |

---

## Backend — Hybrid Evaluation & Sandbox

| Claim in report | Source file | Lines / detail |
|---|---|---|
| Hybrid evaluator (MCQ, numerical, short answer, coding) | `mockmate-backend/app/services/quiz_evaluator.py` | Whole file; `evaluate()` lines 408-482 |
| MCQ exact match / multi-select | `mockmate-backend/app/services/quiz_evaluator.py` | Lines 222-233 |
| Numerical normalisation + tolerance | `mockmate-backend/app/services/quiz_evaluator.py` | Lines 95-134 |
| Short-answer Gemini rubric grading | `mockmate-backend/app/services/quiz_evaluator.py` | Lines 144-263 |
| Coding sandbox integration | `mockmate-backend/app/services/quiz_evaluator.py` | Lines 265-320 |
| `not_evaluated` exclusion from percentage | `mockmate-backend/app/services/quiz_evaluator.py` | Lines 427-432 |
| Sandbox adapters (docker / http / none) | `mockmate-backend/app/services/sandbox.py` | Whole file; `run_tests` lines 214-235 |
| Docker isolation flags (network none, read-only, memory, CPU, pids, tmpfs, timeout) | `mockmate-backend/app/services/sandbox.py` | Lines 127-140 |
| Sandbox languages (python, java, c, cpp, javascript) | `mockmate-backend/app/services/sandbox.py` | Line 32 |
| Per-student sliding-window rate limiter | `mockmate-backend/app/services/rate_limit.py` | Whole file; `check()` lines 18-30 |
| PDF scorecard generation | `mockmate-backend/app/services/reports.py` | Referenced by sessions router |

---

## Backend — Quiz API Router

| Claim in report | Source file | Lines / detail |
|---|---|---|
| All quiz endpoints (catalog, generate, get, submit, result, review, history, analytics, retry, aptitude) | `mockmate-backend/app/routers/quizzes.py` | Whole file |
| Ownership checks (`_get_attempt`, `_get_result`) | `mockmate-backend/app/routers/quizzes.py` | Lines 76-89 |
| Answer-key privacy stripping (`_PRIVATE_QUESTION_FIELDS`, `_public_question`) | `mockmate-backend/app/routers/quizzes.py` | Lines 42-46, 92-93 |
| Payload limits (submission KB, code chars, answer chars) | `mockmate-backend/app/routers/quizzes.py` | Lines 186-214 (`_validate_submission`) |
| Idempotent submit | `mockmate-backend/app/routers/quizzes.py` | Lines 578-582 |
| Legacy aptitude round preserved | `mockmate-backend/app/routers/quizzes.py` | Lines 308-368 (`get_aptitude_quiz`) |
| Capability metadata (gemini, shortAnswerEvaluation, codingEvaluation) | `mockmate-backend/app/routers/quizzes.py` | Lines 135-140 |

---

## Backend — Other Routers

| Claim in report | Source file | Lines / detail |
|---|---|---|
| Auth (register, login, logout, face register) | `mockmate-backend/app/routers/auth.py` | Whole file |
| Users (profile, preferences) | `mockmate-backend/app/routers/users.py` | Referenced in main.py |
| Resumes (upload, get, delete) | `mockmate-backend/app/routers/resumes.py` | Referenced in main.py |
| Interviews (create, answers, frames, complete) | `mockmate-backend/app/routers/interviews.py` | Lines 1-80 (create + submit answer) |
| Group discussions | `mockmate-backend/app/routers/group_discussions.py` | Referenced in main.py |
| Sessions (history, report, PDF) | `mockmate-backend/app/routers/sessions.py` | Referenced in main.py |

---

## Backend — Tests

| Claim in report | Source file | Lines / detail |
|---|---|---|
| 28 quiz engine tests (mocked Gemini/sandbox) | `mockmate-backend/tests/test_quiz_engine.py` | Whole file |
| Backend test suite: 58 passed | `mockmate-backend/tests/test_api.py`, `test_ai.py`, `test_group_discussion.py`, `test_quiz_engine.py` | Verified by `pytest -q` |
| Test fixtures / conftest | `mockmate-backend/tests/conftest.py` | Modified |

---

## Frontend — Core

| Claim in report | Source file | Lines / detail |
|---|---|---|
| React Router 7 route map (setup, runner, review, history, results) | `mockmate-frontend/src/app/router.jsx` | Lines 17-33 (imports), 48-105 (routes) |
| Single network layer (`apiClient.request`, JWT, error-detail parsing) | `mockmate-frontend/src/services/apiClient.js` | Whole file; error handling lines 139-161 |
| Offline mode toggle (`VITE_USE_MOCK_API`) | `mockmate-frontend/src/services/apiClient.js` | Line 19 |
| Vite build tool | `mockmate-frontend/vite.config.js` | Build configuration |
| Design tokens (colours, spacing, typography) | `mockmate-frontend/src/styles/tokens.css` | Whole file |

---

## Frontend — Quiz Engine

| Claim in report | Source file | Lines / detail |
|---|---|---|
| Quiz service (all endpoints, offline fallback, drafts) | `mockmate-frontend/src/services/quizService.js` | Whole file; offline evaluation lines 320-423 |
| Quiz catalogue mirror + compatibility helpers | `mockmate-frontend/src/data/quizCatalog.js` | Whole file |
| Answer-shape helpers (`isAnswerProvided`, `describeAnswer`) | `mockmate-frontend/src/utils/quizAnswers.js` | Whole file |
| Quiz setup page (categories, topics, formats, difficulty, duration, resume basis, distribution) | `mockmate-frontend/src/pages/quiz/QuizSetupPage.jsx` | Whole file |
| Quiz runner (multi-format renderer, timer, draft resume, navigator) | `mockmate-frontend/src/pages/quiz/QuizPage.jsx` | Whole file |
| Question renderer (MCQ single/multi, numerical, written, coding) | `mockmate-frontend/src/features/quiz/QuizQuestion.jsx` | Whole file |
| Quiz navigator (answered grid, progress bar) | `mockmate-frontend/src/features/quiz/QuizNavigator.jsx` | Modified |
| Quiz review page (answers, correct answers, explanations, rubric, tests, retry) | `mockmate-frontend/src/pages/quiz/QuizReviewPage.jsx` | Whole file |
| Quiz analytics panel (Recharts line + bar charts, student-scoped) | `mockmate-frontend/src/features/quiz/QuizAnalyticsPanel.jsx` | Whole file |
| Scoring (`score`/`maxScore` preference, legacy `correct × 10`) | `mockmate-frontend/src/utils/scoring.js` | Lines 30-52 |
| Storage wrappers + draft persistence | `mockmate-frontend/src/utils/storage.js` | Whole file |
| Session timer (countdown, expire) | `mockmate-frontend/src/hooks/useTimer.js` | Whole file |

---

## Frontend — Other Modules

| Claim in report | Source file | Lines / detail |
|---|---|---|
| Auth context & service | `mockmate-frontend/src/context/AuthContext.jsx`, `src/services/authService.js` | JWT session handling |
| Resume service | `mockmate-frontend/src/services/resumeService.js` | Upload + saved resume |
| Interview service | `mockmate-frontend/src/services/interviewService.js` | Session + answer + frames |
| Analytics service (history, result by id, PDF download) | `mockmate-frontend/src/services/analyticsService.js` | Whole file |
| Practice modes (incl. quiz tile → setup) | `mockmate-frontend/src/data/practiceModes.js` | Lines 28-38 |
| Score breakdown / ring / feedback / session details | `mockmate-frontend/src/features/analytics/*.jsx` | Reused for quiz results |
| History page (quiz analytics panel) | `mockmate-frontend/src/pages/history/HistoryPage.jsx` | Modified |
| Results page (review link, ungraded notice) | `mockmate-frontend/src/pages/results/ResultsPage.jsx` | Modified |

---

## Verification Notes

- Backend test command: `cd mockmate-backend && .\.venv\Scripts\python.exe -m pytest -q` → 58 passed, 2 deprecation warnings only.
- Alembic upgrade verified on legacy SQLite DB: 22 columns, existing row preserved.
- Frontend production build: `npm run build --prefix mockmate-frontend` → succeeds (3,729 modules).
- No `.env` exists locally; `GEMINI_API_KEY` is empty in `.env.example` (security). Gemini-dependent features report unavailability until configured.
- Default `QUIZ_SANDBOX_PROVIDER=none`; coding questions are `not_evaluated` until Docker/HTTP provider is configured.
- AI API keys live only on the backend server; never in the frontend.
