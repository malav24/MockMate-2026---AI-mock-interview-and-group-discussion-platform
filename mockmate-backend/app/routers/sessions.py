"""Practice history, scorecards and downloadable PDF reports."""
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..dependencies import get_current_user
from ..models import Result, User
from ..services.reports import build_pdf_report

router = APIRouter(prefix="/sessions", tags=["history & reports"])


def _get_result(result_id: str, user: User, db: Session) -> Result:
    result = db.get(Result, result_id)
    if result is None or result.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found.")
    return result


@router.get("")
def list_sessions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    results = db.scalars(select(Result).where(Result.user_id == user.id).order_by(Result.date.desc())).all()
    return [result.to_dict() for result in results]


@router.get("/{result_id}/report")
def get_report(result_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _get_result(result_id, user, db).to_dict()


@router.get("/{result_id}/report.pdf")
def get_pdf_report(result_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    result = _get_result(result_id, user, db)
    pdf = build_pdf_report(result, user)
    return Response(
        pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="mockmate-report-{result.id}.pdf"'},
    )
