"""Unit tests for the AI layer, with Gemini and Whisper replaced by fakes."""
from app.ai import question_engine, resume_parser, scoring, speech

from .conftest import make_wav


def test_filler_words():
    assert speech.count_filler_words("Um, I basically, you know, like it. Uh yes.") == 5


def test_speech_metrics_with_whisper_output(monkeypatch):
    text = "Um so basically I designed a G plus three building and I learned a lot about slab design"
    monkeypatch.setattr(speech, "_transcribe_whisper", lambda audio: (text, 0.9, "whisper"))
    result = speech.analyse_answer(make_wav(6.0))
    assert result["engine"] == "whisper"
    assert result["words"] == 18 and result["fillerWords"] == 2
    assert 150 <= result["paceWpm"] <= 200  # 18 words in ~6 s of sound


def test_gemini_questions_are_used(monkeypatch):
    fake = {"questions": [{"text": "Explain one-way slabs.", "category": "Technical", "basis": "domain", "tip": "Use a sketch."}]}
    monkeypatch.setattr(question_engine.gemini, "generate_json", lambda *a, **k: fake)
    questions = question_engine.generate("civil-engineering", "advanced", "domain", 1, None)
    assert questions == [{"id": "q1", "text": "Explain one-way slabs.", "category": "Technical", "basis": "domain", "tip": "Use a sketch."}]


def test_gemini_content_scoring(monkeypatch):
    fake = {"perQuestion": [{"score": 8}, {"score": 0}], "relevance": 16, "depth": 12, "structure": 8,
            "strengths": ["Clear example."], "improvements": ["Add numbers."], "suggestions": ["Use STAR."]}
    monkeypatch.setattr(scoring.gemini, "generate_json", lambda *a, **k: fake)
    content = scoring.score_content([{"question": "Q1", "answer": "An answer"}, {"question": "Q2", "answer": ""}], "")
    assert content["engine"] == "gemini" and content["perQuestion"] == [8.0, 0.0]
    assert round(content["relevance"], 2) == 0.8


def test_gemini_failure_falls_back(monkeypatch):
    monkeypatch.setattr(scoring.gemini, "generate_json", lambda *a, **k: None)
    content = scoring.score_content([{"question": "Tell me about your project", "answer": "My project was about bricks because they are cheap. For example 20 percent cheaper."}], "")
    assert content["engine"] == "heuristic" and content["perQuestion"][0] > 0


def test_gemini_resume(monkeypatch):
    resume = {"headline": "Civil student", "summary": "S", "skills": {"technical": ["Surveying"], "tools": [], "soft": []},
              "projects": [{"name": "Bridge model", "description": "d", "stack": []}], "experience": [], "education": "B.Tech",
              "suggestedFocus": ["a", "b", "c"]}
    monkeypatch.setattr(resume_parser.gemini, "generate_json", lambda *a, **k: resume)
    assert resume_parser.analyse("x" * 100, "civil-engineering")["projects"][0]["name"] == "Bridge model"



def test_fallback_builds_up_to_15_field_questions(monkeypatch):
    monkeypatch.setattr(question_engine.gemini, "generate_json", lambda *a, **k: None)
    for domain in ("computer-science", "civil-engineering", "mechanical-engineering", "human-resources"):
        for count in (3, 5, 8, 10, 15):
            questions = question_engine.generate(domain, "intermediate", "domain", count, None)
            assert len(questions) == count
            assert len({q["text"] for q in questions}) == count  # no repeats
            assert questions[0]["category"] == "Introduction"
            assert all(q["basis"] == "domain" for q in questions)  # never another student's resume
    assert len(question_engine.generate("civil-engineering", "advanced", "domain", 40, None)) == 15  # capped


def test_gemini_questions_are_topped_up_and_deduplicated(monkeypatch):
    fake = {"questions": [{"text": "Explain one-way slabs.", "category": "Technical"}] * 3}  # one unique question
    monkeypatch.setattr(question_engine.gemini, "generate_json", lambda *a, **k: fake)
    questions = question_engine.generate("civil-engineering", "intermediate", "domain", 8, None)
    assert len(questions) == 8 and questions[0]["text"] == "Explain one-way slabs."
    assert len({q["text"] for q in questions}) == 8


def test_prompt_is_specific_to_the_field():
    prompt = question_engine._prompt(question_engine.domain_by_id("mechanical-engineering"), "B.Tech Mechanical",
                                     "advanced", "domain", 12, None, "")
    assert "EXACTLY 12" in prompt and "thermodynamics" in prompt and "B.Tech Mechanical" in prompt
