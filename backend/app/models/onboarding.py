"""Minimal, non-financial customer onboarding records.

The platform accepts only profile details and clearly labelled *sample* documents.
It deliberately has no fields for government ID numbers, payment cards, bank
account numbers, or a real KYC/verification decision.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class CustomerOnboardingProfile(Base):
    __tablename__ = "customer_onboarding_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    middle_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    date_of_birth: Mapped[str] = mapped_column(String(10), nullable=False)
    residence_country: Mapped[str] = mapped_column(String(100), nullable=False)
    nationality: Mapped[str | None] = mapped_column(String(100), nullable=True)
    address_line1: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    state_region: Mapped[str] = mapped_column(String(100), nullable=False)
    postal_code: Mapped[str] = mapped_column(String(24), nullable=False)
    address_country: Mapped[str] = mapped_column(String(100), nullable=False)
    employment_status: Mapped[str] = mapped_column(String(64), nullable=False)
    occupation: Mapped[str] = mapped_column(String(100), nullable=False)
    employer_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    monthly_income_range: Mapped[str] = mapped_column(String(64), nullable=False)
    income_source_category: Mapped[str] = mapped_column(String(100), nullable=False)
    preferred_account_type: Mapped[str] = mapped_column(String(64), nullable=False, default="everyday")
    display_currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    email_notifications: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    onboarding_status: Mapped[str] = mapped_column(String(32), nullable=False, default="document_required")
    sample_document_status: Mapped[str] = mapped_column(String(32), nullable=False, default="not_submitted")
    # Internal review metadata is never included in the customer response.
    reviewed_by_administrator_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    internal_review_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    customer_status_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    terms_accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    privacy_accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)
    # Billing address — nullable; NULL means not yet provided.
    billing_address_line1: Mapped[str | None] = mapped_column(String(200), nullable=True)
    billing_address_line2: Mapped[str | None] = mapped_column(String(200), nullable=True)
    billing_city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    billing_state_region: Mapped[str | None] = mapped_column(String(100), nullable=True)
    billing_postal_code: Mapped[str | None] = mapped_column(String(24), nullable=True)
    billing_country: Mapped[str | None] = mapped_column(String(100), nullable=True)


class OnboardingSampleDocument(Base):
    __tablename__ = "onboarding_sample_documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    profile_id: Mapped[str] = mapped_column(String(36), ForeignKey("customer_onboarding_profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    document_type: Mapped[str] = mapped_column(String(64), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    original_name: Mapped[str] = mapped_column(String(255), nullable=False)
    content_type: Mapped[str] = mapped_column(String(80), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="sample_received")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class OnboardingAuditEvent(Base):
    __tablename__ = "onboarding_audit_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    action: Mapped[str] = mapped_column(String(80), nullable=False)
    context: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
