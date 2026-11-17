"""Resume upload and analysis (text extraction + Gemini)."""
from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session

from ..ai import resume_parser
from ..config import get_settings
from ..database import get_db
from ..dependencies import get_current_user
from ..models import Resume, User, utc_now

router = APIRouter(prefix="/resumes", tags=["resumes"])
settings = get_settings()


@router.post("")
def upload_resume(file: UploadFile = File(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = file.file.read()
    if len(data) > settings.max_resume_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, f"Resumes must be under {settings.max_resume_mb} MB.")
    try:
        text = resume_parser.extract_text(file.filename or "", data)
    except resume_parser.ResumeError as error:
        raise HTTPException(422, str(error)) from error

    analysis = resume_parser.analyse(text, user.assigned_domain_id)
    resume = user.resume or Resume(user_id=user.id)
    resume.file_name = file.filename or "resume"
    resume.file_size = len(data)
    resume.uploaded_at = utc_now()
    resume.text = text
    resume.analysis = analysis
    db.add(resume)
    db.commit()
    return resume.to_dict()


@router.get("/me")
def get_my_resume(user: User = Depends(get_current_user)):
    """The saved resume, or null if none has been uploaded yet."""
    return user.resume.to_dict() if user.resume else None


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_resume(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.resume is not None:
        db.delete(user.resume)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
