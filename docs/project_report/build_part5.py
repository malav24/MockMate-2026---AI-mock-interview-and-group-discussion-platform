"""Part 5: Chapter 3 - Analysis and Design."""
exec(open("build_part1.py").read())

OUT = r"D:\Mockmate\MockMate-2026---AI-mock-interview-and-group-discussion-platform\docs\project_report\MockMate_Project_Report.docx"
doc = Document(OUT)

# =====================================================================
# CHAPTER 3
# =====================================================================
page_break()
heading("Chapter 3: Analysis and Design", level=1)

subheading("3.1 Introduction")
body("This chapter analyses the requirements for MockMate and presents the system design. It covers "
     "functional and non-functional requirements, hardware and software needs, feasibility, system "
     "architecture, workflows, diagrams, database design, module descriptions, API architecture, AI "
     "integration, and security mechanisms. All design decisions are based on the actual implementation "
     "in the repository.")

subheading("3.2 Requirement Analysis")
body("MockMate serves students who need repeated, timed practice for interviews and assessments. The "
     "system must generate questions, evaluate answers of different types, persist results, and protect "
     "against untrusted code execution. It must also degrade gracefully when AI services or sandbox "
     "providers are not configured, so that no marks are fabricated and no student code runs in the API "
     "process.")

subheading("3.3 Functional Requirements")
table_caption("Functional requirements", label="Table")
make_table(
    ["ID", "Requirement", "Priority"],
    [
        ["FR1", "Student registration, login, and logout with JWT authentication", "High"],
        ["FR2", "Resume upload (PDF/DOCX) and AI-based analysis of skills, projects, and experience", "High"],
        ["FR3", "Create mock interview sessions with domain, difficulty, and resume-based questions", "High"],
        ["FR4", "Record spoken answers; transcribe with Whisper; measure pace, fillers, and clarity", "High"],
        ["FR5", "Analyse camera frames for presence (eye contact, posture, composure) using YOLO and OpenCV", "Medium"],
        ["FR6", "Generate timed quiz assessments in aptitude, programming, and technical categories", "High"],
        ["FR7", "Support MCQ, numerical, short-answer, and coding question formats", "High"],
        ["FR8", "Evaluate MCQ and numerical answers deterministically", "High"],
        ["FR9", "Evaluate short answers using a Gemini rubric with criterion feedback", "High"],
        ["FR10", "Evaluate coding answers in an isolated Docker or HTTP sandbox", "High"],
        ["FR11", "Persist attempts, results, and evaluation metadata; allow review and retry", "High"],
        ["FR12", "Provide student-scoped history and analytics with Recharts", "Medium"],
        ["FR13", "Enforce ownership checks, input validation, payload limits, and per-student rate limiting", "High"],
        ["FR14", "Graceful fallback to a curated aptitude bank when Gemini is unavailable", "High"],
    ],
    widths=[1.2, 13.5, 2.3], font_size=9
)

subheading("3.4 Non-Functional Requirements")
table_caption("Non-functional requirements", label="Table")
make_table(
    ["ID", "Requirement", "Priority"],
    [
        ["NF1", "Backend in FastAPI; frontend in React 19 with Vite", "High"],
        ["NF2", "SQLite for local development; MySQL for production", "Medium"],
        ["NF3", "Student code never executes inside the API process", "High"],
        ["NF4", "Answer keys and hidden test cases never leave the server", "High"],
        ["NF5", "Quiz generation rate-limited to 60 attempts per hour per student", "Medium"],
        ["NF6", "Additive-only schema migrations; no data loss on upgrade", "High"],
        ["NF7", "Offline mode using localStorage when the backend is unreachable", "Medium"],
    ],
    widths=[1.2, 13.5, 2.3], font_size=9
)

subheading("3.5 Hardware Requirements")
table_caption("Hardware requirements", label="Table")
make_table(
    ["Component", "Specification"],
    [
        ["Development machine", "8 GB RAM (16 GB recommended), quad-core CPU, 10 GB free disk"],
        ["Backend server", "CPU with AVX2 for Whisper; NVIDIA GPU optional for CUDA Whisper"],
        ["Docker host (optional)", "Docker Engine with CPU/memory limit support"],
        ["Client device", "Modern browser with microphone and camera access"],
    ],
    widths=[3.5, 13.5], font_size=10
)

subheading("3.6 Software Requirements")
table_caption("Software requirements", label="Table")
make_table(
    ["Layer", "Technology", "Version"],
    [
        ["Frontend", "React 19, Vite 6, React Router 7, Recharts, Lucide React", "2026"],
        ["Backend", "FastAPI, SQLAlchemy 2, PyJWT, bcrypt, python-multipart", "2026"],
        ["Database", "SQLite (dev), MySQL 8.4 (prod via Docker)", "—"],
        ["AI", "Google Gemini, OpenAI Whisper, YOLOv8n, OpenCV", "—"],
        ["Sandbox", "Docker or external HTTP sandbox service", "—"],
        ["Testing", "pytest", "—"],
    ],
    widths=[3.0, 9.0, 5.0], font_size=10
)

subheading("3.7 Feasibility Study")
body("Technical feasibility: All core technologies (FastAPI, React, Gemini, Whisper, Docker) are "
     "mature, well-documented, and freely available. The prototype runs locally with SQLite and no API "
     "key, demonstrating that the system is technically feasible.")
body("Economic feasibility: The platform uses open-source frameworks and a free-tier-friendly AI model. "
     "Docker is optional; coding evaluation is unavailable without it rather than blocking the system.")
body("Operational feasibility: Students can register, practise, and review results without staff "
     "involvement. Admin effort is limited to configuring API keys and sandbox providers.")
body("Schedule feasibility: The project was developed incrementally, with the interview module first and "
     "the quiz engine added later. Additive migrations ensure existing databases are not broken by new "
     "features.")

subheading("3.8 System Architecture")
caption("Overall System Architecture of MockMate", label="Figure")
body("Figure 3.1 shows the layered architecture. The client is a React single-page application that "
     "communicates only through a single apiClient layer. The backend is FastAPI with routers for "
     "authentication, users, resumes, interviews, quizzes, sessions, and group discussions. AI services "
     "include Gemini (questions, resume parsing, scoring, group discussion), Whisper (speech-to-text), "
     "and YOLO + OpenCV (vision). Coding tests run in an isolated Docker container or an external HTTP "
     "sandbox. Data is persisted with SQLAlchemy in SQLite or MySQL.")

subheading("3.9 Overall System Workflow")
body("A student registers and logs in, receiving a JWT stored in sessionStorage. For an interview, the "
     "student configures a session (domain, difficulty, resume-based or general), and the backend "
     "generates questions using Gemini or a question bank. The student answers by speaking; audio is sent "
     "to Whisper for transcription, and camera frames are analysed by YOLO + OpenCV. On completion, the "
     "scoring engine produces a 100-point scorecard across Content, Delivery, and Presence. For a quiz, "
     "the student configures categories, formats, and difficulty; Gemini generates questions, which are "
     "validated and verified before presentation. Answers are evaluated by the hybrid engine and stored "
     "as a Result with section scores and feedback.")

subheading("3.10 Use Case Diagram")
caption("User Use-Case Diagram", label="Figure")
body("Figure 3.2 shows the student's use cases: registration and login, resume upload and analysis, "
     "interview setup and answering, quiz setup and attempt, post-submission review, retry, and history "
     "and analytics viewing. All use cases require authentication except public pages.")

subheading("3.11 Data Flow Diagram (DFD)")
caption("Level 0 Data Flow Diagram (Context Diagram)", label="Figure")
body("Figure 3.3 shows the system as a single process interacting with the student, an administrator, "
     "and external systems (Gemini, Whisper, YOLO/OpenCV, sandbox, and the .env configuration file).")
caption("Level 1 Data Flow Diagram — Quiz Generation and Evaluation", label="Figure")
body("Figure 3.4 decomposes the quiz flow: setup (config selection), API validation and rate limiting, "
     "question generation and verification, persistence, assessment rendering and drafting, submission, "
     "hybrid evaluation across four formats, and result/review/history output.")

subheading("3.12 Entity Relationship Diagram")
caption("Database Entity-Relationship Diagram", label="Figure")
body("Figure 3.5 shows the core tables: users, resumes, interview_sessions, answers, quiz_attempts, "
     "results, group_discussions, and group_discussion_turns. A user has one resume, many interview "
     "sessions, many quiz attempts, many results, and many group discussions. Each interview session has "
     "many answers. Each quiz attempt has at most one result. Group discussions have many turns.")

subheading("3.13 Database Design")
table_caption("QuizAttempt model fields", label="Table")
make_table(
    ["Field", "Type", "Description"],
    [
        ["id", "String(32)", "Primary key, prefixed 'quiz'"],
        ["user_id", "String(32)", "Foreign key to users"],
        ["question_ids", "JSON", "List of question IDs"],
        ["category", "String(40)", "Primary category (nullable for legacy rows)"],
        ["categories", "JSON", "List of selected categories"],
        ["config", "JSON", "Generation configuration"],
        ["questions", "JSON", "Public questions (no answer keys)"],
        ["answer_key", "JSON", "Private answer key, never sent to client"],
        ["submitted_answers", "JSON", "Student's submitted answers"],
        ["evaluation", "JSON", "Per-question evaluation results"],
        ["generation", "JSON", "Generation metadata (engine, model, warnings)"],
        ["score", "Float", "Final score percentage"],
        ["max_score", "Float", "Maximum possible score (100)"],
        ["status", "String(20)", "in_progress, completed, incomplete"],
        ["result_id", "String(32)", "Foreign key to results"],
        ["duration_seconds", "Integer", "Quiz duration"],
        ["started_at / expires_at / submitted_at / completed_at", "DateTime", "Timestamps"],
    ],
    widths=[5.0, 2.5, 9.5], font_size=9
)

table_caption("Result model fields", label="Table")
make_table(
    ["Field", "Type", "Description"],
    [
        ["id", "String(32)", "Primary key, prefixed 'r'"],
        ["user_id", "String(32)", "Foreign key to users"],
        ["mode", "String(30)", "interview, group-discussion, or quiz"],
        ["title", "String(200)", "Result title"],
        ["domain_id", "String(60)", "Student's assigned domain"],
        ["details", "JSON", "Mode-specific details"],
        ["criteria_scores", "JSON", "Interview/GD criteria scores"],
        ["question_scores", "JSON", "Per-question scores (interviews)"],
        ["section_scores", "JSON", "Quiz section scores with score/maxScore"],
        ["strengths / improvements / suggestions", "JSON", "Feedback lists"],
        ["date", "DateTime", "Result date (indexed)"],
    ],
    widths=[5.0, 2.5, 9.5], font_size=9
)
body("The results table is unified: interviews, group discussions, and quizzes all store scorecards here. "
     "Legacy quiz rows that predate the dynamic engine only store question_ids; the router falls back to "
     "the curated bank for those rows. New columns are nullable so existing databases are not broken by "
     "the migration.")

subheading("3.14 Module Description")
body("The system is organised into the following modules:")
bullet("auth — registration, login, logout, face-ID liveness registration (bcrypt + JWT).")
bullet("users — profile and preferences management.")
bullet("resumes — PDF/DOCX upload, text extraction, and Gemini-based structured analysis.")
bullet("interviews — session creation, answer submission with Whisper transcription, frame analysis with YOLO/OpenCV, completion scoring.")
bullet("group_discussions — AI-moderated discussions with four agent personalities.")
bullet("quizzes — catalogue, generation, submission, hybrid evaluation, result, review, history, analytics, retry.")
bullet("services — quiz_evaluator (hybrid scoring), sandbox (isolated code runner), rate_limit (sliding window), reports (PDF scorecards).")
bullet("ai — gemini (JSON client with safe fallback), speech (Whisper + Google STT), vision (YOLO + OpenCV), resume_parser, question_engine, scoring.")

subheading("3.15 API Architecture")
body("All API routes are under the /api prefix. Authentication is via Bearer JWT in the Authorization "
     "header. CORS is configured for localhost development origins. FastAPI's automatic OpenAPI "
     "documentation is available at /docs.")
table_caption("Quiz API endpoints", label="Table")
make_table(
    ["Method", "Path", "Purpose"],
    [
        ["GET", "/quizzes/catalog", "Categories, topics, formats, languages, capabilities"],
        ["POST", "/quizzes/generate", "AI-generated assessment (rate-limited)"],
        ["GET", "/quizzes/{id}", "Public quiz snapshot (no answer keys)"],
        ["POST", "/quizzes/{id}/submit", "Hybrid evaluation (idempotent)"],
        ["GET", "/quizzes/{id}/result", "Scorecard for one attempt"],
        ["GET", "/quizzes/{id}/review", "Per-question review (post-submission only)"],
        ["GET", "/quizzes/history", "Submitted attempts for the student"],
        ["GET", "/quizzes/analytics", "Student-scoped analytics"],
        ["POST", "/quizzes/{id}/retry", "New attempt with same configuration"],
        ["GET", "/quizzes/aptitude", "Legacy curated 10-question round (preserved)"],
    ],
    widths=[1.6, 5.2, 10.2], font_size=9
)

subheading("3.16 AI Integration Architecture")
body("Gemini is accessed through a single client (app/ai/gemini.py) that requests JSON responses and "
     "returns None on any failure, so callers always have a local fallback. No second Gemini client is "
     "created. API keys live only on the server (.env); the frontend never sees them. Resume-based "
     "question generation sends only resume facts relevant to the selected topics, never inventing "
     "skills or experience. Short-answer grading uses a rubric prompt that returns criterion scores and "
     "feedback, which are validated before being applied.")

subheading("3.17 Security and Validation Mechanisms")
bullet("JWT (HS256) tokens with 8-hour expiry, stored in sessionStorage only.")
bullet("bcrypt password hashing.")
bullet("Ownership checks on every quiz attempt and result (user_id must match).")
bullet("Input validation: question count 5–50, duration 2 minutes–2 hours, answer length limits.")
bullet("Payload size limits: 256 KB submission, 50,000 characters per code answer, 20,000 characters per written answer.")
bullet("Answer-key privacy: correctIndex, correctAnswer, modelAnswer, rubric, testCases, and referenceSolution are stripped from questions sent to the client.")
bullet("Hidden coding tests never return input or expected output to the client — only Passed/Failed messages.")
bullet("Sandbox isolation: network-less, read-only, memory/CPU/PID-capped containers with timeouts.")
bullet("Per-student rate limiting on quiz generation (60/hour) using an in-memory sliding window.")

subheading("3.18 Summary")
body("This chapter established the requirements and design of MockMate. The architecture separates "
     "concerns into client, API, AI, sandbox, and data layers. The database uses additive migrations to "
     "preserve existing data. Security is enforced through authentication, ownership, validation, and "
     "sandbox isolation. Chapter 4 describes the implementation of each module in detail.")

doc.save(OUT)
print("Part 5 complete: Chapter 3 added.")
