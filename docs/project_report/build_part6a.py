"""Part 6a: Chapter 4 - Implementation (sections 4.1 to 4.12)."""
exec(open("build_part1.py").read())

OUT = r"D:\Mockmate\MockMate-2026---AI-mock-interview-and-group-discussion-platform\docs\project_report\MockMate_Project_Report.docx"
doc = Document(OUT)

# =====================================================================
# CHAPTER 4
# =====================================================================
page_break()
heading("Chapter 4: Prototype Development and Implementation", level=1)

subheading("4.1 Introduction")
body("This chapter describes the implementation of MockMate. It explains each module's purpose, internal "
     "working, inputs and outputs, technologies used, important functions and APIs, database "
     "interactions, and connections to other modules. Code snippets are included from the actual "
     "repository to illustrate key functionality. The chapter is honest about implementation status: "
     "features that depend on external configuration (Gemini API key, Docker sandbox) are implemented "
     "but unavailable at runtime until configured, and they report unavailability clearly rather than "
     "fabricating results.")

subheading("4.2 Development Environment")
body("The project is developed on Windows with Python 3.11 for the backend and Node.js for the frontend. "
     "The backend uses a virtual environment (.venv) and is run with uvicorn. The frontend uses Vite "
     "with hot reloading. Two modes are supported: live mode (backend at http://localhost:8000) and "
     "offline mode (VITE_USE_MOCK_API=true), where services answer from local sample data and no backend "
     "is required. Database migrations are managed with Alembic, and the application also runs an "
     "additive schema sync at start-up.")

subheading("4.3 Technology Stack")
table_caption("Technology stack", label="Table")
make_table(
    ["Layer", "Technology", "Purpose"],
    [
        ["Frontend", "React 19, Vite 6, React Router 7", "Single-page application with lazy-loaded pages"],
        ["Frontend styling", "CSS modules with design tokens", "Consistent colours, spacing, typography"],
        ["Charts", "Recharts", "Quiz analytics and score trends"],
        ["Icons", "Lucide React", "UI icons"],
        ["Backend", "FastAPI, SQLAlchemy 2", "REST API and ORM"],
        ["Database", "SQLite (dev), MySQL 8.4 (prod)", "Persistent storage"],
        ["Auth", "bcrypt, PyJWT (HS256)", "Password hashing and stateless tokens"],
        ["AI", "Google Gemini, OpenAI Whisper, YOLOv8n, OpenCV", "Questions, scoring, transcription, vision"],
        ["Sandbox", "Docker or HTTP sandbox service", "Isolated code execution"],
        ["Testing", "pytest", "Backend unit and integration tests"],
        ["Documentation", "Mermaid (diagrams), python-docx (report)", "Diagrams and report generation"],
    ],
    widths=[3.0, 7.0, 7.0], font_size=9
)

subheading("4.4 Frontend Implementation")
body("The frontend is a React 19 application built with Vite 6 and React Router 7. Pages are lazy-loaded "
     "to reduce the initial bundle size. All network requests go through a single apiClient module that "
     "adds the JWT bearer token, handles 401 redirects to login, and parses FastAPI error detail objects "
     "into readable messages. The app supports offline mode via VITE_USE_MOCK_API, in which services "
     "answer from local sample data and localStorage.")

body("Key frontend modules:")
bullet("quizService.js — the only network path for the assessment engine (catalog, generate, attempt, submit, result, review, history, analytics, retry).")
bullet("quizCatalog.js — mirrors the backend quiz catalogue with category, topic, format, and compatibility helpers.")
bullet("quizAnswers.js — answer-shape helpers (isAnswerProvided, describeAnswer, emptyAnswer) shared by the runner, navigator, and review page.")
bullet("scoring.js — builds score components and calculates totals; prefers score/maxScore for dynamic quizzes and correct×10 for legacy quizzes.")
bullet("storage.js — safe localStorage wrappers with a key prefix, plus draft persistence for resume-safe quiz attempts.")

subheading("4.5 Backend Implementation")
body("The backend is a FastAPI application. The lifespan handler creates database tables, runs additive "
     "schema migration (ensure_schema), seeds demo data, checks whether Gemini is configured, logs a "
     "warning if the default secret key is in use, and preloads Whisper and YOLO models in the "
     "background. Routers are mounted under the /api prefix. The /health endpoint reports the status of "
     "Gemini, Whisper, YOLO, OpenCV, and the quiz engine (generation, short-answer evaluation, coding "
     "evaluation).")

subheading("4.6 Database Implementation")
body("SQLAlchemy 2 ORM models define the tables: users, resumes, interview_sessions, answers, "
     "group_discussions, group_discussion_turns, quiz_attempts, and results. Each model has a to_dict() "
     "method returning camelCase JSON. The migrations module adds the 18 dynamic-quiz columns to "
     "quiz_attempts only if they are missing, using ALTER TABLE, and backfills only NULL status values "
     "without overwriting real data. Alembic revision 20261126_0001 produces the same schema for "
     "production deployments.")

subheading("4.7 User Authentication and Management")
body("Authentication uses bcrypt password hashing and HS256 JWT tokens with an 8-hour expiry. Registration "
     "validates email format and minimum password length, and allocates a domain based on the student's "
     "programme. Login returns { user, token }. The frontend stores the token in sessionStorage, so the "
     "session ends when the tab closes. Every protected route verifies the token and loads the user from "
     "the database; the client never trusts user details from the browser.")

subheading("4.8 Interview Practice Module")
body("The interview module lets students create a session with a domain, difficulty, question count, and "
     "basis (resume or domain). Questions are generated by question_engine using Gemini or a curated "
     "bank. Students record spoken answers as audio files; the backend transcribes them with Whisper "
     "(with Google STT fallback) and measures duration, word count, pace, filler words, and clarity. "
     "Camera frames are analysed with YOLO + OpenCV for presence signals. On completion, the scoring "
     "engine produces a 100-point scorecard across Content (50), Delivery (30), and Presence (20).")

subheading("4.9 Speech Recognition and Transcription Module")
body("The speech service (app/ai/speech.py) transcribes audio with Whisper and computes delivery "
     "metrics. It supports model sizes tiny/base/small/medium on CPU or CUDA, with Google Speech-to-Text "
     "as a fallback. The transcribed text and metrics are stored in the answers table. The frontend "
     "provides useAnswerRecorder and useMediaStream hooks for capturing audio. This capability is "
     "implemented and verified in code; runtime accuracy depends on microphone quality and the selected "
     "Whisper model.")

subheading("4.10 AI-Based Answer Evaluation")
body("Interview answers are scored by app/ai/scoring.py, which evaluates Content (relevance, depth, "
     "structure), Delivery (pace, fillers, clarity), and Presence (eye contact, composure). Gemini can "
     "evaluate content, with a transparent heuristic fallback based on keyword overlap, detail, and "
     "structure markers. Delivery and presence scores come from Whisper metrics and YOLO/OpenCV frame "
     "analysis. The result is a 100-point scorecard with strengths, improvements, and suggestions.")

subheading("4.11 Dynamic AI Quiz Engine")
body("The quiz engine (app/ai/quiz_generator.py) is the recently added core of the assessment system. "
     "It normalises and validates the generation request (categories, topics, count, difficulty, formats, "
     "language, basis, duration, distribution), builds a plan distributing questions across categories and "
     "formats, and prompts Gemini to generate questions. Generated questions are structurally validated, "
     "duplicates are dropped, and invalid batches are retried with errors in the prompt. A second Gemini "
     "pass independently verifies answer keys. When Gemini is unavailable, the engine falls back to the "
     "curated aptitude bank for aptitude MCQ quizzes only; other categories return QuizGenerationUnavailable. "
     "Questions are never fabricated.")

subheading("4.12 Gemini-Based Question Generation")
body("Gemini is called through app/ai/gemini.py, which requests JSON responses with response_mime_type "
     "set to application/json. The prompt specifies the question plan, topics, difficulty, language, and "
     "optionally resume facts. It instructs the model to produce unambiguous questions with valid answer "
     "keys, and to return JSON only. The response is parsed with tolerance for markdown fences. If the "
     "call fails or returns invalid JSON, generate_json returns None and the caller retries or falls "
     "back. The model used is configured by GEMINI_MODEL (default gemini-3.8-flash).")

doc.save(OUT)
print("Part 6a complete: Chapter 4 sections 4.1-4.12 added.")
