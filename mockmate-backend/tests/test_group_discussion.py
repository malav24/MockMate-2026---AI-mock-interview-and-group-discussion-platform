"""Group Discussion: agents, turn management, lip-sync, TTS and the full API flow (no network)."""
import io
import wave

from app.agents import AvaAgent, LeoAgent, MaxAgent, ModModerator, orchestrator
from app.agents.base_agent import TurnContext
from app.services.group_discussion import (
    lip_sync_service, speech_service, topic_manager, transcription_service,
)
from app.services.group_discussion.conversation_memory import ConversationMemory
from app.services.group_discussion.turn_manager import TurnManager

from .conftest import make_wav

TOPIC = topic_manager.get_topic("ai-jobs")


def _ctx(transcript, kind="contribution", respond_to=None):
    return TurnContext(topic=TOPIC, difficulty="intermediate", transcript=transcript, points_made={},
                       used_points=set(), respond_to=respond_to, kind=kind, remaining_seconds=400, user_name="Candidate")


def _turn(speaker, kind="contribution", text="A point.", key=None):
    return {"speaker": speaker, "kind": kind, "text": text, "meta": {"pointKey": key} if key else {}}


# ---------------------------------------------------------------- agents

def test_four_distinct_agents_with_their_own_prompts_and_voices():
    agents = [AvaAgent(), LeoAgent(), MaxAgent(), ModModerator()]
    assert [a.agent_id for a in agents] == ["AVA", "LEO", "MAX", "MOD"]
    assert len({a.system_prompt for a in agents}) == 4
    assert len({a.voice.gemini_voice for a in agents}) == 4
    ctx = _ctx([_turn("MOD", "intro"), _turn("LEO", text="AI raises productivity.")], respond_to="LEO")
    prompts = [a.build_prompt(ctx) for a in agents[:3]]
    assert "facilitator" in prompts[0] and "analytical" in prompts[1] and "challenger" in prompts[2]
    assert all("AI raises productivity." in p for p in prompts)  # shared conversation context


def test_agent_uses_gemini_reply(monkeypatch):
    seen = {}

    def fake(prompt, temperature):
        seen["prompt"], seen["t"] = prompt, temperature
        return {"text": "MAX: I disagree, Leo — retraining takes years. Who pays for it?", "respondsTo": "LEO", "point": "retraining is slow"}

    monkeypatch.setattr("app.agents.base_agent.gemini.generate_json", fake)
    reply = MaxAgent().respond(_ctx([_turn("LEO", text="AI raises productivity.")], respond_to="LEO"))
    assert reply.text.startswith("I disagree, Leo") and reply.engine == "gemini" and reply.responds_to == "LEO"
    assert seen["t"] == MaxAgent.temperature


def test_agent_offline_fallback_uses_unused_topic_points(monkeypatch):
    monkeypatch.setattr("app.agents.base_agent.gemini.generate_json", lambda *a, **k: None)
    ctx = _ctx([_turn("MOD", "intro")])
    ctx.used_points = {"for:0"}
    reply = LeoAgent().respond(ctx)
    assert reply.engine == "offline" and reply.point_key == "for:1"
    assert TOPIC["for"][1][:20] in reply.text


def test_moderator_intro_names_the_panel():
    reply = ModModerator().respond(_ctx([], kind="intro"))
    assert reply.speaker == "MOD" and TOPIC["title"] in reply.text
    for name in ("Leo", "Max", "Ava"):
        assert name in reply.text


# ---------------------------------------------------------------- turn manager

def test_turn_manager_rules():
    tm = TurnManager(max_agent_turns=36)
    plan = lambda turns, remaining=500: tm.plan(ConversationMemory(turns), remaining)  # noqa: E731
    assert plan([]).speaker == "MOD" and plan([]).kind == "intro"
    assert plan([_turn("MOD", "intro")]).speaker == "LEO"
    assert plan([_turn("MOD", "intro"), _turn("LEO")]).speaker == "MAX"
    assert plan([_turn("MOD", "intro"), _turn("LEO"), _turn("MAX")]).speaker == "AVA"
    after_user = plan([_turn("MOD", "intro"), _turn("LEO"), _turn("USER", "user")])
    assert after_user.kind == "respond-user" and after_user.speaker != "LEO" and after_user.respond_to == "USER"
    quiet = [_turn("MOD", "intro")] + [_turn(s) for s in ("LEO", "MAX", "AVA", "LEO", "MAX")]
    assert plan(quiet).kind == "invite"
    assert plan([_turn("MOD", "intro"), _turn("LEO")], remaining=30).kind == "conclusion"
    assert plan([_turn("MOD", "intro"), _turn("MOD", "conclusion")], remaining=10) is None
    # never the same agent twice in a row
    turns = [_turn("MOD", "intro")]
    for _ in range(12):
        nxt = plan(turns)
        assert not turns or nxt.speaker != turns[-1]["speaker"] or nxt.speaker == "MOD"
        turns.append(_turn(nxt.speaker, nxt.kind))


# ---------------------------------------------------------------- lip-sync & TTS

def test_word_visemes():
    shapes = [v for v, _ in lip_sync_service.word_visemes("people")]
    assert shapes[0] == "PP" and "I" in shapes
    assert [v for v, _ in lip_sync_service.word_visemes("think")][0] == "TH"
    assert [v for v, _ in lip_sync_service.word_visemes("2")] == [v for v, _ in lip_sync_service.word_visemes("two")]


def test_estimated_track_spans_the_audio():
    track = lip_sync_service.build_track("Artificial intelligence can improve productivity.", make_wav(3.0), 3000)
    assert track["method"] in ("estimated", "whisper-aligned")
    words = track["words"]
    assert len(words) == 5 and words[0]["start"] >= 0 and words[-1]["end"] <= 3000
    assert all(w["visemes"] for w in words)
    browser = lip_sync_service.build_track("Hello there.", None, None)
    assert browser["method"] == "browser" and "start" not in browser["words"][0]


def test_gemini_tts_returns_wav(monkeypatch):
    pcm = b"\x00\x01" * 24000  # one second

    class Part:
        inline_data = type("D", (), {"data": pcm, "mime_type": "audio/L16;codec=pcm;rate=24000"})()

    class Resp:
        candidates = [type("C", (), {"content": type("X", (), {"parts": [Part()]})()})()]

    class Models:
        def generate_content(self, **kwargs):
            assert kwargs["config"].speech_config.voice_config.prebuilt_voice_config.voice_name == "Aoede"
            return Resp()

    monkeypatch.setattr(speech_service, "provider", lambda: "gemini")
    monkeypatch.setattr(speech_service, "_paused_until", 0.0)
    monkeypatch.setattr(speech_service.gemini, "_get_client", lambda: type("Cl", (), {"models": Models()})())
    audio = speech_service.synthesize("Hello everyone.", AvaAgent.voice)
    assert audio.engine == "gemini-tts" and audio.duration_ms == 1000
    with wave.open(io.BytesIO(audio.wav)) as wav:
        assert wav.getframerate() == 24000 and wav.getnframes() == 24000


# ---------------------------------------------------------------- API flow

def test_group_discussion_api_flow(client, demo_headers, monkeypatch):
    monkeypatch.setattr(
        transcription_service.speech, "analyse_answer",
        lambda data: {"transcript": "I think retraining programmes must come first, for example in banking.",
                      "durationSeconds": 6.0, "words": 11, "paceWpm": 130, "fillerWords": 0, "clarity": 0.9, "engine": "whisper"},
    )
    topics = client.get("/api/group-discussions/topics", headers=demo_headers).json()
    assert len(topics["topics"]) >= 8 and "for" not in topics["topics"][0]

    s = client.post("/api/group-discussions", json={"topicId": "ai-jobs", "difficulty": "advanced", "durationMinutes": 5},
                    headers=demo_headers)
    assert s.status_code == 201
    session = s.json()
    gid = session["discussionId"]
    assert [a["id"] for a in session["agents"]] == ["MOD", "AVA", "LEO", "MAX"]
    assert session["capabilities"]["tts"] == "browser"  # no Gemini key in tests

    first = client.post(f"/api/group-discussions/{gid}/next", json={"remainingSeconds": 300}, headers=demo_headers).json()
    turn = first["turn"]
    assert turn["speaker"] == "MOD" and turn["kind"] == "intro" and turn["status"] == "pending"
    assert turn["lipSync"]["method"] == "browser" and turn["audio"]["url"] is None
    again = client.post(f"/api/group-discussions/{gid}/next", json={}, headers=demo_headers).json()
    assert again["turn"]["id"] == turn["id"]  # prefetch is idempotent

    client.post(f"/api/group-discussions/{gid}/turns/{turn['id']}/started", headers=demo_headers)
    leo = client.post(f"/api/group-discussions/{gid}/next", json={"remainingSeconds": 280}, headers=demo_headers).json()["turn"]
    assert leo["speaker"] == "LEO"
    client.post(f"/api/group-discussions/{gid}/turns/{leo['id']}/started", headers=demo_headers)
    prefetched = client.post(f"/api/group-discussions/{gid}/next", json={"remainingSeconds": 260}, headers=demo_headers).json()["turn"]

    files = {"audio": ("turn.webm", make_wav(), "audio/webm")}
    user = client.post(f"/api/group-discussions/{gid}/user-turns", data={"clientRef": "clip-1", "startedAtSeconds": "40"},
                       files=files, headers=demo_headers).json()
    assert user["turn"]["speaker"] == "USER" and "retraining" in user["turn"]["text"]
    dup = client.post(f"/api/group-discussions/{gid}/user-turns", data={"clientRef": "clip-1"},
                      files={"audio": ("turn.webm", make_wav(), "audio/webm")}, headers=demo_headers).json()
    assert dup["duplicate"] is True

    reply = client.post(f"/api/group-discussions/{gid}/next", json={"remainingSeconds": 240}, headers=demo_headers).json()["turn"]
    assert reply["id"] != prefetched["id"]  # the stale prefetch was discarded
    assert reply["kind"] == "respond-user" and reply["speaker"] in ("AVA", "MAX")

    state = client.get(f"/api/group-discussions/{gid}", headers=demo_headers).json()
    assert [t["speaker"] for t in state["turns"]] == ["MOD", "LEO", "USER"]

    summary = client.post(f"/api/group-discussions/{gid}/complete", json={"elapsedSeconds": 95}, headers=demo_headers).json()
    assert summary["contributions"] == 1 and summary["evaluated"] is True
    assert summary["durationSeconds"] == 95 and summary["userSpeakingSeconds"] > 0
    assert summary["communicationFeedback"] and summary["participationFeedback"]
    results = client.get("/api/sessions", headers=demo_headers).json()
    items = results if isinstance(results, list) else results.get("items", results.get("sessions", []))
    assert any(r.get("id") == summary["resultId"] for r in items)
    ended = client.post(f"/api/group-discussions/{gid}/next", json={}, headers=demo_headers).json()
    assert ended == {"ended": True}


def test_no_contributions_means_no_scores(client, demo_headers):
    gid = client.post("/api/group-discussions", json={"durationMinutes": 3}, headers=demo_headers).json()["discussionId"]
    summary = client.post(f"/api/group-discussions/{gid}/complete", json={"elapsedSeconds": 20}, headers=demo_headers).json()
    assert summary["evaluated"] is False and summary["scoring"] is None and summary["contributions"] == 0


def test_orchestrator_profiles():
    ids = {p["id"]: p for p in orchestrator.profiles()}
    assert ids["MOD"]["seated"] is False and all(ids[a]["seated"] for a in ("AVA", "LEO", "MAX"))
