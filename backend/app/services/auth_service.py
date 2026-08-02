"""
Authentication service — business logic for registration, login,
token refresh, password change, and profile updates.
"""
from __future__ import annotations
import logging
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.user import User, UserRole
from app.repositories.user_repository import UserRepository
from app.schemas.user import (
    UserCreate, UserLogin, UserUpdate,
    TokenResponse, MessageResponse,
)
from app.security.hashing import hash_password, verify_password
from app.security.jwt import (
    create_access_token, create_refresh_token,
    create_password_reset_token, verify_password_reset_token,
    create_email_verification_token, verify_email_verification_token,
    decode_token,
)
from app.core.config import settings

logger = logging.getLogger(__name__)


class AuthService:
    def __init__(self, db: Session) -> None:
        self.repo = UserRepository(db)
        self.db   = db

    # ── Register ──────────────────────────────────────────────────────────────
    def register(self, data: UserCreate) -> User:
        if self.repo.email_exists(data.email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )
        user = self.repo.create(
            email=data.email,
            password_hash=hash_password(data.password),
            first_name=data.first_name,
            last_name=data.last_name,
            phone=data.phone,
        )
        # Generate and store email verification token
        verification_token = create_email_verification_token(user.id)
        self.repo.update(user, email_verification_token=verification_token)

        # Send welcome email with verification link
        try:
            from app.utils.email import send_welcome_email_with_verification
            send_welcome_email_with_verification(
                user.email, user.first_name, verification_token
            )
        except Exception as exc:
            logger.warning("Welcome email failed for %s: %s", user.email, exc)
        return user

    # ── Login ─────────────────────────────────────────────────────────────────
    def login(self, data: UserLogin) -> TokenResponse:
        user = self.repo.get_by_email(data.email)
        # Constant-time: always run verify_password even if user is None
        if not user or not verify_password(data.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated. Contact support.",
            )
        return self._issue_tokens(user)

    # ── Token refresh ─────────────────────────────────────────────────────────
    def refresh(self, refresh_token: str) -> TokenResponse:
        exc = HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
        )
        try:
            payload = decode_token(refresh_token)
            if payload.get("type") != "refresh":
                raise exc
            user_id: str = payload["sub"]
        except Exception:
            raise exc

        user = self.repo.get_by_id(user_id)
        if not user or user.refresh_token != refresh_token:
            raise exc
        return self._issue_tokens(user)

    # ── Logout ────────────────────────────────────────────────────────────────
    def logout(self, user: User) -> None:
        self.repo.set_refresh_token(user, None)

    # ── Forgot password ───────────────────────────────────────────────────────
    def forgot_password(self, email: str) -> MessageResponse:
        """Always returns success to prevent user enumeration."""
        user = self.repo.get_by_email(email)
        if user and user.is_active:
            token = create_password_reset_token(user.email)
            self.repo.set_password_reset_token(user, token)
            try:
                from app.utils.email import send_password_reset_email
                send_password_reset_email(user.email, user.first_name, token)
            except Exception as exc:
                logger.warning("Reset email failed for %s: %s", user.email, exc)
        return MessageResponse(
            message="If that email is registered a reset link has been sent."
        )

    # ── Reset password ────────────────────────────────────────────────────────
    def reset_password(self, token: str, new_password: str) -> MessageResponse:
        email = verify_password_reset_token(token)
        if not email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Reset link is invalid or has expired.",
            )
        user = self.repo.get_by_email(email)
        if not user or user.password_reset_token != token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Reset link has already been used or is invalid.",
            )
        self.repo.set_password(user, hash_password(new_password))
        return MessageResponse(message="Password reset successfully.")

    # ── Change password ───────────────────────────────────────────────────────
    def change_password(
        self, user: User, current_password: str, new_password: str
    ) -> MessageResponse:
        if not verify_password(current_password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect.",
            )
        self.repo.set_password(user, hash_password(new_password))
        return MessageResponse(message="Password changed successfully.")

    # ── Update profile ────────────────────────────────────────────────────────
    def update_profile(self, user: User, data: UserUpdate) -> User:
        updates = data.model_dump(exclude_none=True)
        return self.repo.update(user, **updates)

    # ── Get current user ──────────────────────────────────────────────────────
    def get_current_user(self, access_token: str) -> User:
        exc = HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )
        try:
            payload = decode_token(access_token)
            if payload.get("type") != "access":
                raise exc
            user_id: str = payload["sub"]
        except Exception:
            raise exc

        user = self.repo.get_by_id(user_id)
        if not user:
            raise exc
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated.",
            )
        return user

    # ── Seed admin ────────────────────────────────────────────────────────────
    def ensure_admin_exists(self) -> None:
        if not self.repo.email_exists(settings.ADMIN_EMAIL):
            self.repo.create(
                email=settings.ADMIN_EMAIL,
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                first_name="Admin",
                last_name="Capital",
                role=UserRole.admin,
            )
            logger.info("Admin account seeded: %s", settings.ADMIN_EMAIL)

    # ── Internal ──────────────────────────────────────────────────────────────
    def _issue_tokens(self, user: User) -> TokenResponse:
        access  = create_access_token(user.id)
        refresh = create_refresh_token(user.id)
        self.repo.set_refresh_token(user, refresh)
        return TokenResponse(access_token=access, refresh_token=refresh)
