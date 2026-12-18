"""Admin endpoints — require role=admin."""
from typing import Annotated
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.base import get_db
from app.core.deps import require_admin
from app.models.demo_banking import AdminAuditLog
from app.models.user import User, UserRole
from app.models.loan_application import ApplicationStatus
from app.repositories.user_repository import UserRepository
from app.repositories.loan_application_repository import LoanApplicationRepository
from app.schemas.user import AdminAccountStatusUpdate, UserResponse
from app.schemas.loan_application import (
    ApplicationSummary, ApplicationDetail, PatchApplicationRequest,
)
from app.services.loan_service import LoanService

router = APIRouter(prefix="/admin", tags=["Admin"])


# ── Users ─────────────────────────────────────────────────────────────────────

@router.get("/users", response_model=list[UserResponse])
def list_users(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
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
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    _set_customer_or_advisor_status(db, admin, user_id, False)


@router.patch("/users/{user_id}/status", response_model=UserResponse)
def update_user_status(
    user_id: str,
    data: AdminAccountStatusUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return _set_customer_or_advisor_status(db, admin, user_id, data.is_active)


def _set_customer_or_advisor_status(db: Session, admin: User, user_id: str, is_active: bool) -> User:
    from fastapi import HTTPException
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.id:
        raise HTTPException(status_code=409, detail="Administrators cannot change their own account status.")
    if user.role == UserRole.admin:
        raise HTTPException(status_code=403, detail="Administrator account status requires the separate owner-approved provisioning process.")
    if user.is_active == is_active:
        return user
    user.is_active = is_active
    if not is_active:
        # Revoking the refresh-token fingerprint makes a deactivated account's
        # current session unusable on its next refresh, in addition to the
        # active-user dependency denying every protected request.
        user.refresh_token = None
    db.add(AdminAuditLog(
        administrator_id=admin.id,
        action="user_account_status_changed",
        target_type="user",
        target_id=user.id,
        context={"is_active": is_active},
    ))
    db.commit()
    db.refresh(user)
    return user


# ── Applications ──────────────────────────────────────────────────────────────

@router.get("/applications", response_model=list[ApplicationSummary])
def list_all_applications(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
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
