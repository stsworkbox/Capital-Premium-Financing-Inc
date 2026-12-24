from typing import Annotated
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user, require_admin
from app.database.base import get_db
from app.models.demo_banking import WithdrawalStatus
from app.models.user import User
from app.schemas.demo_banking import (
    AdminAuditLogResponse, AdminDemoDepositRequestResponse, AdminDemoLedgerEntryResponse,
    AdminDemoWithdrawalResponse, DemoAccountOverview, DemoCreditCreate, DemoCreditResponse,
    DemoCustomerAccountResponse, DemoDepositRequestAdminUpdate, DemoDepositRequestCreate,
    DemoDepositRequestResponse, DemoWithdrawalAdminUpdate, DemoTransferCreate,
    DemoTransferRecipientResponse, DemoTransferResponse, DemoWithdrawalCreate,
    DemoWithdrawalResponse, FeeConfigurationCreate, FeeConfigurationResponse,
    FeeConfigurationUpdate, OpenAccountRequestCreate, OpenAccountRequestAdminUpdate,
    OpenAccountRequestResponse, AdminOpenAccountRequestResponse,
    TransferAuthCodeRequest, TransferAuthCodeResponse,
    TransferAuthCodeVerify, TransferAuthVerifyResponse,
    TransferFeePreviewResponse, FeePreviewResponse,
)
from app.services.demo_banking_service import DemoBankingService
from app.services.transfer_auth_service import TransferAuthService

router = APIRouter(prefix="/demo", tags=["Demonstration"])


@router.get("/overview", response_model=DemoAccountOverview)
def overview(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return DemoBankingService(db).customer_overview(current_user)


@router.get("/deposit-requests", response_model=list[DemoDepositRequestResponse])
def list_my_deposit_requests(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return DemoBankingService(db).customer_deposit_requests(current_user)


@router.post("/deposit-requests", response_model=DemoDepositRequestResponse, status_code=status.HTTP_201_CREATED)
def create_deposit_request(data: DemoDepositRequestCreate, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    request, _ = DemoBankingService(db).create_deposit_request(current_user, data)
    return DemoBankingService(db)._customer_deposit_request(request)


@router.get("/withdrawal-requests", response_model=list[DemoWithdrawalResponse])
def list_my_withdrawals(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return DemoBankingService(db).customer_withdrawals(current_user)


@router.get("/transfer-recipients/{account_identifier}", response_model=DemoTransferRecipientResponse)
def confirm_transfer_recipient(account_identifier: str, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return DemoBankingService(db).transfer_recipient_confirmation(current_user, account_identifier.strip().upper())


@router.get("/transfers", response_model=list[DemoTransferResponse])
def list_my_transfers(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return DemoBankingService(db).customer_transfers(current_user)


@router.post("/transfers", response_model=DemoTransferResponse, status_code=status.HTTP_201_CREATED)
def create_simulated_transfer(data: DemoTransferCreate, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    transfer, _ = DemoBankingService(db).create_transfer(current_user, data)
    svc = DemoBankingService(db)
    accounts = svc.accounts_for_user(current_user.id)
    sender_ids = [a.id for a in accounts]
    return svc._customer_transfer(transfer, sender_ids)


@router.post("/withdrawal-requests", response_model=DemoWithdrawalResponse, status_code=status.HTTP_201_CREATED)
def request_simulated_withdrawal(data: DemoWithdrawalCreate, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    withdrawal, _ = DemoBankingService(db).request_withdrawal(current_user, data)
    return DemoBankingService(db)._customer_withdrawal(withdrawal)


# ── Open-another-account ──────────────────────────────────────────────────────

@router.get("/account-requests", response_model=list[OpenAccountRequestResponse])
def list_my_account_requests(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return DemoBankingService(db).customer_open_account_requests(current_user)


@router.post("/account-requests", response_model=OpenAccountRequestResponse, status_code=status.HTTP_201_CREATED)
def request_open_account(data: OpenAccountRequestCreate, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    req, _ = DemoBankingService(db).request_open_account(current_user, data)
    return req


@router.get("/admin/account-requests", response_model=list[AdminOpenAccountRequestResponse])
def list_account_opening_requests(
    query: str | None = Query(default=None, max_length=255),
    status_filter: str | None = Query(default=None, alias="status", pattern="^(pending|approved|rejected)$"),
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return DemoBankingService(db).list_open_account_requests_for_admin(query, status_filter, limit)


@router.patch("/admin/account-requests/{request_id}", response_model=AdminOpenAccountRequestResponse)
def review_account_opening_request(
    request_id: str,
    data: OpenAccountRequestAdminUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return DemoBankingService(db).review_open_account_request(admin, request_id, data)


@router.get("/admin/accounts", response_model=list[DemoCustomerAccountResponse])
def list_demo_accounts(
    query: str | None = Query(default=None, max_length=255),
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return DemoBankingService(db).list_accounts_for_admin(query, limit)


@router.post("/admin/accounts/{account_id}/credits", response_model=DemoCreditResponse, status_code=status.HTTP_201_CREATED)
def credit_demo_account(account_id: str, data: DemoCreditCreate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    credit, duplicate = DemoBankingService(db).admin_credit(admin, account_id, data)
    return credit


@router.get("/admin/deposit-requests", response_model=list[AdminDemoDepositRequestResponse])
def list_deposit_requests(
    query: str | None = Query(default=None, max_length=255),
    status_filter: str | None = Query(default=None, alias="status", pattern="^(pending|approved|rejected)$"),
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    _: User = Depends(require_admin), db: Session = Depends(get_db),
):
    return DemoBankingService(db).list_deposit_requests_for_admin(query, status_filter, limit)


@router.patch("/admin/deposit-requests/{request_id}", response_model=AdminDemoDepositRequestResponse)
def review_deposit_request(request_id: str, data: DemoDepositRequestAdminUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return DemoBankingService(db).update_deposit_request_for_admin(admin, request_id, data)


@router.get("/admin/withdrawal-requests", response_model=list[AdminDemoWithdrawalResponse])
def list_demo_withdrawals(
    query: str | None = Query(default=None, max_length=255),
    status_filter: WithdrawalStatus | None = Query(default=None, alias="status"),
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return DemoBankingService(db).list_withdrawals_for_admin(query, status_filter, limit)


@router.get("/admin/ledger", response_model=list[AdminDemoLedgerEntryResponse])
def list_demo_ledger(
    query: str | None = Query(default=None, max_length=255),
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return DemoBankingService(db).list_ledger_for_admin(query, limit)


@router.get("/admin/audit-logs", response_model=list[AdminAuditLogResponse])
def list_demo_audit_logs(
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return DemoBankingService(db).list_audit_logs_for_admin(limit)


@router.patch("/admin/withdrawal-requests/{withdrawal_id}", response_model=AdminDemoWithdrawalResponse)
def manage_demo_withdrawal(withdrawal_id: str, data: DemoWithdrawalAdminUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return DemoBankingService(db).update_withdrawal_for_admin(admin, withdrawal_id, data)


# ── Transfer fee preview ──────────────────────────────────────────────────────

@router.get("/fee-preview", response_model=TransferFeePreviewResponse)
def transfer_fee_preview(
    account_id: str = Query(..., min_length=36, max_length=36),
    amount: Decimal = Query(..., gt=0),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Return the fees that would apply to a transfer of `amount` from `account_id`.
    Call this before submitting the transfer so fees are disclosed to the customer.
    Returns an empty fees list when no fees are configured for the account.
    """
    svc = DemoBankingService(db)
    fees = svc.get_transfer_fee_preview(current_user, account_id, amount)
    total_fees = sum(Decimal(f["amount"]) for f in fees)
    return {
        "transfer_amount": amount,
        "fees": fees,
        "total_fees": total_fees,
        "total_required": amount + total_fees,
    }


# ── Transfer authentication codes ─────────────────────────────────────────────

@router.post("/transfers/auth-code/request", response_model=TransferAuthCodeResponse, status_code=status.HTTP_200_OK)
def request_transfer_auth_code(
    data: TransferAuthCodeRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Generate and deliver a one-time authentication code for a pending transfer.
    The code is sent to the account holder's registered email.
    It is NEVER returned in this response.
    """
    return TransferAuthService(db).request_code(current_user, data.transfer_id)


@router.post("/transfers/auth-code/verify", response_model=TransferAuthVerifyResponse, status_code=status.HTTP_200_OK)
def verify_transfer_auth_code(
    data: TransferAuthCodeVerify,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Verify the one-time code for a pending transfer.
    Returns verified=True on success. On failure, returns verified=False
    with a generic message (attempt count is incremented server-side).
    """
    return TransferAuthService(db).verify_code(current_user, data.transfer_id, data.code)


# ── Fee configuration admin ───────────────────────────────────────────────────

@router.get("/admin/accounts/{account_id}/fees", response_model=list[FeeConfigurationResponse])
def list_account_fees(
    account_id: str,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """List all fee configurations for a specific account."""
    admin = _
    return DemoBankingService(db).list_fee_configurations(account_id, admin)


@router.post("/admin/accounts/{account_id}/fees", response_model=FeeConfigurationResponse, status_code=status.HTTP_201_CREATED)
def create_account_fee(
    account_id: str,
    data: FeeConfigurationCreate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Create a fee configuration for a specific account.
    The administrator must supply the exact fee_amount — no defaults are applied.
    """
    return DemoBankingService(db).create_fee_configuration(
        admin, account_id, data.fee_type, data.is_flat, data.fee_amount,
        data.description, data.is_enabled,
    )


@router.patch("/admin/fees/{config_id}", response_model=FeeConfigurationResponse)
def update_fee_configuration(
    config_id: str,
    data: FeeConfigurationUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Enable or disable an existing fee configuration."""
    return DemoBankingService(db).update_fee_configuration(admin, config_id, data.is_enabled)
