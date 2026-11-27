"""Part 6b: Chapter 4 - Implementation (sections 4.13 to 4.26)."""
exec(open("build_part1.py").read())

OUT = r"D:\Mockmate\MockMate-2026---AI-mock-interview-and-group-discussion-platform\docs\project_report\MockMate_Project_Report.docx"
doc = Document(OUT)

subheading("4.13 Question Validation and Deduplication")
body("Every generated question is validated by _validate_question before reaching a student. Checks "
     "include: format is supported and requested, category is valid and compatible with the format, text "
     "is 10–1500 characters, no duplicate normalised text, difficulty is valid, MCQs have 2–6 distinct "
     "options and a valid correct index (multi-select needs 2+ correct indices but not all options), "
     "numerical answers are finite numbers with valid tolerance, short answers have a model answer and "
     "rubric, and coding questions have at least two test cases. Invalid questions are dropped. Deduplication "
     "uses normalised text (lowercased, punctuation removed) so near-duplicates are caught. The batch is "
     "retried up to quiz_generation_retries times with validation errors included in the prompt.")

subheading("4.14 Resume-Based Question Filtering")
body("When the student chooses resume-based generation, the backend loads the user's resume analysis and "
     "extracts only facts relevant to the selected topics and language: matching skills, relevant projects "
     "(name, description, stack), recent experience, and suggested focus. The prompt instructs Gemini to "
     "use only these facts and never invent skills, projects, or employers. If a fact is absent, a general "
     "question on the topic is asked instead. This keeps resume-based questions grounded in the student's "
     "actual background.")

subheading("4.15 Hybrid Quiz Evaluation System")
body("The hybrid evaluator (app/services/quiz_evaluator.py) grades each question by its format:")
table_caption("Quiz question formats and evaluators", label="Table")
make_table(
    ["Format", "Evaluator", "Behaviour"],
    [
        ["MCQ / multi-select", "Deterministic", "Exact option match on correctIndex / correctIndices."],
        ["Numerical", "Normalised + tolerance", "Strips commas/currency/% and parses fractions; absolute and relative tolerance."],
        ["Short answer", "Gemini rubric", "Each criterion scored independently; criterion-level feedback returned."],
        ["Coding", "Isolated sandbox", "Visible + hidden tests run in Docker/HTTP; partial marks by passed ratio."],
    ],
    widths=[2.6, 3.2, 11.2], font_size=9
)
body("A question whose evaluator is unavailable is marked not_evaluated and excluded from the percentage "
     "score. The summary reports questionCount, answered, correct, partial, incorrect, unanswered, "
     "notEvaluated, earnedPoints, evaluatedPoints, totalPoints, scorePercent, and evaluationStatus "
     "(complete / partial / unavailable). Section and topic groupings include score and maxScore. This "
     "hybrid approach avoids relying entirely on an LLM: deterministic formats are exact and fast, while "
     "the LLM is used only where judgement is needed (short answers), and code is executed in isolation "
     "rather than guessed at.")

table_caption("Hybrid evaluation statuses", label="Table")
make_table(
    ["Status", "Meaning", "Included in score?"],
    [
        ["correct", "Answer fully correct", "Yes (full points)"],
        ["partial", "Partially correct (short answer/coding)", "Yes (proportional points)"],
        ["incorrect", "Answer wrong", "No (zero points)"],
        ["unanswered", "No answer provided", "No (zero points)"],
        ["not_evaluated", "Evaluator unavailable", "No (excluded from percentage)"],
    ],
    widths=[3.0, 7.0, 7.0], font_size=9
)

subheading("4.16 Coding Assessment Module")
body("Coding questions require the student to write a complete program that reads from standard input "
     "and writes to standard output. The question includes starterCode, visibleTestCases (up to 3), "
     "testCount, and hiddenTestCount. The answer key holds all test cases (visible and hidden) and the "
     "reference solution, but these are never sent to the client. The frontend shows visible test cases "
     "and warns that hidden tests run after submission.")

subheading("4.17 Docker/HTTP Sandbox Integration")
table_caption("Sandbox configuration and isolation measures", label="Table")
make_table(
    ["Setting", "Value", "Purpose"],
    [
        ["QUIZ_SANDBOX_PROVIDER", "none | docker | http", "Selects the sandbox adapter"],
        ["--network none", "Docker flag", "No network access for the container"],
        ["--read-only", "Docker flag", "Read-only root filesystem"],
        ["--memory / --memory-swap", "256 MB", "Memory cap"],
        ["--cpus", "0.5", "CPU cap"],
        ["--pids-limit", "64", "Process limit"],
        ["--tmpfs /tmp", "rw,noexec,nosuid,size=64m", "Writable tmp without execution"],
        ["timeout", "10 seconds per test", "Prevents infinite loops"],
        ["Supported languages", "python, java, c, cpp, javascript", "Source files main.py, Main.java, main.c, main.cpp, main.js"],
    ],
    widths=[4.0, 3.5, 9.5], font_size=9
)
body("Student code is never executed in the FastAPI process. The Docker adapter writes the source to a "
     "temporary directory, mounts it read-only into a container, and runs each test case with the input "
     "piped to stdin. Output is compared (normalised) against expectedOutput. Timeouts and errors are "
     "caught per test. The HTTP adapter forwards code and tests to an external service. If no provider "
     "is configured, SandboxUnavailable is raised and coding questions are marked not_evaluated. The "
     "frontend shows a clear warning and excludes coding questions from the score.")

subheading("4.18 Dashboard and Performance Analytics")
body("The dashboard shows a welcome message, next-step panel, practice modes, recent activity, and a "
     "performance overview with a trend line of recent scores (excluding quiz mode). The history page "
     "lists all sessions with score, status, and a link to the report. Quiz analytics are shown when the "
     "quiz filter is selected: attempts, average score, best score, correct rate, score trend (line "
     "chart), and average score by category (bar chart). All analytics are computed only from submitted, "
     "student-scoped attempts.")

subheading("4.19 API Implementation")
body("The quiz router (app/routers/quizzes.py) implements all quiz endpoints. Generate validates config "
     "and rate-limits (60/hour), then persists a QuizAttempt with public questions and a private answer "
     "key. Submit validates the submission size and answer count, evaluates with the hybrid engine, "
     "creates a Result, and is idempotent (duplicate submits return the first result). Review returns "
     "per-question details with explanations and test results but never hidden test inputs or the "
     "reference solution. History and analytics are student-scoped. Other routers follow the same "
     "authentication and ownership pattern.")

subheading("4.20 Database Persistence and Migration")
body("Data is persisted through SQLAlchemy sessions. The lifespan handler runs create_all (tables only) "
     "and ensure_schema (adds missing quiz_attempts columns). Columns are category, categories, config, "
     "questions, answer_key, submitted_answers, evaluation, generation, score, max_score, status, "
     "result_id, duration_seconds, started_at, expires_at, submitted_at, completed_at, and updated_at. "
     "Legacy rows keep working; the router falls back to the curated bank when questions are absent. "
     "Alembic revision 20261126_0001_extend_quiz_attempts.py provides the same schema for production. "
     "No column is ever dropped or renamed.")

subheading("4.21 Error Handling and Validation")
body("Errors return structured FastAPI detail objects {code, message, details}, which the frontend apiClient "
     "parses into ApiError with code and details fields. Validation covers configuration errors (422), "
     "generation unavailability (503), submission size limits (413), too many answers (422), and missing "
     "ownership (404). The backend never exposes stack traces or answer keys in error messages.")

subheading("4.22 Security and Rate Limiting")
body("Security controls: JWT authentication, bcrypt passwords, ownership checks on every resource, "
     "answer-key stripping from public questions, hidden-test privacy, payload limits, and per-student "
     "rate limiting on quiz generation. The rate limiter uses an in-memory sliding window; a "
     "multi-instance deployment should move it to Redis or the API gateway. CORS is restricted to "
     "configured origins with a local-network regex.")

subheading("4.23 Testing and Validation")
body("The backend test suite uses pytest with Gemini and the sandbox mocked, so tests never execute "
     "student code in the test process. The full suite passes 58 tests: 30 pre-existing and 28 new quiz "
     "engine tests. The 28 quiz tests cover catalogue/config validation, incompatible combinations, the "
     "curated fallback, 503 responses, mocked Gemini generation/verification/deduplication, numerical and "
     "multi-select grading, coding partial marks and hidden-test privacy, sandbox-unavailable handling, "
     "hybrid submission, idempotency, ownership, payload limits, result-before-submit, "
     "history/analytics/retry, rate limiting, schema upgrade, and legacy compatibility. There are no "
     "frontend unit tests; the frontend is verified by a successful production build.")

table_caption("Backend test results", label="Table")
make_table(
    ["Test file", "Tests", "Status"],
    [
        ["test_quiz_engine.py", "28", "Passed"],
        ["test_api.py", "existing", "Passed"],
        ["test_ai.py", "existing", "Passed"],
        ["test_group_discussion.py", "existing", "Passed"],
        ["Total", "58", "Passed (2 deprecation warnings only)"],
    ],
    widths=[5.0, 7.0, 8.0], font_size=10
)

subheading("4.24 Implementation Challenges and Solutions")
body("Challenge: ensuring generated questions are valid and not duplicated. Solution: structural "
     "validation plus duplicate detection on normalised text, with retries that include errors in the "
     "prompt.")
body("Challenge: preventing LLM answer keys from being wrong. Solution: a second Gemini verification "
     "pass that corrects or drops invalid keys, never blocking generation.")
body("Challenge: safely running student code. Solution: an external Docker/HTTP sandbox with network, "
     "filesystem, memory, CPU, process, and timeout limits; code never runs in the API process.")
body("Challenge: upgrading existing databases without data loss. Solution: additive-only ALTER TABLE "
     "migrations plus Alembic, with nullable columns so legacy rows keep working.")
body("Challenge: degrading when AI is unavailable. Solution: curated aptitude bank fallback and clear "
     "unavailability messages instead of fabricated marks.")

subheading("4.25 Screenshots and User Interface Explanation")
body("Actual project screenshots are not available in the repository for direct embedding. The user "
     "interface consists of: a landing page with a 3D laptop entrance, login/signup pages, a dashboard "
     "with honeycomb background, a resume page, practice selection, interview setup and session pages, "
     "quiz setup (categories, topics, formats, difficulty, duration, resume basis), the quiz runner "
     "(multi-format questions, countdown timer, navigator grid, draft resume), review (per-question "
     "answers, correct answers, explanations, rubric feedback, test results), results scorecards, and "
     "history with analytics charts. Screenshots can be captured by running the application and added to "
     "docs/project_report/screenshots/ in a later revision.")

subheading("4.26 Summary")
body("Chapter 4 described the implementation of all modules: frontend, backend, database, "
     "authentication, interviews, speech, AI evaluation, the quiz engine, coding sandbox, dashboard, "
     "API, persistence, security, and testing. The backend test suite passes 58 tests. AI-dependent "
     "features are implemented but require configuration (Gemini key, Docker) to run at runtime; when "
     "unconfigured, they report unavailability clearly. Chapter 5 concludes with outcomes, limitations, "
     "and future scope.")

doc.save(OUT)
print("Part 6b complete: Chapter 4 sections 4.13-4.26 added.")
