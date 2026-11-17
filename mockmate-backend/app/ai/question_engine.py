"""
Question engine — builds the interview for one session (1 to 15 questions).

Gemini writes questions for the student's own field, programme, difficulty
and resume. Each field has a syllabus below so the questions test the real
subject knowledge a campus interviewer in that field would ask about.

Without Gemini (no API key, quota, or network), questions come from the
curated bank in app/data/question_bank.json, with resume questions built
from the student's own projects and internships. If Gemini returns fewer
questions than asked for, the bank tops the interview up.
"""
import re

from . import gemini
from ..catalog import domain_by_id, load

MAX_QUESTIONS = 15

DIFFICULTY_TEXT = {
    "beginner": "beginner — fundamentals and definitions a fresher must know",
    "intermediate": "intermediate — typical campus-placement interview questions that test understanding",
    "advanced": "advanced — deeper, scenario-based questions that test application and reasoning",
}

# What a campus interviewer in each field actually asks about.
FIELD_SYLLABUS = {
    "computer-science": (
        "data structures and algorithms (with time complexity), object-oriented programming, DBMS and SQL, "
        "operating systems, computer networks, web and backend development, software engineering practices, "
        "and the student's own projects"
    ),
    "civil-engineering": (
        "structural analysis and RCC/steel design (Indian Standard codes such as IS 456 and IS 800), concrete technology, "
        "geotechnical engineering and foundations, surveying, transportation engineering, estimation and costing, "
        "construction management and site safety"
    ),
    "mechanical-engineering": (
        "thermodynamics, heat transfer, fluid mechanics, strength of materials, machine design, theory of machines, "
        "manufacturing processes, CAD/CAM and CNC, IC engines, and quality and lean manufacturing"
    ),
    "human-resources": (
        "recruitment and selection, onboarding, performance management, compensation and payroll in India, "
        "Indian labour laws (e.g. Industrial Disputes Act, POSH Act, PF and gratuity), employee relations and grievance "
        "handling, training and development, HR analytics and HR ethics"
    ),
}


def _structure(count: int, has_resume: bool) -> str:
    """How the interview should be balanced for `count` questions."""
    if count <= 3:
        mix = "1 introduction, then technical questions" + (", one of them about the resume" if has_resume else "")
    else:
        resume_part = f"about {max(1, count // 3)} questions about the student's resume projects and experience, " if has_resume else ""
        mix = (
            f"1 introduction question first, {resume_part}mostly technical questions from the field syllabus, "
            "1–2 situational questions set in a real workplace in this field, 1 behavioural question"
            + (", and 1 closing question last" if count >= 6 else "")
        )
    return mix


def _prompt(domain: dict, programme: str, difficulty: str, basis: str, count: int, resume: dict | None, instructions: str) -> str:
    has_resume = basis == "resume" and bool(resume)
    resume_part = f"The student's resume profile (JSON): {resume}" if has_resume else "Do not ask resume-based questions."
    return f"""You are an experienced campus-placement interviewer in India, interviewing a final-year {programme or domain['name']} student
for a {domain['name']} role.

Write EXACTLY {count} interview questions.
- Field syllabus to draw from: {FIELD_SYLLABUS.get(domain['id'], ', '.join(domain['focusAreas']))}.
- Every technical question must test real {domain['name']} knowledge — never generic programming questions for
  non-computer-science fields, and never questions from another field.
- Difficulty: {DIFFICULTY_TEXT.get(difficulty, difficulty)}.
- Balance: {_structure(count, has_resume)}.
- {resume_part}
- Each question is one or two clear sentences that a student can answer aloud in 1–2 minutes. No numbering,
  no multiple choice, no repeated topics.
- Extra instructions from the student (follow them if relevant): {instructions or 'none'}.

Return JSON only:
{{"questions": [{{"text": "...", "category": "Introduction|Technical|Resume-based|Situational|Behavioural|Closing",
"basis": "resume|domain", "tip": "one short, specific answering tip"}}]}}"""


def _normalise(text: str) -> str:
    return re.sub(r"[^a-z0-9 ]", "", text.lower()).strip()


def _resume_questions(resume: dict | None) -> list[dict]:
    if not resume:
        return []
    questions = []
    for index, project in enumerate((resume.get("projects") or [])[:2]):
        questions.append({
            "id": f"resume-project-{index + 1}",
            "text": f"Your resume mentions “{project['name']}”. Walk me through it — what was your role, and what would you improve?",
            "category": "Resume-based",
            "basis": "resume",
            "tip": "Explain the problem, your contribution and one measurable outcome.",
        })
    for index, job in enumerate((resume.get("experience") or [])[:1]):
        questions.append({
            "id": f"resume-experience-{index + 1}",
            "text": f"Tell me about your time as {job['role']}. What is one thing you learned there?",
            "category": "Resume-based",
            "basis": "resume",
            "tip": "Use a specific situation and the result.",
        })
    return questions


def _fallback(domain_id: str, basis: str, count: int, resume: dict | None) -> list[dict]:
    """A balanced interview from the curated bank: intro, resume, core, behavioural, closing."""
    bank = load("question_bank")
    core = bank["domains"].get(domain_id) or bank["domains"]["computer-science"]
    common = bank["common"]
    personal = _resume_questions(resume) if basis == "resume" else []

    behavioural = common["behavioural"][: 1 if count >= 4 else 0] + common["behavioural"][1 : 1 + max(0, (count - 10) // 2)]
    closing = common["closing"] if count >= 6 else []
    opening = common["intro"][:1]

    room = max(0, count - len(opening) - len(behavioural) - len(closing))
    personal = personal[: max(1, room // 3)] if personal else []
    middle = personal + core[: max(0, room - len(personal))]
    questions = opening + middle + behavioural + closing
    if len(questions) < count:  # very large requests: use the rest of the bank
        extra = [q for q in core + common["behavioural"] if q not in questions]
        questions += extra[: count - len(questions)]
    return [dict(q) for q in questions[:count]]


def generate(
    domain_id: str,
    difficulty: str,
    basis: str,
    count: int,
    resume: dict | None,
    instructions: str = "",
    programme: str = "",
) -> list[dict]:
    """Returns `count` questions: [{id, text, category, basis, tip}]."""
    count = max(1, min(int(count), MAX_QUESTIONS))
    domain = domain_by_id(domain_id)
    data = gemini.generate_json(_prompt(domain, programme, difficulty, basis, count, resume, instructions), temperature=0.7)
    raw = data.get("questions") if isinstance(data, dict) else None

    questions, seen = [], set()
    for item in raw if isinstance(raw, list) else []:
        if not isinstance(item, dict) or not str(item.get("text", "")).strip():
            continue
        key = _normalise(item["text"])
        if key in seen:
            continue
        seen.add(key)
        questions.append({
            "id": f"q{len(questions) + 1}",
            "text": str(item["text"]).strip(),
            "category": str(item.get("category") or "Technical"),
            "basis": "resume" if item.get("basis") == "resume" and basis == "resume" else "domain",
            "tip": str(item.get("tip") or "Answer in a clear structure: point, reason, example."),
        })
        if len(questions) == count:
            break

    if len(questions) < count:  # no Gemini, or it returned too few: top up from the bank
        for q in _fallback(domain_id, basis, count, resume):
            if len(questions) == count:
                break
            if _normalise(q["text"]) not in seen:
                seen.add(_normalise(q["text"]))
                questions.append(q)
    return questions
