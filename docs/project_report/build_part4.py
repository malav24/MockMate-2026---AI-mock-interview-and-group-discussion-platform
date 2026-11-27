"""Part 4: Chapter 2 - Literature Survey and Background."""
exec(open("build_part1.py").read())

OUT = r"D:\Mockmate\MockMate-2026---AI-mock-interview-and-group-discussion-platform\docs\project_report\MockMate_Project_Report.docx"
doc = Document(OUT)

# =====================================================================
# CHAPTER 2
# =====================================================================
page_break()
heading("Chapter 2: Literature Survey and Background", level=1)

subheading("2.1 Introduction")
body("This chapter surveys existing research and technology relevant to MockMate. It covers traditional "
     "interview-preparation systems, the role of artificial intelligence in recruitment, large language "
     "models such as Google Gemini, automatic speech recognition with OpenAI Whisper, AI-based question "
     "generation, automated assessment, coding-assessment sandboxes, and a comparison of existing "
     "platforms. The purpose is to establish what has already been done, where gaps remain, and how "
     "MockMate positions itself within this landscape.")

subheading("2.2 Traditional Interview Preparation Systems")
body("Traditional preparation for campus placements and technical interviews relies on solved question "
     "books, previous-year placement papers, peer discussions, and college-organised mock interviews. "
     "These resources are valuable but static: the same questions circulate across batches, feedback is "
     "subjective and inconsistent, and practice sessions cannot be scheduled on demand. A student who "
     "performs poorly in one mock interview has no objective record of what went wrong or how much they "
     "have improved over time. These systems also do not scale to large cohorts, because each mock "
     "interview requires a human interviewer.")

subheading("2.3 AI in Recruitment and Interview Preparation")
body("Artificial intelligence is increasingly used in recruitment for resume screening, candidate "
     "matching, and interview scheduling. AI-based interview platforms can generate questions, transcribe "
     "responses, and score them consistently, which addresses the subjectivity and scalability problems "
     "of human-led mock interviews. However, many recruitment-focused AI tools are designed for employer "
     "screening rather than candidate practice, and they rarely give the candidate transparent feedback "
     "they can use to improve. MockMate takes the opposite stance: it is a learner-centred platform where "
     "the student controls the practice session and receives detailed, criterion-level feedback.")

subheading("2.4 Large Language Models and Generative AI")
body("Large language models (LLMs) can generate human-readable text across domains, making them suitable "
     "for creating interview questions and evaluating answers. Google Gemini is a family of multimodal "
     "models that can process text and return structured JSON responses, which MockMate uses for question "
     "generation, resume parsing, and answer evaluation. LLMs are not perfectly reliable — they can "
     "produce incorrect or ambiguous questions — so MockMate validates every generated question "
     "structurally and uses a second LLM pass to verify answer keys before presenting them to students. "
     "When an LLM is unavailable, the system falls back to a curated question bank rather than fabricating "
     "questions or marks.")

subheading("2.5 Google Gemini and AI-Based Evaluation")
body("Gemini is used in MockMate for three tasks: generating quiz questions, parsing resumes into "
     "structured profiles, and grading short written answers against a rubric. The evaluation prompt "
     "instructs the model to grade each rubric criterion independently and return a JSON object with "
     "scores and feedback. This keeps the evaluation transparent and traceable: each criterion has a "
     "maximum point value, and the student's score is the sum of criterion scores. The model's output is "
     "validated before being applied, so a malformed response causes the question to be marked as not "
     "evaluated rather than awarded a guessed mark.")

subheading("2.6 Automatic Speech Recognition")
body("Automatic speech recognition (ASR) converts spoken language into text. OpenAI Whisper is a "
     "speech-recognition model trained on multilingual, multi-task data, and it is robust to different "
     "speaking speeds and accents. In MockMate, students record their interview answers as audio, and "
     "Whisper transcribes them. The backend also measures delivery metrics such as duration, word count, "
     "pace (words per minute), filler-word count, and clarity from the speech model's confidence. These "
     "metrics feed into the Delivery component of the 100-point scorecard.")

subheading("2.7 OpenAI Whisper and Speech Transcription")
body("Whisper is integrated through the backend's speech service. It supports multiple model sizes "
     "(tiny, base, small, medium) and can run on CPU or CUDA. If Whisper is unavailable, Google Speech-to-Text "
     "is used as a fallback. The transcribed text, together with the delivery metrics, is stored in the "
     "answers table so that the scoring engine can evaluate both what the student said and how they said "
     "it. This design keeps transcription separate from evaluation, so either component can be replaced "
     "without affecting the other.")

subheading("2.8 AI-Based Question Generation")
body("AI-based question generation uses a language model to produce questions from a syllabus or prompt. "
     "In MockMate, interview questions are generated from a field syllabus (computer science, civil "
     "engineering, mechanical engineering, or human resources) and optionally from the student's resume. "
     "Quiz questions are generated from a plan that specifies the number of questions per category and "
     "format. Generated questions are validated: MCQs must have 2–6 distinct options and a valid correct "
     "index; numerical answers must be finite numbers; short answers need a model answer and rubric; "
     "coding questions need at least two test cases. Invalid questions are dropped, and the batch is "
     "retried with the errors included in the prompt.")

subheading("2.9 Automated Assessment and Evaluation")
body("Automated assessment scores answers without human intervention. Multiple-choice and numerical "
     "questions can be graded deterministically: an exact match for MCQs, and normalisation plus tolerance "
     "for numerical answers (handling commas, currency symbols, percentages, and fractions). Short written "
     "answers are harder to grade deterministically, so MockMate uses a Gemini rubric where each criterion "
     "is scored independently. Coding answers require execution, which is handled by an isolated sandbox. "
     "Questions that cannot be evaluated are marked as not_evaluated and excluded from the percentage "
     "score, so no marks are fabricated.")

subheading("2.10 Coding Assessment and Execution Sandboxes")
body("Coding assessments require executing untrusted student code, which is a security risk if done in "
     "the application process. MockMate uses two sandbox adapters. The Docker adapter runs each test case "
     "in a throwaway container with no network access, a read-only root filesystem, a memory cap of 256 MB, "
     "a CPU cap of 0.5, a process limit of 64, and a 10-second timeout per test. The HTTP adapter forwards "
     "the code to an external sandbox service. If neither adapter is configured, coding questions are "
     "reported as not evaluated rather than run unsafely. Supported languages are Python, Java, C, C++, "
     "and JavaScript.")

subheading("2.11 Existing Platforms and Comparative Analysis")
body("Several platforms support interview or coding practice, but few combine interview practice, group "
     "discussion, and quiz assessment with speech transcription and rubric-based evaluation in one "
     "learner-controlled system. Table 2.1 compares representative categories of existing systems with "
     "MockMate.")

table_caption("Comparison of interview preparation platforms", label="Table")
make_table(
    ["Platform / System", "Main Functionality", "Advantages", "Limitations", "How MockMate Addresses the Gap"],
    [
        ["Static question banks / solved papers",
         "Collections of frequently asked interview questions with answers",
         "Inexpensive; widely available; covers common topics",
         "Static and predictable; no personalised feedback; no timed practice",
         "Generates fresh questions per attempt using Gemini; falls back to a curated bank only when AI is unavailable"],
        ["Mock interview services with human interviewers",
         "Live mock interviews conducted by professionals or peers",
         "Realistic pressure; detailed human feedback",
         "Expensive; not repeatable on demand; feedback is subjective and inconsistent",
         "Unlimited repeatable practice; objective, rubric-based scoring; consistent feedback across attempts"],
        ["Coding-assessment platforms",
         "Online judges that execute student code against test cases",
         "Objective coding scores; supports multiple languages",
         "Focused on coding only; no interview or speech practice; no resume personalisation",
         "Combines coding assessment with interviews and quizzes; resume-based question filtering; isolated sandbox execution"],
        ["AI recruitment screening tools",
         "Resume screening and candidate scoring for employers",
         "Scalable screening; consistent evaluation",
         "Designed for employers, not candidates; feedback is not transparent to the student",
         "Learner-centred design; students control practice sessions and receive criterion-level feedback"],
    ],
    widths=[3.2, 3.2, 2.6, 3.2, 4.8], font_size=9
)

subheading("2.12 Research Gap")
body("Existing systems tend to specialise in one activity: coding assessment, interview practice, or "
     "resume screening. Few platforms combine all three with speech transcription, vision-based presence "
     "analysis, and a hybrid evaluation engine that never fabricates marks. Moreover, many systems assume "
     "that AI services are always available. MockMate's design explicitly handles the absence of AI keys "
     "or sandbox providers by falling back to a curated bank and clearly reporting unavailability. This "
     "makes it suitable for college labs and students who may not have access to paid AI APIs.")

subheading("2.13 Summary")
body("The literature survey shows that AI can improve interview preparation through consistent, "
     "scalable, and personalised practice. Large language models generate questions and evaluate answers, "
     "speech recognition transcribes spoken responses, and sandboxes enable safe code execution. MockMate "
     "integrates these technologies into a single platform with graceful degradation, ownership-based "
     "security, and persistent progress tracking. The next chapter analyses the requirements and designs "
     "the system architecture.")

doc.save(OUT)
print("Part 4 complete: Chapter 2 added.")
