from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form, status
from sqlalchemy.orm import Session

from app.database.base import get_db
from app.core.deps import get_current_active_user, require_advisor_or_admin
from app.models.user import User
from app.models.loan_application import ApplicationStatus
from app.repositories.loan_application_repository import LoanApplicationRepository
from app.schemas.loan_application import (
    SaveDraftRequest, SubmitRequest, PatchApplicationRequest,
    ApplicationSummary, ApplicationDetail, UploadResponse,
)
from app.services.loan_service import LoanService

router = APIRouter(prefix="/loan", tags=["Loan Applications"])


# ── Static paths first (must come before /{app_id}) ──────────────────────────

@router.post("/save-draft", response_model=ApplicationDetail, status_code=status.HTTP_200_OK)
def save_draft(
    data: SaveDraftRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    return svc.save_draft(current_user, data)


@router.post("/submit", response_model=ApplicationDetail)
def submit_application(
    data: SubmitRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    return svc.submit(current_user, data)


@router.get("/my-applications", response_model=list[ApplicationSummary])
def my_applications(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    status_filter: ApplicationStatus | None = Query(None, alias="status"),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    return svc.list_my_applications(
        current_user, skip=skip, limit=limit, status_filter=status_filter
    )


@router.post("/upload", response_model=UploadResponse)
def upload_document(
    file: UploadFile = File(...),
    doc_type: str = Form(...),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    return svc.upload_document(current_user, file, doc_type)


# ── Dynamic paths /{app_id} ───────────────────────────────────────────────────

@router.get("/{app_id}", response_model=ApplicationDetail)
def get_application(
    app_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    return svc.get_application(current_user, app_id)


@router.patch("/{app_id}", response_model=ApplicationDetail)
def patch_application(
    app_id: str,
    data: PatchApplicationRequest,
    current_user: User = Depends(require_advisor_or_admin),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    app = svc.get_application_admin(app_id)
    return svc.patch_application(app, data)


@router.delete("/{app_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_draft(
    app_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Delete a draft application. Only the owner can delete their own drafts."""
    repo = LoanApplicationRepository(db)
    app = repo.get_by_id_and_user(app_id, current_user.id)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found.")
    if app.status != ApplicationStatus.draft:
        raise HTTPException(status_code=409, detail="Only draft applications can be deleted.")
    repo.delete(app)
