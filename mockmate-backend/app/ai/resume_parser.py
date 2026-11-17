"""
Resume parser — extracts text from a PDF or DOCX and turns it into a
structured profile (headline, skills, projects, experience, education and
suggested interview focus).

Gemini does the structuring; a keyword-based parser is the fallback.
"""
import io
import re

from . import gemini
from ..catalog import domain_by_id

ALLOWED_EXTENSIONS = {".pdf", ".docx"}

# Fallback keyword lists (lower case) per category.
KNOWN_TOOLS = [  # written the way they should be displayed
    "Python", "Java", "JavaScript", "React", "Node.js", "SQL", "MySQL", "MongoDB", "C++", "HTML", "CSS",
    "Git", "Docker", "AWS", "Excel", "Power BI", "Tableau", "AutoCAD", "STAAD.Pro", "Revit", "MS Project",
    "SolidWorks", "CATIA", "ANSYS", "MATLAB", "Figma", "FastAPI", "Flask", "Django", "TensorFlow", "PyTorch",
    "SAP", "Workday", "MS Office",
]
DOMAIN_SKILLS = {
    "computer-science": ["data structures", "algorithms", "dbms", "operating systems", "computer networks",
                         "machine learning", "web development", "object oriented programming", "cloud"],
    "civil-engineering": ["structural analysis", "concrete technology", "surveying", "estimation", "costing",
                          "geotechnical", "transportation", "construction management", "site supervision"],
    "mechanical-engineering": ["thermodynamics", "manufacturing", "machine design", "cad", "fluid mechanics",
                               "heat transfer", "production", "quality control", "cnc"],
    "human-resources": ["recruitment", "onboarding", "employee relations", "payroll", "performance management",
                        "training", "hr policies", "labour law", "talent acquisition"],
}
SOFT_SKILLS = ["leadership", "teamwork", "communication", "problem solving", "time management",
               "presentation", "coordination", "report writing", "negotiation"]


class ResumeError(ValueError):
    pass


def extract_text(file_name: str, data: bytes) -> str:
    extension = "." + file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    if extension not in ALLOWED_EXTENSIONS:
        raise ResumeError("Please upload a PDF or DOCX file.")
    try:
        if extension == ".pdf":
            from pypdf import PdfReader

            text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(data)).pages)
        else:
            from docx import Document

            document = Document(io.BytesIO(data))
            parts = [p.text for p in document.paragraphs]
            for table in document.tables:
                parts += [cell.text for row in table.rows for cell in row.cells]
            text = "\n".join(parts)
    except Exception as error:
        raise ResumeError("This file could not be read. Please upload a valid PDF or DOCX.") from error

    text = re.sub(r"[ \t]+", " ", text).strip()
    if len(text) < 80:
        raise ResumeError("We couldn't find readable text. Scanned resumes are not supported — export a text PDF.")
    return text


def _prompt(text: str, domain_name: str) -> str:
    return f"""You are a placement-preparation assistant. Read this student's resume and return JSON only:
{{
  "headline": "one line, e.g. 'Final-year Civil Engineering student · site & structural focus'",
  "summary": "2-3 sentence professional summary in third person",
  "skills": {{"technical": [..max 6], "tools": [..max 6], "soft": [..max 4]}},
  "projects": [{{"name": "...", "description": "one sentence", "stack": ["..."]}}],
  "experience": [{{"role": "...", "organisation": "...", "period": "..."}}],
  "education": "degree, institution (years)",
  "suggestedFocus": ["3 specific things the student should prepare for an interview, based on the resume"]
}}
The student's interview domain is {domain_name}. Use only facts from the resume; use [] when absent.

RESUME:
{text[:12000]}"""


def _find(items: list[str], text_lower: str) -> list[str]:
    """Items that appear in the text, in their display spelling."""
    found = []
    for item in items:
        if re.search(rf"(?<![a-z0-9]){re.escape(item.lower())}(?![a-z0-9])", text_lower):
            found.append(item if item[0].isupper() else item.capitalize())
    return found


def _fallback_analysis(text: str, domain: dict) -> dict:
    lower = text.lower()
    lines = [line.strip(" •-–\t") for line in text.splitlines() if line.strip()]

    projects, in_projects = [], False
    for line in lines:
        heading = line.lower()
        if re.match(r"^(academic |key |major |personal )?projects?\b", heading):
            in_projects = True
            continue
        if in_projects and re.match(r"^(experience|internships?|education|skills|certifications?|achievements)\b", heading):
            break
        if in_projects and 3 <= len(line.split()) <= 14 and len(projects) < 3:
            projects.append({"name": line.rstrip(":."), "description": "", "stack": []})

    experience = [
        {"role": line[:80], "organisation": "", "period": ""}
        for line in lines
        if re.search(r"\bintern(ship)?\b|\btrainee\b", line.lower())
    ][:2]
    education = next(
        (line for line in lines if re.search(r"b\.?\s?tech|b\.?e\.?\b|bca|mba|bba|m\.?sc|university|college", line.lower())),
        "",
    )

    technical = _find(DOMAIN_SKILLS.get(domain["id"], []), lower)[:6]
    tools = _find(KNOWN_TOOLS, lower)[:6]
    soft = _find(SOFT_SKILLS, lower)[:4]

    focus = [f"Be ready to explain your project “{p['name']}” in detail" for p in projects[:2]]
    if technical:
        focus.append(f"Revise the fundamentals of {technical[0].lower()}")
    if experience:
        focus.append("Prepare one concrete example from your internship")
    focus.append(f"Practise common {domain['name']} interview questions")

    return {
        "headline": f"{domain['name']} student",
        "summary": " ".join(lines[1:4])[:400] if len(lines) > 3 else text[:300],
        "skills": {"technical": technical, "tools": tools, "soft": soft},
        "projects": projects,
        "experience": experience,
        "education": education[:160],
        "suggestedFocus": focus[:3],
    }


def _normalise(data: dict, fallback: dict) -> dict:
    """Guarantees every field the web app renders exists and has the right type."""
    skills = data.get("skills") if isinstance(data.get("skills"), dict) else {}
    return {
        "headline": str(data.get("headline") or fallback["headline"]),
        "summary": str(data.get("summary") or fallback["summary"]),
        "skills": {key: [str(s) for s in (skills.get(key) or [])][:6] for key in ("technical", "tools", "soft")},
        "projects": [
            {"name": str(p.get("name", "")), "description": str(p.get("description", "")),
             "stack": [str(s) for s in p.get("stack") or []]}
            for p in (data.get("projects") or []) if isinstance(p, dict) and p.get("name")
        ][:4],
        "experience": [
            {"role": str(e.get("role", "")), "organisation": str(e.get("organisation", "")), "period": str(e.get("period", ""))}
            for e in (data.get("experience") or []) if isinstance(e, dict)
        ][:3],
        "education": str(data.get("education") or fallback["education"]),
        "suggestedFocus": [str(s) for s in (data.get("suggestedFocus") or fallback["suggestedFocus"])][:3],
    }


def analyse(text: str, domain_id: str) -> dict:
    domain = domain_by_id(domain_id)
    fallback = _fallback_analysis(text, domain)
    data = gemini.generate_json(_prompt(text, domain["name"]))
    return _normalise(data, fallback) if isinstance(data, dict) else fallback
