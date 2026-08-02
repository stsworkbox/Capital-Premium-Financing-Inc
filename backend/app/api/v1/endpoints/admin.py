"""Admin endpoints — require role=admin."""
from typing import Annotated
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.base import get_db
from app.core.deps import require_admin
from app.models.user import User, UserRole
from app.models.loan_application import ApplicationStatus
from app.repositories.user_repository import UserRepository
from app.repositories.loan_application_repository import LoanApplicationRepository
from app.schemas.user import UserResponse
from app.schemas.loan_application import (
    ApplicationSummary, ApplicationDetail, PatchApplicationRequest,
)
from app.services.loan_service import LoanService

router = APIRouter(prefix="/admin", tags=["Admin"])


# ── Users ─────────────────────────────────────────────────────────────────────

@router.get("/users", response_model=list[UserResponse])
def list_users(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    role: UserRole | None = None,
    is_active: bool | None = None,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    repo = UserRepository(db)
    return repo.list_all(skip=skip, limit=limit, role=role, is_active=is_active)


@router.get("/users/{user_id}", response_model=UserResponse)
def get_user(
    user_id: str,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    from fastapi import HTTPException
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    return user


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_user(
    user_id: str,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    from fastapi import HTTPException
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    repo.deactivate(user)


# ── Applications ──────────────────────────────────────────────────────────────

@router.get("/applications", response_model=list[ApplicationSummary])
def list_all_applications(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    status_filter: ApplicationStatus | None = Query(None, alias="status"),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    repo = LoanApplicationRepository(db)
    return repo.list_all(skip=skip, limit=limit, status=status_filter)


@router.get("/applications/{app_id}", response_model=ApplicationDetail)
def get_application(
    app_id: str,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    return svc.get_application_admin(app_id)


@router.patch("/applications/{app_id}", response_model=ApplicationDetail)
def patch_application(
    app_id: str,
    data: PatchApplicationRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    app = svc.get_application_admin(app_id)
    return svc.patch_application(app, data)


@router.get("/stats", tags=["Admin"])
def dashboard_stats(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user_repo = UserRepository(db)
    loan_repo = LoanApplicationRepository(db)
    return {
        "total_users": user_repo.count(),
        "total_applications": loan_repo.count_all(),
        "submitted": loan_repo.count_all(status=ApplicationStatus.submitted),
        "under_review": loan_repo.count_all(status=ApplicationStatus.under_review),
        "approved": loan_repo.count_all(status=ApplicationStatus.approved),
        "funded": loan_repo.count_all(status=ApplicationStatus.funded),
        "declined": loan_repo.count_all(status=ApplicationStatus.declined),
    }
