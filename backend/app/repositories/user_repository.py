"""
User repository — all database access for User entities.
Uses synchronous SQLAlchemy 2.x sessions (compatible with FastAPI's sync dependencies).
"""
from __future__ import annotations
from typing import Sequence
from sqlalchemy.orm import Session
from sqlalchemy import select, func
from app.models.user import User, UserRole


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    # ── Create ────────────────────────────────────────────────────────────────
    def create(
        self,
        *,
        email: str,
        password_hash: str,
        first_name: str,
        last_name: str,
        phone: str | None = None,
        role: UserRole = UserRole.customer,
    ) -> User:
        user = User(
            email=email.lower().strip(),
            password_hash=password_hash,
            first_name=first_name.strip(),
            last_name=last_name.strip(),
            phone=phone,
            role=role,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    # ── Read ──────────────────────────────────────────────────────────────────
    def get_by_id(self, user_id: str) -> User | None:
        return self.db.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email.lower().strip())
        return self.db.execute(stmt).scalar_one_or_none()

    def list_all(
        self,
        *,
        skip: int = 0,
        limit: int = 20,
        role: UserRole | None = None,
        is_active: bool | None = None,
    ) -> Sequence[User]:
        stmt = select(User)
        if role is not None:
            stmt = stmt.where(User.role == role)
        if is_active is not None:
            stmt = stmt.where(User.is_active == is_active)
        stmt = stmt.offset(skip).limit(limit).order_by(User.created_at.desc())
        return self.db.execute(stmt).scalars().all()

    def count(self) -> int:
        return self.db.execute(select(func.count(User.id))).scalar_one()

    def search(self, query: str, *, skip: int = 0, limit: int = 20) -> Sequence[User]:
        q = f"%{query.lower()}%"
        stmt = (
            select(User)
            .where(
                (func.lower(User.email).like(q))
                | (func.lower(User.first_name).like(q))
                | (func.lower(User.last_name).like(q))
            )
            .offset(skip)
            .limit(limit)
        )
        return self.db.execute(stmt).scalars().all()

    # ── Update ────────────────────────────────────────────────────────────────
    def update(self, user: User, **fields) -> User:
        for k, v in fields.items():
            if hasattr(user, k):   # allow None — callers may explicitly clear fields
                setattr(user, k, v)
                setattr(user, k, v)
        self.db.commit()
        self.db.refresh(user)
        return user

    def set_refresh_token(self, user: User, token: str | None) -> None:
        user.refresh_token = token
        self.db.commit()

    def set_password_reset_token(self, user: User, token: str | None) -> None:
        user.password_reset_token = token
        self.db.commit()

    def set_password(self, user: User, password_hash: str) -> None:
        user.password_hash = password_hash
        user.password_reset_token = None
        user.refresh_token = None  # invalidate sessions
        self.db.commit()

    def verify_email(self, user: User) -> None:
        user.email_verified = True
        self.db.commit()

    def deactivate(self, user: User) -> None:
        user.is_active = False
        self.db.commit()

    # ── Delete ────────────────────────────────────────────────────────────────
    def delete(self, user: User) -> None:
        self.db.delete(user)
        self.db.commit()

    # ── Existence check ───────────────────────────────────────────────────────
    def email_exists(self, email: str) -> bool:
        stmt = select(func.count(User.id)).where(User.email == email.lower().strip())
        return self.db.execute(stmt).scalar_one() > 0
