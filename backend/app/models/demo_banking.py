"""Database-backed, non-financial simulation records.

These models intentionally represent only demonstration data. They do not map to
bank accounts, payment instructions, or external financial providers.
"""
import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import Boolean, CheckConstraint, DateTime, Enum as SAEnum, ForeignKey, Integer, JSON, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _demo_account_identifier() -> str:
    return f"DBDA-DEMO-{uuid.uuid4().hex[:12].upper()}"


def _reference(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:14].upper()}"


class AccountType(str, enum.Enum):
    checking = "checking"
    savings = "savings"


class LedgerEntryType(str, enum.Enum):
    admin_credit = "admin_credit"
    transfer_debit = "transfer_debit"
    transfer_credit = "transfer_credit"
    withdrawal_reservation = "withdrawal_reservation"
    withdrawal_release = "withdrawal_release"
    withdrawal_simulated_completion = "withdrawal_simulated_completion"


class WithdrawalStatus(str, enum.Enum):
    on_hold = "on_hold"
    resolved_simulated = "resolved_simulated"
    rejected = "rejected"
    cancelled = "cancelled"


class WithdrawalEventType(str, enum.Enum):
    requested = "requested"
    reached_hold = "reached_hold"
    internal_note = "internal_note"
    customer_response = "customer_response"
    resolved_simulated = "resolved_simulated"
    rejected = "rejected"
    cancelled = "cancelled"


class DepositRequestStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class DemoAccount(Base):
    __tablename__ = "demo_accounts"
    __table_args__ = (
        CheckConstraint("available_balance >= 0", name="ck_demo_accounts_available_nonnegative"),
        CheckConstraint("reserved_balance >= 0", name="ck_demo_accounts_reserved_nonnegative"),
        UniqueConstraint("user_id", "account_type", name="uq_demo_accounts_user_account_type"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    account_type: Mapped[str] = mapped_column(String(16), nullable=False, default=AccountType.checking.value, index=True)
    account_identifier: Mapped[str] = mapped_column(String(32), unique=True, index=True, default=_demo_account_identifier, nullable=False)
    available_balance: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0.00"), nullable=False)
    reserved_balance: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0.00"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)


class DemoLedgerEntry(Base):
    __tablename__ = "demo_ledger_entries"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_demo_ledger_amount_positive"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    account_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="RESTRICT"), index=True, nullable=False)
    reference: Mapped[str] = mapped_column(String(32), unique=True, index=True, default=lambda: _reference("DL"), nullable=False)
    entry_type: Mapped[LedgerEntryType] = mapped_column(SAEnum(LedgerEntryType), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    available_delta: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    reserved_delta: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    created_by_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    withdrawal_request_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("demo_withdrawal_requests.id", ondelete="RESTRICT"), index=True, nullable=True)
    transfer_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("demo_transfers.id", ondelete="RESTRICT"), index=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class DemoTransfer(Base):
    """An internal, completed demonstration transfer with paired ledger entries.

    The transfer is entirely local simulation data.  Its two associated ledger
    entries are the source of truth for the debit and credit effects.
    """
    __tablename__ = "demo_transfers"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_demo_transfers_amount_positive"),
        CheckConstraint("sender_account_id <> recipient_account_id", name="ck_demo_transfers_distinct_accounts"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    sender_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="RESTRICT"), index=True, nullable=False)
    recipient_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="RESTRICT"), index=True, nullable=False)
    reference: Mapped[str] = mapped_column(String(32), unique=True, index=True, default=lambda: _reference("DT"), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class DemoCredit(Base):
    __tablename__ = "demo_credits"
    __table_args__ = (CheckConstraint("amount > 0", name="ck_demo_credits_amount_positive"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    account_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="RESTRICT"), index=True, nullable=False)
    ledger_entry_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_ledger_entries.id", ondelete="RESTRICT"), unique=True, nullable=False)
    administrator_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True, nullable=False)
    reference: Mapped[str] = mapped_column(String(32), unique=True, index=True, default=lambda: _reference("DC"), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class DemoDepositRequest(Base):
    """A customer-submitted, administrator-reviewed non-monetary credit request."""
    __tablename__ = "demo_deposit_requests"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_demo_deposit_requests_amount_positive"),
        CheckConstraint("status IN ('pending', 'approved', 'rejected')", name="ck_demo_deposit_requests_status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    account_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="RESTRICT"), index=True, nullable=False)
    requester_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True, nullable=False)
    reference: Mapped[str] = mapped_column(String(32), unique=True, index=True, default=lambda: _reference("DR"), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(16), default=DepositRequestStatus.pending.value, index=True, nullable=False)
    reviewed_by_administrator_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    credit_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("demo_credits.id", ondelete="RESTRICT"), unique=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)


class DemoWithdrawalRequest(Base):
    __tablename__ = "demo_withdrawal_requests"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_demo_withdrawals_amount_positive"),
        CheckConstraint("progress_percent >= 0 AND progress_percent <= 100", name="ck_demo_withdrawals_progress_range"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    account_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="RESTRICT"), index=True, nullable=False)
    requester_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True, nullable=False)
    reference: Mapped[str] = mapped_column(String(32), unique=True, index=True, default=lambda: _reference("DW"), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    destination_label: Mapped[str] = mapped_column(String(160), nullable=False)
    status: Mapped[WithdrawalStatus] = mapped_column(SAEnum(WithdrawalStatus), default=WithdrawalStatus.on_hold, index=True, nullable=False)
    progress_percent: Mapped[int] = mapped_column(Integer, default=47, nullable=False)
    customer_support_response: Mapped[str | None] = mapped_column(Text, nullable=True)
    resolved_by_administrator_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)


class DemoWithdrawalEvent(Base):
    __tablename__ = "demo_withdrawal_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    withdrawal_request_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_withdrawal_requests.id", ondelete="RESTRICT"), index=True, nullable=False)
    event_type: Mapped[WithdrawalEventType] = mapped_column(SAEnum(WithdrawalEventType), nullable=False)
    actor_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    progress_percent: Mapped[int | None] = mapped_column(Integer, nullable=True)
    internal_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    customer_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class AdminAuditLog(Base):
    __tablename__ = "admin_audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    administrator_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True, nullable=False)
    action: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    target_type: Mapped[str] = mapped_column(String(80), nullable=False)
    target_id: Mapped[str] = mapped_column(String(36), index=True, nullable=False)
    context: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class OpenAccountRequestStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class OpenAccountRequest(Base):
    """Customer request to open an additional account type (checking or savings)."""
    __tablename__ = "open_account_requests"
    __table_args__ = (
        CheckConstraint("account_type IN ('checking','savings')", name="ck_open_account_requests_type"),
        CheckConstraint("status IN ('pending','approved','rejected')", name="ck_open_account_requests_status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    account_type: Mapped[str] = mapped_column(String(16), nullable=False)
    reference: Mapped[str] = mapped_column(String(32), unique=True, index=True, default=lambda: _reference("OAR"), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default=OpenAccountRequestStatus.pending.value, index=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reviewed_by_administrator_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    provisioned_account_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)
