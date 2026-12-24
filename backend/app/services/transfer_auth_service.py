"""Transfer authentication code service.

Generates, stores, delivers, and validates one-time codes for high-value
demonstration transfers.

Security properties
-------------------
- Codes are generated with secrets.token_hex(4) → 8 hex characters (32-bit entropy).
- Only the SHA-256 hash is persisted; the plaintext is never stored or returned.
- Each code expires after AUTH_CODE_TTL_MINUTES minutes.
- After AUTH_CODE_MAX_ATTEMPTS failed verifications the code is voided
  automatically, preventing brute-force.
- A code is single-use: is_used is set True on first successful verification.
- Codes are delivered through the user's registered email channel only;
  they are never echoed in any API response.
- Request to verify a code that is expired, used, voided, or over the attempt
  limit always returns a generic failure message to prevent oracle attacks.
"""
from __future__ import annotations

import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.demo_banking import (
    AuthCodePurpose, DemoAccount, DemoTransfer, TransactionAuthCode, TransferStatus,
)
from app.models.user import User

logger = logging.getLogger(__name__)

# ── Policy constants (match demo_banking_service.py) ─────────────────────────
AUTH_CODE_TTL_MINUTES: int = 10
AUTH_CODE_MAX_ATTEMPTS: int = 3


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _hash_code(plaintext: str) -> str:
    return hashlib.sha256(plaintext.encode("utf-8")).hexdigest()


class TransferAuthService:
    def __init__(self, db: Session) -> None:
        self.db = db

    # ── Request a code ─────────────────────────────────────────────────────

    def request_code(self, user: User, transfer_id: str) -> dict:
        """
        Generate and deliver a one-time authentication code for the given
        pending transfer.

        Rules:
        - Transfer must belong to the requesting user.
        - Transfer must be in 'pending' status.
        - Any previous unexpired, unused code for this transfer is voided first.
        - The plaintext code is sent via email, never returned in the response.

        Returns a dict with delivery_channel, expires_in_seconds, max_attempts,
        and a user-facing message. The code itself is NOT included.
        """
        transfer = self._load_transfer_for_user(user, transfer_id)

        if transfer.status != TransferStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Authentication codes can only be requested for pending transfers.",
            )

        sender_account = self.db.execute(
            select(DemoAccount).where(DemoAccount.id == transfer.sender_account_id)
        ).scalar_one_or_none()
        if not sender_account:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sender account not found.")

        # Void any existing active codes for this transfer.
        existing_codes = self.db.execute(
            select(TransactionAuthCode).where(
                TransactionAuthCode.transfer_id == transfer_id,
                TransactionAuthCode.is_used.is_(False),
                TransactionAuthCode.is_voided.is_(False),
            )
        ).scalars().all()
        for code in existing_codes:
            code.is_voided = True

        # Generate new code.
        plaintext = secrets.token_hex(4).upper()   # 8 hex chars, e.g. "A3F2C10E"
        expires_at = _now() + timedelta(minutes=AUTH_CODE_TTL_MINUTES)

        auth_code = TransactionAuthCode(
            account_id=sender_account.id,
            user_id=user.id,
            purpose=AuthCodePurpose.transfer_auth,
            transfer_id=transfer.id,
            code_hash=_hash_code(plaintext),
            delivery_channel="email",
            expires_at=expires_at,
            max_attempts=AUTH_CODE_MAX_ATTEMPTS,
        )
        self.db.add(auth_code)
        self.db.commit()

        # Deliver via email — failure is logged but does not abort the request.
        self._deliver_code(user, plaintext, transfer.reference)

        return {
            "transfer_id": transfer_id,
            "delivery_channel": "email",
            "expires_in_seconds": AUTH_CODE_TTL_MINUTES * 60,
            "max_attempts": AUTH_CODE_MAX_ATTEMPTS,
            "message": (
                f"A verification code has been sent to your registered email address. "
                f"It expires in {AUTH_CODE_TTL_MINUTES} minutes."
            ),
        }

    # ── Verify a code ──────────────────────────────────────────────────────

    def verify_code(self, user: User, transfer_id: str, plaintext: str) -> dict:
        """
        Verify a one-time code against the stored hash.

        On success: marks the code as used and the transfer as verified
        (auth_verified_at set). Returns verified=True.

        On failure: increments attempt count, voids the code when max_attempts
        is reached, returns verified=False with a generic message.
        """
        transfer = self._load_transfer_for_user(user, transfer_id)

        if transfer.status != TransferStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This transfer is no longer pending.",
            )

        auth_code = self.db.execute(
            select(TransactionAuthCode).where(
                TransactionAuthCode.transfer_id == transfer_id,
                TransactionAuthCode.user_id == user.id,
                TransactionAuthCode.is_used.is_(False),
                TransactionAuthCode.is_voided.is_(False),
            )
            .order_by(TransactionAuthCode.created_at.desc())
            .limit(1)
        ).scalar_one_or_none()

        # Always return the same failure message regardless of reason (oracle-safe).
        failure_msg = "Verification failed. Please check the code and try again, or request a new one."

        if not auth_code:
            return {"transfer_id": transfer_id, "verified": False, "message": failure_msg}

        # Expiry check — handle SQLite naive datetimes gracefully.
        expires = auth_code.expires_at
        now = _now()
        if expires.tzinfo is None:
            # SQLite stores naive datetimes; compare without timezone.
            now = now.replace(tzinfo=None)
        if now > expires:
            auth_code.is_voided = True
            self.db.commit()
            return {"transfer_id": transfer_id, "verified": False, "message": failure_msg}

        # Attempt-limit check.
        if auth_code.attempts >= auth_code.max_attempts:
            auth_code.is_voided = True
            self.db.commit()
            return {"transfer_id": transfer_id, "verified": False, "message": failure_msg}

        # Hash comparison.
        if _hash_code(plaintext.strip().upper()) != auth_code.code_hash:
            auth_code.attempts += 1
            if auth_code.attempts >= auth_code.max_attempts:
                auth_code.is_voided = True
            self.db.commit()
            return {"transfer_id": transfer_id, "verified": False, "message": failure_msg}

        # Success.
        auth_code.is_used = True
        transfer.auth_verified_at = _now()
        self.db.commit()

        return {
            "transfer_id": transfer_id,
            "verified": True,
            "message": "Verification successful. You may now confirm your transfer.",
        }

    # ── Private helpers ────────────────────────────────────────────────────

    def _load_transfer_for_user(self, user: User, transfer_id: str) -> DemoTransfer:
        transfer = self.db.execute(
            select(DemoTransfer).where(DemoTransfer.id == transfer_id)
        ).scalar_one_or_none()
        if not transfer:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transfer not found.")
        # Verify the requesting user owns the sender account.
        sender_account = self.db.execute(
            select(DemoAccount).where(DemoAccount.id == transfer.sender_account_id)
        ).scalar_one_or_none()
        if not sender_account or sender_account.user_id != user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not own this transfer.")
        return transfer

    def _deliver_code(self, user: User, plaintext: str, transfer_reference: str) -> None:
        """Send the plaintext code to the user's email. Failure is non-fatal."""
        try:
            from app.utils.email import send_transfer_auth_code_email
            send_transfer_auth_code_email(
                email=user.email,
                first_name=user.first_name,
                code=plaintext,
                transfer_reference=transfer_reference,
                expires_minutes=AUTH_CODE_TTL_MINUTES,
            )
        except Exception as exc:
            logger.warning(
                "Transfer auth code email failed for user %s, transfer %s: %s",
                user.id, transfer_reference, exc,
            )
