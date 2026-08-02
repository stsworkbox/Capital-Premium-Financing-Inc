"""
FastAPI dependency factories — injected into route handlers.
"""
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.database.base import get_db
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login/form")


# ─── DB session ───────────────────────────────────────────────────────────────

def db_session() -> Session:           # alias kept for clarity
    yield from get_db()


# ─── Current user ─────────────────────────────────────────────────────────────

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    svc = AuthService(db)
    return svc.get_current_user(token)


def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )
    return current_user


def require_admin(
    current_user: User = Depends(get_current_active_user),
) -> User:
    if current_user.role != UserRole.admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return current_user


def require_advisor_or_admin(
    current_user: User = Depends(get_current_active_user),
) -> User:
    if current_user.role not in (UserRole.admin, UserRole.advisor):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Advisor or Admin access required.",
        )
    return current_user
