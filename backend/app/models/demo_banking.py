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


def _demo_account_number() -> str:
    """Generate a unique 12-digit numeric account number.

    Uses the first 10 digits of a UUID integer plus a simple Luhn-style
    check digit so the number is visually distinct per account and always
    exactly 12 digits long (zero-padded if needed).

    The result is a plain string of 12 decimal digits, e.g. '482031957264'.
    It is stored in the account_number column alongside the existing
    account_identifier (which is kept for transfer lookups).
    """
    raw = str(uuid.uuid4().int)[:11].zfill(11)   # 11 digits, zero-padded
    # Simple check digit: sum of digits mod 10
    check = str(sum(int(d) for d in raw) % 10)
    return raw + check                             # 12 digits total


def _reference(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:14].upper()}"


class AccountType(str, enum.Enum):
    checking = "checking"
    savings = "savings"


class LedgerEntryType(str, enum.Enum):
    admin_credit = "admin_credit"
    transfer_debit = "transfer_debit"
    transfer_credit = "transfer_credit"
    fee_debit = "fee_debit"
    withdrawal_reservation = "withdrawal_reservation"
    withdrawal_release = "withdrawal_release"
    withdrawal_simulated_completion = "withdrawal_simulated_completion"


class TransferStatus(str, enum.Enum):
    """Lifecycle stages for a demonstration transfer."""
    pending = "pending"           # created, auth code required (if applicable)
    processing = "processing"     # auth verified, being applied to ledger
    completed = "completed"       # all ledger entries committed
    failed = "failed"             # insufficient funds or auth failure
    cancelled = "cancelled"       # voided before completion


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


class FeeType(str, enum.Enum):
    """
    Permitted fee categories.  Each must be explicitly enabled by an
    administrator before it can be applied to any transaction.

    COT  — Cost of Transfer   : flat or percentage charge applied when a
                                transfer is executed.
    TAX  — Tax                : applicable withholding or transaction tax.
    IMF  — IMF Charge         : international monetary facilitation levy.
    DEM  — Demurrage          : holding/delay charge on reserved funds.
    ATC  — Authentication     : cost associated with the auth-code step.

    None of these percentages or amounts are invented here; they are only
    applied when an administrator has explicitly created an enabled
    FeeConfiguration row for the account.
    """
    COT = "COT"
    TAX = "TAX"
    IMF = "IMF"
    DEM = "DEM"
    ATC = "ATC"


class AuthCodePurpose(str, enum.Enum):
    transfer_auth = "transfer_auth"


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
    account_number: Mapped[str] = mapped_column(String(12), unique=True, index=True, default=_demo_account_number, nullable=False)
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

    status          : TransferStatus lifecycle (pending → processing → completed/failed/cancelled)
    sender_opening_balance   : balance before debit (snapshot at time of execution)
    sender_closing_balance   : balance after debit + all fees
    total_fees_charged       : sum of all TransactionFee rows for this transfer
    auth_required   : True when an auth code was required for this transfer
    auth_verified_at: timestamp when the auth code was successfully verified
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
    # Transaction progression
    status: Mapped[TransferStatus] = mapped_column(SAEnum(TransferStatus), nullable=False, default=TransferStatus.pending, index=True)
    failure_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # Balance snapshot — recorded atomically when the transfer completes
    sender_opening_balance: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    sender_closing_balance: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    total_fees_charged: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    # Authentication
    auth_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    auth_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)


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


# ── Fee configuration ──────────────────────────────────────────────────────────

class FeeConfiguration(Base):
    """
    Administrator-defined fee rule for a specific account.

    A fee is only applied when:
      - is_enabled is True
      - the matching FeeType is referenced in a transfer's fee list

    Amounts and percentages are stored exactly as entered by the administrator;
    this model does NOT invent or default any value.

    fee_type        : one of the FeeType enum values
    is_flat         : True → fee_amount is a fixed currency amount
                      False → fee_amount is a percentage (e.g. 1.5 = 1.5 %)
    fee_amount      : must be > 0 and explicitly set by admin
    description     : human-readable label disclosed to the account holder
    is_enabled      : False means this fee config exists but is currently inactive
    """
    __tablename__ = "fee_configurations"
    __table_args__ = (
        CheckConstraint("fee_amount > 0", name="ck_fee_configurations_amount_positive"),
        CheckConstraint(
            "fee_type IN ('COT','TAX','IMF','DEM','ATC')",
            name="ck_fee_configurations_type",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    account_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="CASCADE"), index=True, nullable=False)
    fee_type: Mapped[FeeType] = mapped_column(SAEnum(FeeType), nullable=False, index=True)
    is_flat: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    fee_amount: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    description: Mapped[str] = mapped_column(String(300), nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)
    created_by_administrator_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)


class TransactionFee(Base):
    """
    A single applied fee entry linked to a specific transfer.

    One row per fee actually charged.  The corresponding ledger entry is
    referenced by ledger_entry_id so the ledger remains the single source of
    truth.
    """
    __tablename__ = "transaction_fees"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_transaction_fees_amount_positive"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    transfer_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_transfers.id", ondelete="RESTRICT"), index=True, nullable=False)
    fee_configuration_id: Mapped[str] = mapped_column(String(36), ForeignKey("fee_configurations.id", ondelete="RESTRICT"), nullable=False)
    fee_type: Mapped[FeeType] = mapped_column(SAEnum(FeeType), nullable=False, index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    description: Mapped[str] = mapped_column(String(300), nullable=False)
    ledger_entry_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("demo_ledger_entries.id", ondelete="RESTRICT"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


# ── Transfer authentication codes ─────────────────────────────────────────────

class TransactionAuthCode(Base):
    """
    Server-generated one-time code that must be verified before a transfer
    requiring authentication can proceed.

    Rules enforced by the service:
    - Code is generated server-side using secrets.token_hex; never echoed back.
    - Only the SHA-256 hash is stored here.
    - Expires after AUTH_CODE_TTL_MINUTES (configurable, default 10 min).
    - After AUTH_CODE_MAX_ATTEMPTS failed verifications the code is voided.
    - A code is single-use: is_used is set True on first successful verification.
    - Codes are delivered through the user's registered delivery channel
      (email or SMS) — never displayed in an API response.
    """
    __tablename__ = "transaction_auth_codes"
    __table_args__ = (
        CheckConstraint("attempts >= 0", name="ck_auth_codes_attempts_nonneg"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    account_id: Mapped[str] = mapped_column(String(36), ForeignKey("demo_accounts.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    purpose: Mapped[AuthCodePurpose] = mapped_column(SAEnum(AuthCodePurpose), nullable=False)
    # transfer_id is set when the code is tied to a specific pending transfer.
    transfer_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("demo_transfers.id", ondelete="CASCADE"), nullable=True, index=True)
    code_hash: Mapped[str] = mapped_column(String(64), nullable=False)   # SHA-256 hex of the plaintext code
    delivery_channel: Mapped[str] = mapped_column(String(16), nullable=False, default="email")  # "email" | "sms"
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    is_used: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_voided: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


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
