"""End-to-end API tests for every endpoint the web app uses."""
import io

from docx import Document
from reportlab.pdfgen import canvas

from .conftest import make_jpeg, make_wav

RESUME_TEXT = [
    "Demo Candidate — B.Tech Civil Engineering, Navrachana University (2023-2027)",
    "Final-year civil engineering student interested in structural analysis and site supervision.",
    "Skills: AutoCAD, STAAD.Pro, Excel, surveying, concrete technology, estimation, teamwork, leadership",
    "Projects",
    "Fly-ash bricks for low-cost housing",
    "G+3 residential building design using STAAD.Pro",
    "Experience",
    "Site Engineering Intern at a residential builder, Vadodara (May-Jun 2026)",
]


def make_pdf() -> bytes:
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer)
    for index, line in enumerate(RESUME_TEXT):
        pdf.drawString(40, 800 - index * 18, line)
    pdf.save()
    return buffer.getvalue()


def make_docx() -> bytes:
    document = Document()
    for line in RESUME_TEXT:
        document.add_paragraph(line)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def test_health(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert set(body["ai"]) == {"gemini", "whisper", "yolo", "opencv"}


def test_login_and_profile(client, demo_headers):
    assert client.post("/api/auth/login", json={"email": "candidate@mockmate.app", "password": "wrong"}).status_code == 401
    me = client.get("/api/users/me", headers=demo_headers).json()["user"]
    assert me["fullName"] == "Demo Candidate" and me["assignedDomainId"] == "civil-engineering"
    updated = client.put("/api/users/me", json={"phone": "+91 90000 00000", "preferences": {"reduceMotion": True}},
                         headers=demo_headers).json()["user"]
    assert updated["phone"] == "+91 90000 00000" and updated["preferences"]["reduceMotion"] is True
    assert client.get("/api/users/me").status_code == 401


def test_register_assigns_domain(client):
    body = {"fullName": "Rohan Mehta", "email": "rohan@example.com", "password": "Strong@123",
            "programme": "B.Tech Mechanical", "enrollmentNumber": "23000999"}
    created = client.post("/api/auth/register", json=body)
    assert created.status_code == 201
    assert created.json()["user"]["assignedDomainId"] == "mechanical-engineering"
    assert client.post("/api/auth/register", json=body).status_code == 409


def test_face_registration_rejects_frames_without_a_face(client, demo_headers):
    files = [("frames", (f"f{i}.jpg", make_jpeg(), "image/jpeg")) for i in range(3)]
    response = client.post("/api/auth/face/register", files=files, headers=demo_headers)
    assert response.status_code == 422
    assert "face" in response.json()["detail"].lower()


def test_resume_pdf_and_docx(client, demo_headers):
    for name, data in (("resume.pdf", make_pdf()), ("resume.docx", make_docx())):
        response = client.post("/api/resumes", files={"file": (name, data)}, headers=demo_headers)
        assert response.status_code == 200, response.text
        analysis = response.json()["analysis"]
        assert "STAAD.Pro" in analysis["skills"]["tools"]
        assert any("Fly-ash" in p["name"] for p in analysis["projects"])
    assert client.get("/api/resumes/me", headers=demo_headers).json()["fileName"] == "resume.docx"
    bad = client.post("/api/resumes", files={"file": ("photo.png", b"not a resume")}, headers=demo_headers)
    assert bad.status_code == 422


def test_interview_flow(client, demo_headers):
    session = client.post("/api/interviews", json={"difficulty": "intermediate", "basis": "resume", "questionCount": 5},
                          headers=demo_headers).json()
    questions = session["questions"]
    assert len(questions) == 5
    assert any(q.get("basis") == "resume" and "Fly-ash" in q["text"] for q in questions)  # built from the uploaded resume

    answer = client.post(f"/api/interviews/{session['sessionId']}/answers",
                         data={"questionId": questions[0]["id"]},
                         files={"audio": ("answer.wav", make_wav(), "audio/wav")}, headers=demo_headers)
    assert answer.status_code == 200
    assert answer.json()["metrics"]["durationSeconds"] == 2.0

    frame = client.post(f"/api/interviews/{session['sessionId']}/frames",
                        files={"frame": ("frame.jpg", make_jpeg(), "image/jpeg")}, headers=demo_headers)
    assert frame.status_code == 200 and frame.json()["facePresent"] is False

    result = client.post(f"/api/interviews/{session['sessionId']}/complete",
                         json={"answeredCount": 1, "durationSeconds": 95, "integrityWarnings": 1},
                         headers=demo_headers).json()
    assert result["mode"] == "interview"
    assert set(result["criteriaScores"]) == {"relevance", "depth", "structure", "pace", "fluency", "clarity", "eyeContact", "composure"}
    assert len(result["questionScores"]) == 5
    assert any("integrity" in item for item in result["improvements"])


def test_quiz_flow(client, demo_headers):
    quiz = client.get("/api/quizzes/aptitude", headers=demo_headers).json()
    assert len(quiz["questions"]) == 10
    assert all("answerIndex" not in q for q in quiz["questions"])  # answers never leave the server
    result = client.post(f"/api/quizzes/{quiz['quizId']}/submit",
                         json={"answers": {"q1": 1, "q2": 2, "q3": 0}, "durationSeconds": 200}, headers=demo_headers).json()
    total = sum(section["correct"] for section in result["sectionScores"])
    assert total == 2 and result["status"] == "incomplete"


def test_history_report_and_pdf(client, demo_headers):
    history = client.get("/api/sessions", headers=demo_headers).json()
    assert len(history) >= 6
    assert history == sorted(history, key=lambda r: r["date"], reverse=True)
    report = client.get(f"/api/sessions/{history[0]['id']}/report", headers=demo_headers).json()
    assert report["id"] == history[0]["id"]
    pdf = client.get(f"/api/sessions/{history[0]['id']}/report.pdf", headers=demo_headers)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")


def test_cors_accepts_the_web_app_on_any_local_port(client):
    for origin in ("http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5175", "http://192.168.1.20:5173"):
        response = client.options("/api/auth/register", headers={
            "Origin": origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type",
        })
        assert response.status_code == 200 and response.headers["access-control-allow-origin"] == origin


def test_question_count_limit(client, demo_headers):
    ok = client.post("/api/interviews", json={"basis": "domain", "questionCount": 15}, headers=demo_headers)
    assert ok.status_code == 200 and len(ok.json()["questions"]) == 15
    assert client.post("/api/interviews", json={"questionCount": 16}, headers=demo_headers).status_code == 422
