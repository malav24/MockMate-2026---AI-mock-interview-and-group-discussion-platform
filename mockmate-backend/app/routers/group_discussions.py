"""
AI Group Discussion API.

    GET  /group-discussions/topics                       topic catalogue for the setup screen
    POST /group-discussions                              start a discussion
    GET  /group-discussions/{id}                         session state (committed turns, summary)
    POST /group-discussions/{id}/next                    next agent turn (prefetchable, idempotent)
    POST /group-discussions/{id}/turns/{turn}/started    the app started playing a turn
    GET  /group-discussions/{id}/turns/{turn}/audio      the turn's generated voice (WAV)
    POST /group-discussions/{id}/user-turns              the student's recorded contribution → Whisper
    POST /group-discussions/{id}/complete                end, save and evaluate
"""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..dependencies import get_current_user
from ..models import GroupDiscussion, User
from ..services.group_discussion import discussion_service, topic_manager

router = APIRouter(prefix="/group-discussions", tags=["group discussion"])
settings = get_settings()


class CreateBody(BaseModel):
    topicId: str | None = None
    customTopic: str | None = Field(None, max_length=160)
    difficulty: str = "intermediate"
    durationMinutes: int = Field(10, ge=3, le=60)


class NextBody(BaseModel):
    remainingSeconds: int | None = None


class CompleteBody(BaseModel):
    elapsedSeconds: int | None = None
    endedBy: str = "user"  # user | timer


def _get(discussion_id: str, user: User, db: Session) -> GroupDiscussion:
    discussion = db.get(GroupDiscussion, discussion_id)
    if discussion is None or discussion.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Discussion not found.")
    return discussion


@router.get("/topics")
def list_topics(_user: User = Depends(get_current_user)):
    return {"topics": topic_manager.catalogue(), "capabilities": discussion_service.capabilities()}


@router.post("", status_code=201)
def create(body: CreateBody, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    discussion = discussion_service.create(
        db, user, topic_id=body.topicId, custom_topic=body.customTopic,
        difficulty=body.difficulty, duration_minutes=body.durationMinutes,
    )
    return discussion_service.session_view(discussion)


@router.get("/{discussion_id}")
def get_discussion(discussion_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return discussion_service.session_view(_get(discussion_id, user, db))


@router.post("/{discussion_id}/next")
def next_turn(discussion_id: str, body: NextBody | None = None, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    discussion = _get(discussion_id, user, db)
    return discussion_service.next_turn(db, discussion, user, body.remainingSeconds if body else None)


@router.post("/{discussion_id}/turns/{turn_id}/started")
def turn_started(discussion_id: str, turn_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    turn = discussion_service.mark_started(db, _get(discussion_id, user, db), turn_id)
    if turn is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Turn not found.")
    return turn


@router.get("/{discussion_id}/turns/{turn_id}/audio")
def turn_audio(discussion_id: str, turn_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    path = discussion_service.audio_file(_get(discussion_id, user, db), turn_id)
    if not path:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This turn has no server audio.")
    return FileResponse(path, media_type="audio/wav")


@router.post("/{discussion_id}/user-turns")
def user_turn(
    discussion_id: str,
    audio: UploadFile = File(...),
    clientRef: str = Form(..., max_length=64),
    liveCaption: str | None = Form(None),
    startedAtSeconds: float | None = Form(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    discussion = _get(discussion_id, user, db)
    data = audio.file.read(settings.max_audio_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_audio_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "That recording is too long.")
    return discussion_service.add_user_turn(
        db, discussion, audio=data, client_ref=clientRef, live_caption=liveCaption, started_at_seconds=startedAtSeconds
    )


@router.post("/{discussion_id}/complete")
def complete(discussion_id: str, body: CompleteBody, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    discussion = _get(discussion_id, user, db)
    return discussion_service.complete(db, discussion, elapsed_seconds=body.elapsedSeconds, ended_by=body.endedBy)
