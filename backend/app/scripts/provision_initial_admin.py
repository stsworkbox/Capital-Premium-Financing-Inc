"""One-time, interactive production administrator provisioning.

This module is deliberately not an HTTP endpoint and never accepts a password
through an environment variable or command line.  It must be invoked by an
approved operator from the private backend container after the ledger/audit
schema has been migrated.
"""
from __future__ import annotations

import getpass
import sys

from sqlalchemy import select

from app.core.config import settings
from app.database.base import SessionLocal
from app.models.demo_banking import AdminAuditLog
from app.models.user import User, UserRole
from app.schemas.user import UserCreate
from app.security.hashing import hash_password


def _prompt(label: str) -> str:
    value = input(label).strip()
    if not value:
        raise ValueError("A value is required.")
    return value


def main() -> int:
    if settings.ENVIRONMENT.lower() not in {"production", "prod"}:
        print("Refusing to provision an initial administrator outside production.", file=sys.stderr)
        return 2

    try:
        data = UserCreate(
            email=_prompt("Administrator email: "),
            first_name=_prompt("Administrator first name: "),
            last_name=_prompt("Administrator last name: "),
            password=getpass.getpass("Administrator password: "),
        )
        confirmation = getpass.getpass("Confirm administrator password: ")
        if data.password != confirmation:
            raise ValueError("Passwords do not match.")
    except (EOFError, KeyboardInterrupt):
        print("Administrator provisioning cancelled.", file=sys.stderr)
        return 1
    except ValueError as exc:
        print(f"Administrator provisioning rejected: {exc}", file=sys.stderr)
        return 1

    db = SessionLocal()
    try:
        # The presence of any administrator makes this bootstrap permanently
        # unavailable. Regular administration must thereafter use reviewed,
        # separate operational procedures.
        if db.execute(select(User.id).where(User.role == UserRole.admin).limit(1)).scalar_one_or_none():
            print("An administrator already exists; one-time provisioning is unavailable.", file=sys.stderr)
            return 1
        if db.execute(select(User.id).where(User.email == data.email.lower().strip())).scalar_one_or_none():
            print("The requested administrator email is already registered.", file=sys.stderr)
            return 1

        administrator = User(
            email=data.email.lower().strip(),
            password_hash=hash_password(data.password),
            first_name=data.first_name.strip(),
            last_name=data.last_name.strip(),
            role=UserRole.admin,
            email_verified=True,
            is_active=True,
        )
        db.add(administrator)
        db.flush()
        db.add(AdminAuditLog(
            administrator_id=administrator.id,
            action="initial_administrator_provisioned",
            target_type="user",
            target_id=administrator.id,
            context={"method": "interactive_one_time_provisioning"},
        ))
        db.commit()
        print("Initial administrator provisioned. Verify login through the normal authentication flow.")
        return 0
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
