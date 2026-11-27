"""Part 3: Chapter 1 - Introduction and Problem Definition."""
exec(open("build_part1.py").read())

# Load the document saved by part 2
import os
OUT = r"D:\Mockmate\MockMate-2026---AI-mock-interview-and-group-discussion-platform\docs\project_report\MockMate_Project_Report.docx"
doc = Document(OUT)

# =====================================================================
# CHAPTER 1
# =====================================================================
page_break()
heading("Chapter 1: Introduction and Problem Definition", level=1)

subheading("1.1 Introduction")
body("Interviews remain one of the most widely used methods for selecting candidates for jobs and higher "
     "education. For students approaching campus placements, the ability to communicate technical knowledge "
     "clearly and confidently under time pressure often determines the outcome. However, most students "
     "prepare using static question banks, solved papers, or advice from seniors, none of which simulate "
     "the pressure of a real interview or provide objective, personalised feedback on their performance.")

body("MockMate is a web-based AI interview practice platform that addresses this gap. It allows students "
     "to practise mock interviews, take part in AI-moderated group discussions, and attempt timed quiz "
     "assessments. Answers are transcribed with speech recognition, evaluated using generative AI and "
     "deterministic rules, and presented as scorecards with specific strengths, improvements, and "
     "suggestions. A recently added Dynamic AI Quiz Engine extends the platform beyond interviews into "
     "configurable aptitude, programming, and technical assessments.")

subheading("1.2 Background of the Project")
body("Placement preparation in Indian engineering colleges typically follows a repetitive cycle: students "
     "collect frequently asked questions from seniors, practise answers in front of a mirror, and appear "
     "for placement drives with limited awareness of how their responses are received. Colleges often "
     "conduct a few mock interviews, but these are resource-intensive and cannot be repeated for every "
     "student. There is a need for a system that a student can use independently, at any time, with "
     "feedback that is consistent and specific.")

body("Advances in large language models and automatic speech recognition have made it possible to "
     "automate parts of this feedback loop. A candidate's spoken answer can be transcribed, compared "
     "against a model answer or rubric, and scored for relevance, clarity, and structure. MockMate brings "
     "these capabilities together in a single platform designed around the placement-preparation context.")

subheading("1.3 Problem Statement")
body("Students preparing for interviews face several practical problems:")
bullet("Traditional question banks are static and do not adapt to a student's resume, domain, or performance level.")
bullet("Few opportunities exist for repeated, timed practice under conditions that resemble a real interview.")
bullet("Feedback from peers or seniors is subjective, inconsistent, and often unavailable on demand.")
bullet("Candidates cannot easily identify which areas — content, speaking pace, or body language — need improvement.")
bullet("Technical assessment is often limited to multiple-choice questions, with no way to evaluate coding or written answers safely.")

body("MockMate was developed to address these problems by providing a repeatable, AI-assisted practice "
     "environment with objective evaluation and progress tracking.")

subheading("1.4 Motivation and Rationale")
body("The motivation for this project comes from the gap between what students know and how well they can "
     "communicate it in an interview. Technical knowledge alone is not sufficient; candidates must structure "
     "their answers, manage their speaking pace, and present themselves confidently. Existing online "
     "resources rarely combine question generation, speech transcription, answer evaluation, and progress "
     "tracking in one place. MockMate was built to fill that gap with a practical, working prototype "
     "that students can use without requiring interviewers or expensive infrastructure.")

subheading("1.5 Existing System")
body("The current repository shows that MockMate evolved from an earlier codebase. The previous system "
     "used a Flask-based backend, HTML/CSS/JavaScript interfaces, and AI integrations for interview "
     "question generation and answer evaluation. Data was persisted in a database, and students could "
     "view their interview history and scores. That version established the core idea of AI-assisted "
     "mock interviews but had limitations in question variety, evaluation depth, and extensibility.")

subheading("1.6 Limitations of Existing Systems")
body("Existing interview-preparation platforms and the earlier version of MockMate share common limitations:")
bullet("Static question sets that repeat across students and become predictable.")
bullet("Evaluation that relies on keywords or simple heuristics rather than rubric-based reasoning.")
bullet("No safe mechanism to execute and grade student code.")
bullet("Limited personalisation — questions do not reflect a student's resume or weak areas.")
bullet("No persistent record of quiz attempts with section-level breakdowns and analytics.")

subheading("1.7 Proposed System – MockMate")
body("MockMate is a full-stack web application that provides AI-assisted interview and quiz practice. "
     "The backend is built with FastAPI and SQLAlchemy, supporting both SQLite (development) and MySQL "
     "(production). The frontend is a React 19 application bundled with Vite. Authentication uses bcrypt "
     "password hashing and HS256 JWT tokens. Google Gemini generates questions and evaluates answers; "
     "OpenAI Whisper transcribes speech; YOLOv8 and OpenCV analyse camera frames for presence signals. "
     "A Dynamic AI Quiz Engine generates assessments across three categories, and coding answers are "
     "evaluated in an isolated Docker or HTTP sandbox.")

subheading("1.8 Project Objectives")
bullet("To build a web platform where students can practise mock interviews, group discussions, and timed quizzes.")
bullet("To generate domain-specific, personalised questions using generative AI and a curated fallback bank.")
bullet("To transcribe spoken answers using speech recognition and evaluate them with AI rubrics and deterministic rules.")
bullet("To evaluate coding answers in an isolated sandbox without executing student code in the API process.")
bullet("To persist attempts, results, and evaluation metadata, and provide students with review, history, and analytics.")
bullet("To ensure security through JWT authentication, ownership checks, input validation, and rate limiting.")

subheading("1.9 Research Questions")
bullet("How can generative AI be used to generate and validate interview and quiz questions without fabricating marks?")
bullet("How can spoken answers be transcribed and scored objectively alongside non-verbal presence signals?")
bullet("How can coding answers be evaluated safely without exposing the server to untrusted code execution?")
bullet("How can a hybrid evaluation engine combine deterministic, AI-based, and sandbox-based grading fairly?")

subheading("1.10 Scope of the Project")
body("The project covers:")
bullet("Student registration, login, and profile management with JWT sessions.")
bullet("Resume upload and analysis using Gemini to extract skills, projects, and experience.")
bullet("AI mock interviews with domain-specific questions, Whisper transcription, and vision-based presence analysis.")
bullet("AI group discussions with four agent personalities and TTS audio.")
bullet("Timed quiz assessments in aptitude, programming, and technical domains with MCQ, numerical, short-answer, and coding formats.")
bullet("Result scorecards, per-question review, history, and student-scoped analytics.")
bullet("Additive database migrations and rate-limited quiz generation.")

body("The project does not include production deployment, mobile applications, or proctoring beyond "
     "tab-integrity tracking. AI-dependent features (question generation, short-answer grading, coding "
     "evaluation) degrade gracefully to a curated bank or report unavailability when API keys or sandbox "
     "providers are not configured.")

subheading("1.11 Definition of Important Terms")
make_table(
    ["Term", "Definition"],
    [
        ["MockMate", "An AI-based interview practice platform for students and job seekers."],
        ["Gemini", "Google's generative AI model used for question generation, answer evaluation, and resume parsing."],
        ["Whisper", "OpenAI's automatic speech-recognition model used to transcribe spoken answers."],
        ["YOLOv8", "A computer-vision model used for face, gaze, and presence detection during interviews."],
        ["JWT", "JSON Web Token — a stateless authentication token issued by the backend after login."],
        ["Hybrid Evaluation", "A grading approach that uses deterministic rules for MCQ/numerical answers, AI rubrics for short answers, and a sandbox for coding answers."],
        ["Sandbox", "An isolated execution environment (Docker container or HTTP service) that runs student code without network or filesystem access to the host."],
        ["Additive Migration", "A schema change that adds columns or tables without dropping or modifying existing data."],
    ],
    widths=[5.0, 12.0], font_size=10
)

subheading("1.12 Organization of the Report")
body("Chapter 2 presents the literature survey and background. Chapter 3 covers requirement analysis and "
     "system design, including architecture, diagrams, and database design. Chapter 4 details the "
     "implementation of each module with code snippets and testing. Chapter 5 summarises the outcomes, "
     "limitations, and future scope. Appendices provide API endpoints, database schema, selected code, "
     "and testing results.")

doc.save(OUT)
print("Part 3 complete: Chapter 1 added.")
