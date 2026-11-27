"""Part 1: Document setup, styling helpers, and front matter."""
from docx import Document
from docx.shared import Pt, Cm, RGBColor, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

TEMPLATE_PATH = r"C:\Users\harsh\Downloads\Report Front Pages.docx"
OUTPUT_PATH = r"D:\Mockmate\MockMate-2026---AI-mock-interview-and-group-discussion-platform\docs\project_report\MockMate_Project_Report.docx"

# University palette
PRIMARY = RGBColor(0x08, 0x7F, 0x91)   # deep teal
SECONDARY = RGBColor(0x16, 0xBF, 0xAE) # teal-green
DARK = RGBColor(0x1A, 0x1A, 0x1A)

doc = Document(TEMPLATE_PATH)

# --------------------------------------------------------------------------- base styles
normal = doc.styles["Normal"]
normal.font.name = "Times New Roman"
normal.font.size = Pt(12)
normal.font.color.rgb = DARK
normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
pf = normal.paragraph_format
pf.line_spacing = 1.5
pf.space_after = Pt(6)
pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

# Page setup: A4
for section in doc.sections:
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin = Cm(2.5)
    section.right_margin = Cm(2.5)

# --------------------------------------------------------------------------- helpers
def set_font(run, size=12, bold=False, italic=False, color=None, name="Times New Roman"):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    if color is not None:
        run.font.color.rgb = color
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.append(rFonts)
    rFonts.set(qn("w:ascii"), name)
    rFonts.set(qn("w:hAnsi"), name)
    rFonts.set(qn("w:eastAsia"), name)
    rFonts.set(qn("w:cs"), name)

def para(text="", size=12, bold=False, italic=False, color=None, align=WD_ALIGN_PARAGRAPH.JUSTIFY,
         space_before=0, space_after=6, line=1.5, name="Times New Roman"):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = line
    if text:
        r = p.add_run(text)
        set_font(r, size=size, bold=bold, italic=italic, color=color, name=name)
    return p

def heading(text, level=1):
    if level == 1:
        p = para(text, size=16, bold=True, color=PRIMARY, align=WD_ALIGN_PARAGRAPH.LEFT,
                 space_before=18, space_after=10, line=1.2)
    elif level == 2:
        p = para(text, size=14, bold=True, color=SECONDARY, align=WD_ALIGN_PARAGRAPH.LEFT,
                 space_before=14, space_after=8, line=1.2)
    else:
        p = para(text, size=12, bold=True, color=DARK, align=WD_ALIGN_PARAGRAPH.LEFT,
                 space_before=10, space_after=6, line=1.2)
    return p

def subheading(text):
    return heading(text, level=2)

def subsubheading(text):
    return heading(text, level=3)

def body(text, space_after=6):
    return para(text, size=12, align=WD_ALIGN_PARAGRAPH.JUSTIFY, space_after=space_after)

def bullet(text, level=0):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.left_indent = Cm(0.75)
    p.paragraph_format.first_line_indent = Cm(-0.35)
    # Manual bullet character
    r_bullet = p.add_run("\u2022  ")
    set_font(r_bullet, size=12)
    r = p.add_run(text)
    set_font(r, size=12)
    return p

def page_break():
    doc.add_page_break()

def caption(text, label="Figure", size=10, color=PRIMARY):
    p = para(f"{label}: {text}", size=size, bold=True, italic=True, color=color,
             align=WD_ALIGN_PARAGRAPH.CENTER, space_before=4, space_after=10, line=1.0)
    return p

def table_caption(text, label="Table", size=10, color=SECONDARY):
    p = para(f"{label}: {text}", size=size, bold=True, italic=True, color=color,
             align=WD_ALIGN_PARAGRAPH.LEFT, space_before=6, space_after=4, line=1.0)
    return p

def shade_cell(cell, hex_color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)

def make_table(headers, rows, widths=None, header_fill="087F91", font_size=10):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.autofit = False
    hdr = t.rows[0].cells
    for i, h in enumerate(headers):
        hdr[i].text = ""
        p = hdr[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        set_font(r, size=font_size, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))
        shade_cell(hdr[i], header_fill)
    for row in rows:
        cells = t.add_row().cells
        for i, val in enumerate(row):
            cells[i].text = ""
            p = cells[i].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            r = p.add_run(str(val))
            set_font(r, size=font_size)
    if widths:
        for i, w in enumerate(widths):
            for row in t.rows:
                row.cells[i].width = Cm(w)
    return t

def spacer(pts=6):
    para("", size=6, space_after=pts)

print("Part 1 loaded: document opened, styles configured.")
print(f"Output will be saved to: {OUTPUT_PATH}")
