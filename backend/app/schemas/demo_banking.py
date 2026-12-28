"""Request and response contracts for the database-backed demonstration ledger."""
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.demo_banking import FeeType, LedgerEntryType, TransferStatus, WithdrawalStatus

MAX_DEMO_AMOUNT = Decimal("1000000000.00")


def _amount(value: Decimal) -> Decimal:
    try:
        normalized = Decimal(value).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise ValueError("Amount must be a valid decimal value.") from exc
    if not normalized.is_finite() or normalized <= 0 or normalized > MAX_DEMO_AMOUNT:
        raise ValueError("Amount must be greater than 0 and within the demonstration limit.")
    return normalized


# ── Request schemas ───────────────────────────────────────────────────────────

class DemoCreditCreate(BaseModel):
    amount: Decimal
    description: str = Field(min_length=3, max_length=500)
    idempotency_key: UUID

    @field_validator("amount")
    @classmethod
    def amount_is_safe(cls, value: Decimal) -> Decimal:
        return _amount(value)


class DemoDepositRequestCreate(BaseModel):
    amount: Decimal
    description: str | None = Field(default=None, max_length=500)
    idempotency_key: UUID
    # Optional: customer specifies which account to credit. Required when the
    # customer holds multiple account types (checking + savings). Ignored for
    # single-account customers (defaults to their only account).
    account_id: str | None = Field(default=None, description="Target demo account ID. Required when customer holds multiple accounts.")

    @field_validator("amount")
    @classmethod
    def amount_is_safe(cls, value: Decimal) -> Decimal:
        return _amount(value)

    @field_validator("description")
    @classmethod
    def description_is_safe(cls, value: str | None) -> str | None:
        value = value.strip() if value else None
        return value or None


class DemoDepositRequestAdminUpdate(BaseModel):
    action: Literal["approve", "reject"]
    rejection_reason: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def rejection_reason_is_present(self) -> "DemoDepositRequestAdminUpdate":
        self.rejection_reason = self.rejection_reason.strip() if self.rejection_reason else None
        if self.action == "reject" and not self.rejection_reason:
            raise ValueError("A rejection reason is required.")
        return self


class DemoWithdrawalCreate(BaseModel):
    amount: Decimal
    destination_label: str = Field(min_length=3, max_length=160)
    idempotency_key: UUID
    account_id: str | None = Field(default=None, description="Source demo account ID. Required when customer holds multiple accounts.")

    @field_validator("amount")
    @classmethod
    def amount_is_safe(cls, value: Decimal) -> Decimal:
        return _amount(value)


class DemoTransferCreate(BaseModel):
    recipient_account_identifier: str = Field(min_length=8, max_length=32)
    amount: Decimal
    description: str = Field(min_length=3, max_length=500)
    idempotency_key: UUID
    account_id: str | None = Field(default=None, description="Sender demo account ID. Required when customer holds multiple accounts.")

    @field_validator("recipient_account_identifier")
    @classmethod
    def recipient_identifier_is_safe(cls, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized.startswith("DBDA-DEMO-"):
            raise ValueError("Enter a valid demonstration account identifier.")
        return normalized

    @field_validator("amount")
    @classmethod
    def amount_is_safe(cls, value: Decimal) -> Decimal:
        return _amount(value)


class DemoWithdrawalAdminUpdate(BaseModel):
    action: Literal["add_note", "respond", "resolve_simulated", "reject", "cancel"]
    internal_note: str | None = Field(default=None, max_length=2000)
    customer_message: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def note_or_response_is_present(self) -> "DemoWithdrawalAdminUpdate":
        if self.internal_note is not None:
            self.internal_note = self.internal_note.strip()
        if self.customer_message is not None:
            self.customer_message = self.customer_message.strip()
        if self.action == "add_note" and not self.internal_note:
            raise ValueError("An internal note is required.")
        if self.action == "respond" and not self.customer_message:
            raise ValueError("A customer-facing response is required.")
        return self


class OpenAccountRequestCreate(BaseModel):
    account_type: Literal["checking", "savings"]
    idempotency_key: UUID


class OpenAccountRequestAdminUpdate(BaseModel):
    action: Literal["approve", "reject"]
    rejection_reason: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def rejection_reason_required(self) -> "OpenAccountRequestAdminUpdate":
        self.rejection_reason = self.rejection_reason.strip() if self.rejection_reason else None
        if self.action == "reject" and not self.rejection_reason:
            raise ValueError("A rejection reason is required.")
        return self


# ── Response schemas ──────────────────────────────────────────────────────────

class DemoLedgerEntryResponse(BaseModel):
    reference: str
    entry_type: LedgerEntryType
    amount: Decimal
    available_delta: Decimal
    reserved_delta: Decimal
    description: str
    created_at: datetime

    model_config = {"from_attributes": True}


class DemoWithdrawalEventResponse(BaseModel):
    event_type: str
    progress_percent: int | None
    customer_message: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class DemoWithdrawalResponse(BaseModel):
    id: str
    reference: str
    amount: Decimal
    destination_label: str
    status: WithdrawalStatus
    progress_percent: int
    customer_support_response: str | None
    created_at: datetime
    updated_at: datetime
    events: list[DemoWithdrawalEventResponse] = []

    model_config = {"from_attributes": True}


class DemoTransferRecipientResponse(BaseModel):
    account_identifier: str
    display_name: str


class DemoTransferResponse(BaseModel):
    reference: str
    direction: Literal["sent", "received"]
    amount: Decimal
    description: str
    counterparty_account_identifier: str | None
    # Transaction progression
    status: str
    failure_reason: str | None = None
    # Balance snapshot — sender view only (None for recipient)
    sender_opening_balance: Decimal | None = None
    sender_closing_balance: Decimal | None = None
    # Fee disclosure — sender view only
    total_fees_charged: Decimal = Decimal("0.00")
    applied_fees: list["AppliedFeeResponse"] = []
    created_at: datetime


class AppliedFeeResponse(BaseModel):
    fee_type: str
    description: str
    amount: str


class FeePreviewResponse(BaseModel):
    """Fee preview returned before the customer confirms a transfer."""
    fee_type: str
    description: str
    amount: str
    is_flat: bool


class TransferFeePreviewResponse(BaseModel):
    """Full fee preview for a proposed transfer."""
    transfer_amount: Decimal
    fees: list[FeePreviewResponse]
    total_fees: Decimal
    total_required: Decimal


# ── Fee configuration schemas ─────────────────────────────────────────────────

class FeeConfigurationCreate(BaseModel):
    fee_type: str = Field(description="COT | TAX | IMF | DEM | ATC")
    is_flat: bool = Field(description="True = fixed currency amount; False = percentage")
    fee_amount: Decimal = Field(gt=0, description="Flat amount or percentage value. Must be > 0.")
    description: str = Field(min_length=3, max_length=300)
    is_enabled: bool = True

    @field_validator("fee_type")
    @classmethod
    def fee_type_valid(cls, v: str) -> str:
        valid = {f.value for f in FeeType}
        if v.upper() not in valid:
            raise ValueError(f"fee_type must be one of: {sorted(valid)}")
        return v.upper()

    @field_validator("fee_amount")
    @classmethod
    def amount_in_range(cls, v: Decimal) -> Decimal:
        v = Decimal(v).quantize(Decimal("0.0001"))
        if not v.is_finite() or v <= 0:
            raise ValueError("fee_amount must be a positive finite number.")
        return v


class FeeConfigurationUpdate(BaseModel):
    is_enabled: bool


class FeeConfigurationResponse(BaseModel):
    id: str
    account_id: str
    fee_type: str
    is_flat: bool
    fee_amount: Decimal
    description: str
    is_enabled: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Auth-code schemas ─────────────────────────────────────────────────────────

class TransferAuthCodeRequest(BaseModel):
    """Request a one-time authentication code for a pending transfer."""
    transfer_id: str = Field(min_length=36, max_length=36)


class TransferAuthCodeVerify(BaseModel):
    """Verify the OTP for a pending transfer."""
    transfer_id: str = Field(min_length=36, max_length=36)
    code: str = Field(min_length=4, max_length=12, description="The code delivered to the account holder.")

    @field_validator("code")
    @classmethod
    def code_stripped(cls, v: str) -> str:
        return v.strip()


class TransferAuthCodeResponse(BaseModel):
    """
    Returned after requesting an auth code.
    The code itself is NEVER included in this response.
    """
    transfer_id: str
    delivery_channel: str
    expires_in_seconds: int
    max_attempts: int
    message: str


class TransferAuthVerifyResponse(BaseModel):
    transfer_id: str
    verified: bool
    message: str


class AccountSummary(BaseModel):
    """Per-account summary included in the customer overview."""
    account_id: str
    account_type: Literal["checking", "savings"]
    account_identifier: str
    account_number: str
    available_balance: Decimal
    reserved_balance: Decimal
    total_simulated_credits: Decimal


class DemoAccountOverview(BaseModel):
    """Customer-facing overview. Contains one entry per account owned."""
    mode: Literal["demonstration"] = "demonstration"
    disclaimer: str
    # accounts list is the canonical multi-account shape.
    accounts: list[AccountSummary]
    # Convenience fields for the primary/only account (backward-compat helpers;
    # populated from the first account in the list).
    account_identifier: str
    available_balance: Decimal
    reserved_balance: Decimal
    total_simulated_credits: Decimal
    withdrawal_request_count: int
    recent_ledger_entries: list[DemoLedgerEntryResponse]
    recent_withdrawals: list[DemoWithdrawalResponse]
    recent_transfers: list[DemoTransferResponse]


class DemoCustomerAccountResponse(BaseModel):
    account_id: str
    customer_id: str
    customer_name: str
    customer_email: str
    account_type: str
    account_identifier: str
    account_number: str
    available_balance: Decimal
    reserved_balance: Decimal
    created_at: datetime


class DemoCreditResponse(BaseModel):
    reference: str
    amount: Decimal
    description: str
    created_at: datetime

    model_config = {"from_attributes": True}


class DemoDepositRequestResponse(BaseModel):
    id: str
    reference: str
    amount: Decimal
    description: str | None
    status: Literal["pending", "approved", "rejected"]
    rejection_reason: str | None
    credit_reference: str | None
    created_at: datetime
    reviewed_at: datetime | None


class AdminDemoDepositRequestResponse(DemoDepositRequestResponse):
    requester_id: str
    customer_name: str
    customer_email: str
    account_identifier: str
    account_type: str


class AdminDemoWithdrawalResponse(DemoWithdrawalResponse):
    requester_id: str
    account_identifier: str
    account_type: str
    customer_name: str
    internal_notes: list[str] = []


class AdminDemoLedgerEntryResponse(DemoLedgerEntryResponse):
    account_identifier: str
    account_type: str
    customer_name: str


class AdminAuditLogResponse(BaseModel):
    action: str
    target_type: str
    target_id: str
    context: dict
    created_at: datetime

    model_config = {"from_attributes": True}


class OpenAccountRequestResponse(BaseModel):
    id: str
    account_type: str
    reference: str
    status: str
    rejection_reason: str | None
    created_at: datetime
    reviewed_at: datetime | None


class AdminOpenAccountRequestResponse(OpenAccountRequestResponse):
    user_id: str
    customer_name: str
    customer_email: str
    provisioned_account_id: str | None
