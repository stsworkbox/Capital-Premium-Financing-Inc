"""
Loan Application model — stores all 12 wizard steps in a single table
with JSON columns for complex nested data, plus indexed status/reference fields.
"""
import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import (
    String, Text, DateTime, Enum as SAEnum,
    ForeignKey, JSON, Boolean,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _ref() -> str:
    """Generate a unique application reference e.g. CPF-2024-84312"""
    from random import randint
    year = datetime.now().year
    return f"CPF-{year}-{randint(10000, 99999)}"


class ApplicationStatus(str, enum.Enum):
    draft             = "draft"
    submitted         = "submitted"
    under_review      = "under_review"
    documents_requested = "documents_requested"
    approved          = "approved"
    declined          = "declined"
    funded            = "funded"
    withdrawn         = "withdrawn"


class LoanCategory(str, enum.Enum):
    personal   = "personal"
    business   = "business"
    mortgage   = "mortgage"
    auto       = "auto"
    bridge     = "bridge"
    hard_money = "hard_money"


class LoanApplication(Base):
    __tablename__ = "loan_applications"

    # ── Identity ─────────────────────────────────────────────────────────────
    id: Mapped[str] = mapped_column(
        String(36), primary_key=True,
        default=lambda: str(uuid.uuid4()), index=True
    )
    reference: Mapped[str] = mapped_column(
        String(30), unique=True, index=True, default=_ref
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )

    # ── Status & category ────────────────────────────────────────────────────
    status: Mapped[ApplicationStatus] = mapped_column(
        SAEnum(ApplicationStatus),
        default=ApplicationStatus.draft,
        nullable=False,
        index=True,
    )
    loan_category: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # ── Step 2 — Personal information ────────────────────────────────────────
    first_name:     Mapped[str | None] = mapped_column(String(100), nullable=True)
    last_name:      Mapped[str | None] = mapped_column(String(100), nullable=True)
    middle_name:    Mapped[str | None] = mapped_column(String(100), nullable=True)
    date_of_birth:  Mapped[str | None] = mapped_column(String(20),  nullable=True)
    gender:         Mapped[str | None] = mapped_column(String(50),  nullable=True)
    marital_status: Mapped[str | None] = mapped_column(String(50),  nullable=True)
    nationality:    Mapped[str | None] = mapped_column(String(100), nullable=True)
    ssn_hash:       Mapped[str | None] = mapped_column(String(255), nullable=True)  # bcrypt hash

    # ── Step 3 — Address ─────────────────────────────────────────────────────
    address_line1:  Mapped[str | None] = mapped_column(String(255), nullable=True)
    address_line2:  Mapped[str | None] = mapped_column(String(255), nullable=True)
    city:           Mapped[str | None] = mapped_column(String(100), nullable=True)
    state:          Mapped[str | None] = mapped_column(String(100), nullable=True)
    zip_code:       Mapped[str | None] = mapped_column(String(20),  nullable=True)
    length_of_stay: Mapped[str | None] = mapped_column(String(50),  nullable=True)
    home_ownership: Mapped[str | None] = mapped_column(String(50),  nullable=True)

    # ── Step 4 — Employment ──────────────────────────────────────────────────
    employer_name:     Mapped[str | None] = mapped_column(String(200), nullable=True)
    occupation:        Mapped[str | None] = mapped_column(String(200), nullable=True)
    employment_type:   Mapped[str | None] = mapped_column(String(50),  nullable=True)
    employment_length: Mapped[str | None] = mapped_column(String(50),  nullable=True)
    employer_address:  Mapped[str | None] = mapped_column(String(255), nullable=True)
    employer_phone:    Mapped[str | None] = mapped_column(String(30),  nullable=True)

    # ── Step 5 — Income ──────────────────────────────────────────────────────
    monthly_gross_income: Mapped[str | None] = mapped_column(String(30), nullable=True)
    secondary_income:     Mapped[str | None] = mapped_column(String(30), nullable=True)
    annual_income:        Mapped[str | None] = mapped_column(String(30), nullable=True)
    income_source:        Mapped[str | None] = mapped_column(String(50), nullable=True)
    pay_frequency:        Mapped[str | None] = mapped_column(String(50), nullable=True)
    pay_schedule:         Mapped[str | None] = mapped_column(String(50), nullable=True)
    next_pay_date:        Mapped[str | None] = mapped_column(String(20), nullable=True)
    income_direct_deposit:Mapped[bool | None] = mapped_column(Boolean, nullable=True)

    # ── Step 6 — Loan details ────────────────────────────────────────────────
    loan_amount:             Mapped[str | None] = mapped_column(String(30),  nullable=True)
    loan_purpose:            Mapped[str | None] = mapped_column(String(100), nullable=True)
    repayment_term:          Mapped[str | None] = mapped_column(String(10),  nullable=True)
    preferred_payment_date:  Mapped[str | None] = mapped_column(String(10),  nullable=True)
    applied_before:          Mapped[bool | None] = mapped_column(Boolean,    nullable=True)
    additional_notes:        Mapped[str | None] = mapped_column(Text,        nullable=True)

    # ── Step 7 — Banking (sensitive fields stored as masked/hashed) ──────────
    bank_name:                Mapped[str | None] = mapped_column(String(200), nullable=True)
    account_holder:           Mapped[str | None] = mapped_column(String(200), nullable=True)
    account_number_last4:     Mapped[str | None] = mapped_column(String(4),   nullable=True)  # last 4 only
    account_type:             Mapped[str | None] = mapped_column(String(50),  nullable=True)
    routing_number_hash:      Mapped[str | None] = mapped_column(String(255), nullable=True)  # bcrypt hash
    banking_direct_deposit:   Mapped[bool | None] = mapped_column(Boolean,    nullable=True)
    banking_since:            Mapped[str | None] = mapped_column(String(20),  nullable=True)
    preferred_payment_method: Mapped[str | None] = mapped_column(String(50),  nullable=True)

    # ── Step 8 — References (stored as JSON) ─────────────────────────────────
    references_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Shape: {"reference1": {...}, "reference2": {...}}

    # ── Step 9 — Identity verification ───────────────────────────────────────
    id_type:           Mapped[str | None] = mapped_column(String(50),  nullable=True)
    id_number_hash:    Mapped[str | None] = mapped_column(String(255), nullable=True)
    id_issue_date:     Mapped[str | None] = mapped_column(String(20),  nullable=True)
    id_expiry_date:    Mapped[str | None] = mapped_column(String(20),  nullable=True)
    id_country_issue:  Mapped[str | None] = mapped_column(String(100), nullable=True)
    consents:          Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Shape: {"confirm_correct": T, "authorize_verify": T, "consent_electronic": T}
    esig_name:         Mapped[str | None] = mapped_column(String(200), nullable=True)
    esig_date:         Mapped[str | None] = mapped_column(String(20),  nullable=True)

    # ── Step 10 — Documents (stored as JSON metadata) ────────────────────────
    documents_metadata: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Shape: {"government_id": {"name":..,"size":..,"path":..}, ...}

    # ── Step 11 — Agreements ─────────────────────────────────────────────────
    agreements: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Shape: {"agree_terms": T, "agree_privacy": T, ...}
    final_esig_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    final_esig_date: Mapped[str | None] = mapped_column(String(20),  nullable=True)

    # ── Workflow timestamps ───────────────────────────────────────────────────
    submitted_at:  Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reviewed_at:   Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    decided_at:    Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    funded_at:     Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # ── Internal notes ───────────────────────────────────────────────────────
    admin_notes:     Mapped[str | None] = mapped_column(Text, nullable=True)
    decline_reason:  Mapped[str | None] = mapped_column(Text, nullable=True)

    # ── Timestamps ───────────────────────────────────────────────────────────
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    # ── Relationship ─────────────────────────────────────────────────────────
    user = relationship("User", backref="loan_applications", lazy="select")
