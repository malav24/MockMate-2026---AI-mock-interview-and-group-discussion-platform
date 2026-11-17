"""Authentication: sign-up, login, logout and the Face ID liveness check."""
import re

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai import vision
from ..catalog import domain_for_programme
from ..database import get_db
from ..dependencies import get_current_user
from ..models import User
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class LoginBody(BaseModel):
    email: str
    password: str


class RegisterBody(BaseModel):
    fullName: str
    email: str
    password: str
    programme: str
    enrollmentNumber: str = ""


def _session_payload(user: User) -> dict:
    return {"user": user.to_dict(), "token": create_access_token(user.id)}


@router.post("/login")
def login(body: LoginBody, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email or password is incorrect.")
    return _session_payload(user)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(body: RegisterBody, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    if not EMAIL_PATTERN.match(email):
        raise HTTPException(422, "Please enter a valid email address.")
    if len(body.password) < 8:
        raise HTTPException(422, "Password must be at least 8 characters.")
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists.")

    user = User(
        full_name=body.fullName.strip(),
        email=email,
        password_hash=hash_password(body.password),
        enrollment_number=body.enrollmentNumber.strip(),
        programme=body.programme,
        assigned_domain_id=domain_for_programme(body.programme),  # university domain allocation
    )
    db.add(user)
    db.commit()
    return _session_payload(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout():
    """Tokens are stateless; the web app forgets its token."""
    return None


@router.post("/face/register")
def register_face(
    frames: list[UploadFile] = File(..., description="2–5 camera frames captured during the liveness prompts"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Face ID liveness check (YOLO + OpenCV). Frames are analysed in memory and discarded."""
    images = [frame.file.read() for frame in frames[:5]]
    is_live, message = vision.liveness_check(images)
    if not is_live:
        raise HTTPException(422, message)
    user.face_registered = True
    db.commit()
    return {"faceRegistered": True, "user": user.to_dict()}
