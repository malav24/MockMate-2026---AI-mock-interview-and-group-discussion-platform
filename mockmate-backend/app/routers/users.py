"""The logged-in student's profile."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..dependencies import get_current_user
from ..models import User

router = APIRouter(prefix="/users", tags=["users"])

# Profile fields the student may change (camelCase from the web app → model attribute).
EDITABLE_FIELDS = {
    "fullName": "full_name",
    "phone": "phone",
    "semester": "semester",
    "graduationYear": "graduation_year",
    "enrollmentNumber": "enrollment_number",
}


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    return {"user": user.to_dict()}


@router.put("/me")
def update_me(changes: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    for key, attribute in EDITABLE_FIELDS.items():
        if key in changes and isinstance(changes[key], str):
            setattr(user, attribute, changes[key].strip())
    if isinstance(changes.get("preferences"), dict):
        user.preferences = {**(user.preferences or {}), **changes["preferences"]}
    db.commit()
    return {"user": user.to_dict()}
