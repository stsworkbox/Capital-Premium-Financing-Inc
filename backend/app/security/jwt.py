from datetime import datetime, timedelta, timezone
import hashlib
from typing import Any
from jose import JWTError, jwt
from app.core.config import settings


def _now() -> datetime:
    return datetime.now(timezone.utc)


def create_access_token(subject: Any) -> str:
    exp = _now() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": str(subject), "exp": exp, "type": "access"},
                      settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(subject: Any) -> str:
    exp = _now() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    return jwt.encode({"sub": str(subject), "exp": exp, "type": "refresh"},
                      settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_password_reset_token(email: str) -> str:
    exp = _now() + timedelta(minutes=30)
    return jwt.encode({"sub": email, "exp": exp, "type": "reset"},
                      settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])


def token_fingerprint(token: str) -> str:
    """Store one-way fingerprints of bearer tokens, never the bearer token itself."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def verify_password_reset_token(token: str) -> str | None:
    try:
        payload = decode_token(token)
        if payload.get("type") != "reset":
            return None
        return payload.get("sub")
    except JWTError:
        return None


def create_email_verification_token(user_id: str) -> str:
    """72-hour token for email address verification."""
    exp = _now() + timedelta(hours=72)
    return jwt.encode(
        {"sub": str(user_id), "exp": exp, "type": "email_verification"},
        settings.SECRET_KEY, algorithm=settings.ALGORITHM,
    )


def verify_email_verification_token(token: str) -> str | None:
    """Returns user_id string on success, None on failure/wrong type."""
    try:
        payload = decode_token(token)
        if payload.get("type") != "email_verification":
            return None
        return payload.get("sub")
    except JWTError:
        return None
