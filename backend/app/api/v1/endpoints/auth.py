from fastapi import APIRouter, Depends, Body, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.database.base import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.schemas.user import (
    UserCreate, UserLogin, UserUpdate,
    UserResponse, TokenResponse, RefreshRequest, MessageResponse,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(data: UserCreate, db: Session = Depends(get_db)):
    svc = AuthService(db)
    user = svc.register(data)
    return user


@router.post("/login", response_model=TokenResponse)
def login(data: UserLogin, db: Session = Depends(get_db)):
    svc = AuthService(db)
    return svc.login(data)


@router.post("/login/form", response_model=TokenResponse, include_in_schema=False)
def login_form(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    svc = AuthService(db)
    from app.schemas.user import UserLogin as UL
    return svc.login(UL(email=form.username, password=form.password))


@router.post("/refresh", response_model=TokenResponse)
def refresh(data: RefreshRequest, db: Session = Depends(get_db)):
    svc = AuthService(db)
    return svc.refresh(data.refresh_token)


@router.post("/logout", response_model=MessageResponse)
def logout(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = AuthService(db)
    svc.logout(current_user)
    return MessageResponse(message="Logged out successfully.")


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_active_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
def update_me(
    data: UserUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = AuthService(db)
    return svc.update_profile(current_user, data)


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(email: str = Body(..., embed=True), db: Session = Depends(get_db)):
    svc = AuthService(db)
    return svc.forgot_password(email)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    token: str = Body(...),
    new_password: str = Body(...),
    db: Session = Depends(get_db),
):
    svc = AuthService(db)
    return svc.reset_password(token, new_password)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    current_password: str = Body(...),
    new_password: str = Body(...),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = AuthService(db)
    return svc.change_password(current_user, current_password, new_password)


@router.post("/resend-verification", response_model=MessageResponse)
def resend_verification(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Generate a new verification token, store it, and resend the email."""
    if current_user.email_verified:
        return MessageResponse(message="Email is already verified.")
    from app.security.jwt import create_email_verification_token
    from app.repositories.user_repository import UserRepository
    from app.utils.email import send_welcome_email_with_verification
    import logging
    log = logging.getLogger(__name__)
    repo = UserRepository(db)
    token = create_email_verification_token(current_user.id)
    repo.update(current_user, email_verification_token=token)
    verification_url = f"{__import__('app.core.config', fromlist=['settings']).settings.FRONTEND_URL}/auth/verify-email?token={token}"
    log.info("VERIFICATION LINK for %s: %s", current_user.email, verification_url)
    try:
        send_welcome_email_with_verification(current_user.email, current_user.first_name, token)
    except Exception as exc:
        log.warning("Resend verification email failed: %s", exc)
    return MessageResponse(message="Verification email sent.")


@router.post("/verify-email", response_model=MessageResponse)
def verify_email(
    token: str = Body(..., embed=True),
    db: Session = Depends(get_db),
):
    """Validate an email_verification token, mark the account verified, clear the token."""
    from app.security.jwt import verify_email_verification_token
    from app.repositories.user_repository import UserRepository
    from fastapi import HTTPException
    user_id = verify_email_verification_token(token)
    if not user_id:
        raise HTTPException(status_code=400, detail="Invalid or expired verification link.")
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    # Prevent reuse — token must still match what's stored
    if user.email_verification_token != token:
        raise HTTPException(status_code=400, detail="Verification link has already been used.")
    if user.email_verified:
        return MessageResponse(message="Email is already verified.")
    # Mark verified and clear token
    repo.verify_email(user)
    repo.update(user, email_verification_token=None)
    return MessageResponse(message="Email verified successfully.")
