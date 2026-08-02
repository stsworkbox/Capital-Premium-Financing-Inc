"""Profile endpoints for the authenticated customer."""
from fastapi import APIRouter, Depends, Body, status
from sqlalchemy.orm import Session

from app.database.base import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.schemas.user import UserResponse, UserUpdate, MessageResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_active_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
def update_profile(
    data: UserUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = AuthService(db)
    return svc.update_profile(current_user, data)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    current_password: str = Body(...),
    new_password: str = Body(...),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = AuthService(db)
    return svc.change_password(current_user, current_password, new_password)
