"""Part 2: Front matter (title page, certificate, declaration, acknowledgements, TOC, LOF, LOT, abstract)."""
exec(open("build_part1.py").read())

# =====================================================================
# TITLE PAGE (replaces template's first page content)
# =====================================================================
# Clear existing template paragraphs up to certificate section, then rebuild title page.
# We'll keep the template structure but replace text. Simpler: delete all paragraphs
# and tables, then build fresh front matter.

# Remove all existing content (paragraphs and tables) from the template
for element in doc.element.body:
    if element.tag in (qn("w:p"), qn("w:tbl")):
        doc.element.body.remove(element)

spacer(30)

# University name
para("NAVRACHANA UNIVERSITY, VADODARA", size=15, bold=True, color=PRIMARY,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_after=2)
para("School of Engineering and Technology", size=13, bold=False, color=DARK,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_after=2)
para("Department of Computer Science and Engineering", size=13, bold=False, color=DARK,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_after=12)
para("Bachelor of Technology (Computer Science and Engineering)", size=12,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_after=30)

spacer(10)

# Title
para("MockMate – An AI-Based Interview Practice Platform", size=18, bold=True,
     color=PRIMARY, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=6)
para("A Project Report Submitted in Partial Fulfillment of the Requirements",
     size=12, italic=True, color=DARK, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=2)
para("for the Degree of Bachelor of Technology (CSE)", size=12,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_after=30)

spacer(10)

# By / Guided by table (mirrors template layout)
t = make_table(
    ["By", "Guided by"],
    [["[STUDENT NAME]\nEnrollment No: [ENROLLMENT NUMBER]",
      "[GUIDE NAME]\nAssistant Professor\nDepartment of Computer Science and Engineering\nSchool of Engineering and Technology\nNavrachana University, Vadodara"]],
    widths=[8.5, 8.5], font_size=11
)
spacer(10)

# Co-guide row
t2 = make_table(
    ["Co-Guided by"],
    [["[CO-GUIDE NAME]\nDesignation\nSchool of Engineering and Technology\nNavrachana University, Vadodara"]],
    widths=[17], font_size=11
)
spacer(20)

para("November 2026", size=12, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=0)

page_break()

# =====================================================================
# CERTIFICATE
# =====================================================================
para("CERTIFICATE", size=16, bold=True, color=PRIMARY,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_before=10, space_after=14)

body("It is certified that the work contained in the project report titled \u201cMockMate – An AI-Based "
     "Interview Practice Platform,\u201d by [STUDENT NAME], has been carried out under my/our supervision "
     "and that this work has not been submitted elsewhere for a degree.")

spacer(14)

# Signature block table (from template)
t3 = make_table(
    ["Name of the Guide", "Name of the Co-Guide"],
    [["[GUIDE NAME]\nAssistant Professor\nComputer Science and Engineering\nSchool of Engineering and Technology\nNavrachana University, Vadodara",
      "[CO-GUIDE NAME]\nDesignation\nOrganization\nNavrachana University, Vadodara"]],
    widths=[8.5, 8.5], font_size=10
)
spacer(10)

t4 = make_table(
    ["Prof. Ninad Bhavsar", "Dr. Ashish Jani"],
    [["Program Chair\nComputer Science and Engineering\nSchool of Engineering and Technology\nNavrachana University, Vadodara",
      "Professor and Head\nSchool of Engineering and Technology\nNavrachana University, Vadodara"]],
    widths=[8.5, 8.5], font_size=10
)

page_break()

# =====================================================================
# DECLARATION
# =====================================================================
para("Declaration", size=16, bold=True, color=PRIMARY,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_before=10, space_after=14)

body("I declare that this written submission represents my ideas in my own words and where others\u2019 "
     "ideas or words have been included, I have adequately cited and referenced the original sources. "
     "I also declare that I have adhered to all principles of academic honesty and integrity and have "
     "not misrepresented or fabricated or falsified any idea/data/fact/source in my submission. I "
     "understand that any violation of the above will be cause for disciplinary action by the Institute "
     "and can also evoke penal action from the sources which have thus not been properly cited or from "
     "whom proper permission has not been taken when needed.")

spacer(24)
para("Date: _______________", size=12, align=WD_ALIGN_PARAGRAPH.LEFT, space_after=10)
para("Place: Vadodara", size=12, align=WD_ALIGN_PARAGRAPH.LEFT, space_after=10)
para("Signature of the Student: _______________", size=12, align=WD_ALIGN_PARAGRAPH.LEFT, space_after=0)

page_break()

# =====================================================================
# ACKNOWLEDGEMENTS
# =====================================================================
para("Acknowledgements", size=16, bold=True, color=PRIMARY,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_before=10, space_after=14)

body("I express my sincere gratitude to my project guide, [GUIDE NAME], for the continuous guidance, "
     "encouragement, and valuable suggestions throughout the development of MockMate. Their insight "
     "into software architecture and AI integration helped shape this project into a complete, working "
     "platform.")

body("I also thank [CO-GUIDE NAME] and the faculty of the Department of Computer Science and "
     "Engineering at Navrachana University, Vadodara, for their support and for providing the academic "
     "environment necessary to carry out this work.")

body("Special thanks to my peers and family for their patience and encouragement during the development "
     "and testing phases of this project.")

body("Finally, I acknowledge the creators of the open-source tools and libraries used in this project, "
     "including FastAPI, React, Google Gemini, Whisper, YOLO, and Recharts, whose documentation and "
     "community support made this implementation possible.")

page_break()

# =====================================================================
# TABLE OF CONTENTS (field-based, auto-generated by Word on open)
# =====================================================================
para("Table of Contents", size=16, bold=True, color=PRIMARY,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_before=10, space_after=14)

# Insert a TOC field that Word populates when the document is opened / fields updated.
toc_para = doc.add_paragraph()
toc_para.alignment = WD_ALIGN_PARAGRAPH.LEFT
run = toc_para.add_run()
fldChar1 = OxmlElement("w:fldChar"); fldChar1.set(qn("w:fldCharType"), "begin")
instrText = OxmlElement("w:instrText"); instrText.set(qn("xml:space"), "preserve")
instrText.text = 'TOC \\o "1-2" \\h \\z \\u'
fldChar2 = OxmlElement("w:fldChar"); fldChar2.set(qn("w:fldCharType"), "separate")
t = OxmlElement("w:t"); t.text = "Right-click and select \"Update Field\" to generate the Table of Contents."
fldChar3 = OxmlElement("w:fldChar"); fldChar3.set(qn("w:fldCharType"), "end")
run._element.append(fldChar1)
run._element.append(instrText)
run._element.append(fldChar2)
run._element.append(t)
run._element.append(fldChar3)

spacer(10)
para("(Page numbers will be generated automatically when the field is updated in Microsoft Word.)",
     size=10, italic=True, color=PRIMARY, align=WD_ALIGN_PARAGRAPH.CENTER)

page_break()

# =====================================================================
# LIST OF FIGURES
# =====================================================================
para("List of Figures", size=16, bold=True, color=PRIMARY,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_before=10, space_after=14)

lof_entries = [
    ("Figure 3.1", "Overall System Architecture of MockMate"),
    ("Figure 3.2", "User Use-Case Diagram"),
    ("Figure 3.3", "Level 0 Data Flow Diagram (Context Diagram)"),
    ("Figure 3.4", "Level 1 Data Flow Diagram — Quiz Generation and Evaluation"),
    ("Figure 3.5", "Database Entity-Relationship Diagram"),
    ("Figure 3.6", "Interview Practice Workflow"),
    ("Figure 3.7", "Hybrid Quiz Evaluation Workflow"),
    ("Figure 3.8", "Coding Evaluation and Sandbox Workflow"),
    ("Figure 3.9", "Quiz Generation Workflow (Gemini + Fallback Bank)"),
]
for num, title in lof_entries:
    p = doc.add_paragraph()
    p.paragraph_format.tab_stops.add_tab_stop(Cm(15.0), WD_ALIGN_PARAGRAPH.RIGHT)
    p.paragraph_format.space_after = Pt(6)
    r1 = p.add_run(f"{num}")
    set_font(r1, size=12)
    r2 = p.add_run("\t")
    r3 = p.add_run(title)
    set_font(r3, size=12)
    r4 = p.add_run("\t\t\tPage")
    set_font(r4, size=12)

page_break()

# =====================================================================
# LIST OF TABLES
# =====================================================================
para("List of Tables", size=16, bold=True, color=PRIMARY,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_before=10, space_after=14)

lot_entries = [
    ("Table 2.1", "Comparison of Interview Preparation Platforms"),
    ("Table 3.1", "Functional Requirements"),
    ("Table 3.2", "Non-Functional Requirements"),
    ("Table 3.3", "Hardware Requirements"),
    ("Table 3.4", "Software Requirements"),
    ("Table 3.5", "Quiz API Endpoints"),
    ("Table 3.6", "Quiz Attempt Model Fields"),
    ("Table 3.7", "Result Model Fields"),
    ("Table 4.1", "Technology Stack"),
    ("Table 4.2", "Quiz Question Formats and Evaluators"),
    ("Table 4.3", "Hybrid Evaluation Statuses"),
    ("Table 4.4", "Sandbox Configuration and Isolation Measures"),
    ("Table 4.5", "Backend Test Results"),
    ("Table E.1", "Test Summary — Quiz Engine"),
]
for num, title in lot_entries:
    p = doc.add_paragraph()
    p.paragraph_format.tab_stops.add_tab_stop(Cm(15.0), WD_ALIGN_PARAGRAPH.RIGHT)
    p.paragraph_format.space_after = Pt(6)
    r1 = p.add_run(f"{num}")
    set_font(r1, size=12)
    r2 = p.add_run("\t")
    r3 = p.add_run(title)
    set_font(r3, size=12)
    r4 = p.add_run("\t\t\tPage")
    set_font(r4, size=12)

page_break()

# =====================================================================
# ABSTRACT
# =====================================================================
para("Abstract", size=16, bold=True, color=PRIMARY,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_before=10, space_after=14)

body("MockMate is an AI-based interview practice platform developed to help students and job seekers "
     "prepare for campus placements and technical interviews. Traditional interview preparation relies on "
     "static question banks, generic feedback, and limited opportunities for timed practice. MockMate "
     "addresses these limitations by combining AI-generated questions, speech transcription, automated "
     "answer evaluation, and performance analytics into a single web application.")

body("The platform offers three practice modes: AI mock interviews, AI group discussions, and timed "
     "quiz assessments. Mock interviews use Google Gemini to generate domain-specific questions, OpenAI "
     "Whisper to transcribe spoken answers, and YOLO with OpenCV to analyse candidate presence through "
     "camera frames. A 100-point scoring model evaluates content, delivery, and presence, producing a "
     "scorecard with strengths, improvements, and suggestions.")

body("The recently developed Dynamic AI Quiz Engine generates assessments in Aptitude, Programming, "
     "and Technical categories. Questions are produced by Gemini, validated structurally, deduplicated, "
     "and independently verified by a second AI pass. A hybrid evaluation engine grades multiple-choice "
     "and numerical answers deterministically, short answers using a Gemini rubric, and coding answers "
     "in an isolated Docker or HTTP sandbox. Evaluation results are persisted in a relational database "
     "with additive schema migrations, and students can review their attempts and track progress through "
     "analytics charts.")

body("The system is built with React 19 and Vite on the frontend, and FastAPI with SQLAlchemy on the "
     "backend, using SQLite for local development and MySQL for production. Authentication uses bcrypt "
     "password hashing and HS256 JWT tokens. The backend test suite passes 58 tests, including 28 tests "
     "covering the quiz engine. Where AI services are not configured, the platform falls back to a "
     "curated question bank and clearly reports unavailable graders instead of inventing marks.")

body("Keywords: AI-based interview practice, Google Gemini, Whisper speech-to-text, automated "
     "assessment, coding sandbox, hybrid evaluation, mock interview, placement preparation.")

doc.save(OUTPUT_PATH)
print("Part 2 complete: front matter saved. Paragraph count:", len(doc.paragraphs))
