"""
Discussion service — the Group Discussion session flow used by the API.

    create()        new session (topic, difficulty, duration, budgets)
    next_turn()     the next agent turn: orchestrator → agent → TTS → lip-sync.
                    Stored as 'pending' so the app can prefetch it while the
                    current line plays; calling it again returns the same turn.
    mark_started()  the app started playing a turn → it becomes part of the
                    conversation ('committed').
    add_user_turn() a recorded contribution → Whisper → transcript. Any
                    prefetched agent turn is discarded so the agents respond
                    to the student instead.
    complete()      stop, save, evaluate, create the scorecard (Result).
"""
import threading

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...agents import orchestrator
from ...config import get_settings
from ...models import GroupDiscussion, GroupDiscussionTurn, Result, User, utc_now
from . import evaluation_service, lip_sync_service, speech_service, topic_manager, transcription_service
from .conversation_memory import ConversationMemory

settings = get_settings()

_locks: dict[str, threading.Lock] = {}
_locks_guard = threading.Lock()


def _lock(discussion_id: str) -> threading.Lock:
    with _locks_guard:
        return _locks.setdefault(discussion_id, threading.Lock())


def _first_name(user: User) -> str:
    return (user.full_name or "you").split()[0]


def _committed(discussion: GroupDiscussion) -> list[GroupDiscussionTurn]:
    return [t for t in discussion.turns if t.status == "committed"]


def _memory(discussion: GroupDiscussion) -> ConversationMemory:
    return ConversationMemory([
        {"speaker": t.speaker, "kind": t.kind, "text": t.text, "meta": t.meta or {}} for t in _committed(discussion)
    ])


def _elapsed(discussion: GroupDiscussion) -> float:
    return max(0.0, (utc_now() - discussion.created_at).total_seconds())


def _next_seq(discussion: GroupDiscussion) -> int:
    return max((t.seq for t in discussion.turns), default=0) + 1


def capabilities() -> dict:
    from ...ai import gemini, speech

    tts = speech_service.provider()
    return {
        "reasoning": "gemini" if gemini.is_enabled() else "offline",
        "tts": tts,
        "lipSync": ("whisper-aligned" if settings.gd_lipsync_alignment == "whisper" and speech.model_status() == "ready"
                    else "estimated") if tts == "gemini" else "browser-word-events",
        "transcription": "whisper" if speech.model_status() == "ready" else speech.model_status(),
    }


def session_view(discussion: GroupDiscussion) -> dict:
    return {
        "discussionId": discussion.id,
        "status": discussion.status,
        "topic": {k: discussion.topic.get(k) for k in ("id", "title", "category", "context")},
        "difficulty": discussion.difficulty,
        "durationSeconds": discussion.planned_seconds,
        "agents": orchestrator.profiles(),
        "capabilities": capabilities(),
        "turns": [t.to_dict() for t in _committed(discussion)],
        "summary": discussion.summary,
    }


# ---------------------------------------------------------------------- create

def create(db: Session, user: User, *, topic_id: str | None, custom_topic: str | None,
           difficulty: str, duration_minutes: int) -> GroupDiscussion:
    topic = topic_manager.get_topic(topic_id, custom_topic)
    minutes = max(3, min(settings.gd_max_minutes, duration_minutes))
    discussion = GroupDiscussion(
        user_id=user.id,
        domain_id=user.assigned_domain_id or "general",
        topic=topic,
        difficulty=difficulty if difficulty in topic_manager.DIFFICULTIES else "intermediate",
        planned_seconds=minutes * 60,
        max_agent_turns=min(settings.gd_max_agent_turns, minutes * 4),
    )
    db.add(discussion)
    db.commit()
    db.refresh(discussion)
    return discussion


# ---------------------------------------------------------------------- agent turns

def next_turn(db: Session, discussion: GroupDiscussion, user: User, remaining_seconds: int | None) -> dict:
    with _lock(discussion.id):
        db.refresh(discussion)
        if discussion.status != "active":
            return {"ended": True}
        pending = next((t for t in discussion.turns if t.status == "pending"), None)
        if pending is not None:
            return {"ended": False, "turn": pending.to_dict()}

        if remaining_seconds is None:
            remaining_seconds = int(discussion.planned_seconds - _elapsed(discussion))
        memory = _memory(discussion)
        plan = orchestrator.plan(memory, remaining_seconds, discussion.max_agent_turns)
        if plan is None:
            return {"ended": True}

        reply = orchestrator.produce(
            plan, memory, topic=discussion.topic, difficulty=discussion.difficulty,
            remaining_seconds=remaining_seconds, duration_minutes=discussion.planned_seconds // 60,
            user_name=_first_name(user),
        )
        voice = orchestrator.agent(plan.speaker).voice
        audio = speech_service.synthesize(reply.text, voice)
        turn = GroupDiscussionTurn(
            discussion_id=discussion.id,
            seq=_next_seq(discussion),
            speaker=plan.speaker,
            kind=plan.kind,
            text=reply.text,
            status="pending",
            meta=reply.to_meta(),
            tts_engine=audio.engine if audio else "browser",
            audio_ms=audio.duration_ms if audio else None,
        )
        db.add(turn)
        db.flush()  # assigns the id used for the audio file name
        if audio:
            turn.audio_path = speech_service.save_audio(discussion.id, turn.id, audio)
        turn.lipsync = lip_sync_service.build_track(reply.text, audio.wav if audio else None, audio.duration_ms if audio else None)
        db.commit()
        return {"ended": False, "turn": turn.to_dict()}


def _get_turn(discussion: GroupDiscussion, turn_id: str) -> GroupDiscussionTurn | None:
    return next((t for t in discussion.turns if t.id == turn_id), None)


def mark_started(db: Session, discussion: GroupDiscussion, turn_id: str) -> dict | None:
    with _lock(discussion.id):
        db.refresh(discussion)
        turn = _get_turn(discussion, turn_id)
        if turn is None:
            return None
        if turn.status == "pending" and discussion.status == "active":
            turn.status = "committed"
            turn.offset_seconds = _elapsed(discussion)
            db.commit()
        return turn.to_dict()


def audio_file(discussion: GroupDiscussion, turn_id: str) -> str | None:
    turn = _get_turn(discussion, turn_id)
    return turn.audio_path if turn else None


# ---------------------------------------------------------------------- student turns

def add_user_turn(db: Session, discussion: GroupDiscussion, *, audio: bytes, client_ref: str,
                  live_caption: str | None, started_at_seconds: float | None) -> dict:
    existing = db.scalar(select(GroupDiscussionTurn).where(
        GroupDiscussionTurn.discussion_id == discussion.id, GroupDiscussionTurn.client_ref == client_ref))
    if existing is not None:  # the same clip was sent twice (retry) — no duplicate transcript
        return {"duplicate": True, "turn": existing.to_dict()}

    analysis = transcription_service.transcribe_contribution(audio, live_caption)  # slow: outside the lock
    if not analysis["transcript"]:
        return {"empty": True, "metrics": analysis}

    with _lock(discussion.id):
        db.refresh(discussion)
        if discussion.status != "active":
            return {"ended": True}
        for turn in discussion.turns:
            if turn.status == "pending":  # agents will respond to the student instead
                turn.status = "discarded"
        turn = GroupDiscussionTurn(
            discussion_id=discussion.id,
            seq=_next_seq(discussion),
            speaker="USER",
            kind="user",
            text=analysis["transcript"],
            status="committed",
            offset_seconds=started_at_seconds if started_at_seconds is not None else _elapsed(discussion),
            meta={"metrics": analysis},
            client_ref=client_ref,
        )
        db.add(turn)
        try:
            db.commit()
        except IntegrityError:  # a concurrent retry of the same clip won the race
            db.rollback()
            existing = db.scalar(select(GroupDiscussionTurn).where(
                GroupDiscussionTurn.discussion_id == discussion.id, GroupDiscussionTurn.client_ref == client_ref))
            return {"duplicate": True, "turn": existing.to_dict() if existing else None}
        return {"turn": turn.to_dict()}


# ---------------------------------------------------------------------- end

def complete(db: Session, discussion: GroupDiscussion, *, elapsed_seconds: int | None, ended_by: str) -> dict:
    with _lock(discussion.id):
        db.refresh(discussion)
        if discussion.status == "completed" and discussion.summary:
            return discussion.summary
        for turn in discussion.turns:
            if turn.status == "pending":
                turn.status = "discarded"
        elapsed = int(elapsed_seconds if elapsed_seconds is not None else _elapsed(discussion))
        elapsed = max(0, min(elapsed, discussion.planned_seconds + 120))
        turns = [
            {"speaker": t.speaker, "kind": t.kind, "text": t.text, "metrics": (t.meta or {}).get("metrics")}
            for t in _committed(discussion)
        ]
        summary = evaluation_service.evaluate(topic=discussion.topic, turns=turns, elapsed_seconds=elapsed)
        summary["endedBy"] = ended_by

        scores = summary.get("scoring") or {}
        result = Result(
            user_id=discussion.user_id,
            mode="group-discussion",
            title=f"Group Discussion — {discussion.topic['title']}"[:200],
            domain_id=discussion.domain_id,
            duration_seconds=elapsed,
            status="completed" if summary["evaluated"] else "incomplete",
            details={
                "topic": discussion.topic["title"],
                "discussionId": discussion.id,
                "turnsTaken": summary["contributions"],
                "speakingSeconds": summary["userSpeakingSeconds"],
                "presenceBasis": scores.get("presenceBasis"),
            },
            criteria_scores=scores.get("criteriaScores") or {
                k: 0 for k in ("relevance", "depth", "structure", "pace", "fluency", "clarity", "eyeContact", "composure")
            },
            strengths=summary.get("strengths") or [],
            improvements=summary.get("improvements") or [],
            suggestions=summary.get("suggestions") or [],
        )
        db.add(result)
        db.flush()
        summary["resultId"] = result.id
        discussion.status = "completed"
        discussion.elapsed_seconds = elapsed
        discussion.ended_at = utc_now()
        discussion.summary = summary
        discussion.result_id = result.id
        db.commit()
        return summary
