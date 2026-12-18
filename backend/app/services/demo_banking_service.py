"""Transactional simulation ledger service.

No method in this service calls an outside financial system. All values are
clearly demonstration records stored in the application database.

Multi-account support (migration 0008)
--------------------------------------
Each customer may own at most one checking account and at most one savings
account, enforced by the UNIQUE(user_id, account_type) database constraint.
Single-account customers are served by the same code paths as before — the only
difference is that account resolution now accepts an explicit account_id or
account_type rather than assuming a single row.
"""
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.demo_banking import (
    AccountType, AdminAuditLog, DemoAccount, DemoCredit, DemoDepositRequest,
    DemoLedgerEntry, DemoTransfer, DemoWithdrawalEvent, DemoWithdrawalRequest,
    LedgerEntryType, OpenAccountRequest, OpenAccountRequestStatus,
    WithdrawalEventType, WithdrawalStatus,
)
from app.models.user import User
from app.schemas.demo_banking import (
    DemoCreditCreate, DemoDepositRequestAdminUpdate, DemoDepositRequestCreate,
    DemoTransferCreate, DemoWithdrawalAdminUpdate, DemoWithdrawalCreate,
    OpenAccountRequestAdminUpdate, OpenAccountRequestCreate,
)

DEMO_DISCLAIMER = (
    "Account balances and transaction records are platform entries only and do "
    "not represent real financial transactions."
)
HOLD_MESSAGE = (
    "This withdrawal request has reached the 47% review stage. "
    "Please contact support or an administrator for assistance."
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


class DemoBankingService:
    def __init__(self, db: Session) -> None:
        self.db = db

    # ── Account resolution helpers ─────────────────────────────────────────

    def accounts_for_user(self, user_id: str) -> list[DemoAccount]:
        """Return all demo accounts owned by this user, ordered by account_type."""
        return list(
            self.db.execute(
                select(DemoAccount)
                .where(DemoAccount.user_id == user_id)
                .order_by(DemoAccount.account_type)
            ).scalars().all()
        )

    def account_for_user(
        self,
        user_id: str,
        *,
        account_type: str = AccountType.checking.value,
        lock: bool = False,
    ) -> DemoAccount:
        """Return the user's account of the given type, lazily creating it if missing.

        This preserves the old one-account-per-user semantics for callers that
        pass no account_type (defaults to checking). It is intentionally NOT
        used by multi-account paths — those call _resolve_account_for_operation.
        """
        stmt = select(DemoAccount).where(
            DemoAccount.user_id == user_id,
            DemoAccount.account_type == account_type,
        )
        if lock:
            stmt = stmt.with_for_update()
        account = self.db.execute(stmt).scalar_one_or_none()
        if account:
            return account
        account = DemoAccount(user_id=user_id, account_type=account_type)
        self.db.add(account)
        self.db.flush()
        return account

    def _resolve_account_for_operation(
        self,
        user: User,
        account_id: str | None,
        *,
        lock: bool = False,
    ) -> DemoAccount:
        """Resolve the correct account for a customer operation.

        Rules:
        - If account_id is provided: load it and verify it belongs to this user.
        - If account_id is None and the user has exactly one account: use it.
        - If account_id is None and the user has multiple accounts: 422 — the
          caller must specify which account they intend.

        This prevents silent routing to checking when the customer may intend
        to use savings.
        """
        if account_id:
            stmt = select(DemoAccount).where(DemoAccount.id == account_id)
            if lock:
                stmt = stmt.with_for_update()
            account = self.db.execute(stmt).scalar_one_or_none()
            if not account:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Account not found.",
                )
            if account.user_id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You do not own that account.",
                )
            return account

        accounts = self.accounts_for_user(user.id)
        if len(accounts) == 0:
            # Lazy creation for legacy single-account users.
            return self.account_for_user(user.id, account_type=AccountType.checking.value)
        if len(accounts) == 1:
            if lock:
                return self.db.execute(
                    select(DemoAccount)
                    .where(DemoAccount.id == accounts[0].id)
                    .with_for_update()
                ).scalar_one()
            return accounts[0]
        # Multiple accounts — the caller must specify.
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "You have multiple accounts. Specify account_id in your request to "
                "indicate which account this operation should use."
            ),
        )

    # ── Customer-facing overview ───────────────────────────────────────────

    def customer_overview(self, user: User) -> dict:
        """Return the customer's full account overview, supporting multiple accounts."""
        accounts = self.accounts_for_user(user.id)
        if not accounts:
            # First visit: lazily create the checking account.
            self.account_for_user(user.id, account_type=AccountType.checking.value)
            self.db.commit()
            accounts = self.accounts_for_user(user.id)

        self.db.commit()
        for a in accounts:
            self.db.refresh(a)

        # Build per-account summaries.
        account_summaries = []
        for acct in accounts:
            total_credits = self.db.execute(
                select(func.coalesce(func.sum(DemoCredit.amount), Decimal("0.00")))
                .where(DemoCredit.account_id == acct.id)
            ).scalar_one()
            account_summaries.append({
                "account_id": acct.id,
                "account_type": acct.account_type,
                "account_identifier": acct.account_identifier,
                "available_balance": acct.available_balance,
                "reserved_balance": acct.reserved_balance,
                "total_simulated_credits": total_credits,
            })

        # Use primary account (first in list, or checking if present) for the
        # backward-compat flat fields in DemoAccountOverview.
        primary = next(
            (a for a in accounts if a.account_type == AccountType.checking.value),
            accounts[0],
        )
        primary_summary = next(
            s for s in account_summaries if s["account_id"] == primary.id
        )

        # Collect activity from all accounts combined, most-recent first.
        all_account_ids = [a.id for a in accounts]

        ledger = self.db.execute(
            select(DemoLedgerEntry)
            .where(DemoLedgerEntry.account_id.in_(all_account_ids))
            .order_by(DemoLedgerEntry.created_at.desc())
            .limit(20)
        ).scalars().all()

        withdrawals = self.db.execute(
            select(DemoWithdrawalRequest)
            .where(DemoWithdrawalRequest.requester_id == user.id)
            .order_by(DemoWithdrawalRequest.created_at.desc())
            .limit(20)
        ).scalars().all()

        transfers = self.db.execute(
            select(DemoTransfer)
            .where(
                or_(
                    DemoTransfer.sender_account_id.in_(all_account_ids),
                    DemoTransfer.recipient_account_id.in_(all_account_ids),
                )
            )
            .order_by(DemoTransfer.created_at.desc())
            .limit(20)
        ).scalars().all()

        return {
            "mode": "demonstration",
            "disclaimer": DEMO_DISCLAIMER,
            "accounts": account_summaries,
            # Backward-compat flat fields (primary account).
            "account_identifier": primary.account_identifier,
            "available_balance": primary.available_balance,
            "reserved_balance": primary.reserved_balance,
            "total_simulated_credits": primary_summary["total_simulated_credits"],
            "withdrawal_request_count": len(withdrawals),
            "recent_ledger_entries": ledger,
            "recent_withdrawals": [self._customer_withdrawal(item) for item in withdrawals],
            "recent_transfers": [
                self._customer_transfer(item, all_account_ids)
                for item in transfers
            ],
        }

    # ── Customer deposit requests ──────────────────────────────────────────

    def customer_deposit_requests(self, user: User) -> list[dict]:
        rows = self.db.execute(
            select(DemoDepositRequest)
            .where(DemoDepositRequest.requester_id == user.id)
            .order_by(DemoDepositRequest.created_at.desc())
        ).scalars().all()
        return [self._customer_deposit_request(item) for item in rows]

    def create_deposit_request(
        self, user: User, data: DemoDepositRequestCreate
    ) -> tuple[DemoDepositRequest, bool]:
        idempotency_key = str(data.idempotency_key)
        existing = self.db.execute(
            select(DemoDepositRequest).where(
                DemoDepositRequest.idempotency_key == idempotency_key
            )
        ).scalar_one_or_none()
        if existing:
            if existing.requester_id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Duplicate account-credit request key.",
                )
            return existing, True
        try:
            account = self._resolve_account_for_operation(user, data.account_id, lock=True)
            request = DemoDepositRequest(
                account_id=account.id,
                requester_id=user.id,
                idempotency_key=idempotency_key,
                amount=data.amount,
                description=data.description,
                status="pending",
            )
            self.db.add(request)
            self.db.commit()
            self.db.refresh(request)
            return request, False
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            existing = self.db.execute(
                select(DemoDepositRequest).where(
                    DemoDepositRequest.idempotency_key == idempotency_key
                )
            ).scalar_one_or_none()
            if existing and existing.requester_id == user.id:
                return existing, True
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Duplicate account-credit request key.",
            )

    # ── Customer transfers ─────────────────────────────────────────────────

    def customer_transfers(self, user: User) -> list[dict]:
        accounts = self.accounts_for_user(user.id)
        account_ids = [a.id for a in accounts]
        transfers = self.db.execute(
            select(DemoTransfer)
            .where(
                or_(
                    DemoTransfer.sender_account_id.in_(account_ids),
                    DemoTransfer.recipient_account_id.in_(account_ids),
                )
            )
            .order_by(DemoTransfer.created_at.desc())
        ).scalars().all()
        return [self._customer_transfer(item, account_ids) for item in transfers]

    def transfer_recipient_confirmation(
        self, user: User, account_identifier: str
    ) -> dict:
        recipient, recipient_user = self._recipient_by_identifier(account_identifier)
        accounts = self.accounts_for_user(user.id)
        sender_account_ids = [a.id for a in accounts]
        if recipient.id in sender_account_ids:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A transfer cannot be sent to your own account.",
            )
        return {
            "account_identifier": recipient.account_identifier,
            "display_name": f"{recipient_user.first_name[:1]}. {recipient_user.last_name[:1]}.",
        }

    def create_transfer(
        self, sender: User, data: DemoTransferCreate
    ) -> tuple[DemoTransfer, bool]:
        idempotency_key = str(data.idempotency_key)
        existing = self.db.execute(
            select(DemoTransfer).where(
                DemoTransfer.idempotency_key == idempotency_key
            )
        ).scalar_one_or_none()
        if existing:
            sender_accounts = self.accounts_for_user(sender.id)
            sender_ids = [a.id for a in sender_accounts]
            if existing.sender_account_id not in sender_ids:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Duplicate transfer key.",
                )
            return existing, True
        try:
            sender_account = self._resolve_account_for_operation(
                sender, data.account_id
            )
            recipient_account, _ = self._recipient_by_identifier(
                data.recipient_account_identifier
            )
            sender_accounts = self.accounts_for_user(sender.id)
            if recipient_account.id in [a.id for a in sender_accounts]:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="A transfer cannot be sent to your own account.",
                )
            # Lock both accounts in stable order to prevent deadlocks.
            self.db.execute(
                select(DemoAccount.id)
                .where(DemoAccount.id.in_((sender_account.id, recipient_account.id)))
                .order_by(DemoAccount.id)
                .with_for_update()
            ).all()
            debit = self.db.execute(
                update(DemoAccount)
                .where(
                    DemoAccount.id == sender_account.id,
                    DemoAccount.available_balance >= data.amount,
                )
                .values(available_balance=DemoAccount.available_balance - data.amount)
            )
            if debit.rowcount != 1:
                existing2 = self.db.execute(
                    select(DemoTransfer).where(
                        DemoTransfer.idempotency_key == idempotency_key
                    )
                ).scalar_one_or_none()
                if existing2:
                    sender_ids = [a.id for a in self.accounts_for_user(sender.id)]
                    if existing2.sender_account_id not in sender_ids:
                        raise HTTPException(status_code=409, detail="Duplicate transfer key.")
                    return existing2, True
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Transfer amount exceeds the available balance.",
                )
            self.db.execute(
                update(DemoAccount)
                .where(DemoAccount.id == recipient_account.id)
                .values(available_balance=DemoAccount.available_balance + data.amount)
            )
            transfer = DemoTransfer(
                sender_account_id=sender_account.id,
                recipient_account_id=recipient_account.id,
                idempotency_key=idempotency_key,
                amount=data.amount,
                description=data.description.strip(),
            )
            self.db.add(transfer)
            self.db.flush()
            self.db.add_all([
                DemoLedgerEntry(
                    account_id=sender_account.id,
                    transfer_id=transfer.id,
                    entry_type=LedgerEntryType.transfer_debit,
                    amount=data.amount,
                    available_delta=-data.amount,
                    reserved_delta=Decimal("0.00"),
                    description=f"Transfer sent: {data.description.strip()}",
                    created_by_user_id=sender.id,
                ),
                DemoLedgerEntry(
                    account_id=recipient_account.id,
                    transfer_id=transfer.id,
                    entry_type=LedgerEntryType.transfer_credit,
                    amount=data.amount,
                    available_delta=data.amount,
                    reserved_delta=Decimal("0.00"),
                    description="Simulated transfer received.",
                    created_by_user_id=sender.id,
                ),
            ])
            self.db.commit()
            self.db.refresh(transfer)
            return transfer, False
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            existing3 = self.db.execute(
                select(DemoTransfer).where(
                    DemoTransfer.idempotency_key == idempotency_key
                )
            ).scalar_one_or_none()
            if existing3:
                sender_ids = [a.id for a in self.accounts_for_user(sender.id)]
                if existing3.sender_account_id in sender_ids:
                    return existing3, True
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Duplicate transfer key.",
            )

    # ── Customer withdrawals ───────────────────────────────────────────────

    def customer_withdrawals(self, user: User) -> list[dict]:
        withdrawals = self.db.execute(
            select(DemoWithdrawalRequest)
            .where(DemoWithdrawalRequest.requester_id == user.id)
            .order_by(DemoWithdrawalRequest.created_at.desc())
        ).scalars().all()
        return [self._customer_withdrawal(item) for item in withdrawals]

    def request_withdrawal(
        self, user: User, data: DemoWithdrawalCreate
    ) -> tuple[DemoWithdrawalRequest, bool]:
        idempotency_key = str(data.idempotency_key)
        existing = self.db.execute(
            select(DemoWithdrawalRequest).where(
                DemoWithdrawalRequest.idempotency_key == idempotency_key
            )
        ).scalar_one_or_none()
        if existing:
            if existing.requester_id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Duplicate withdrawal key.",
                )
            return existing, True
        try:
            account = self._resolve_account_for_operation(user, data.account_id)
            reservation = self.db.execute(
                update(DemoAccount)
                .where(
                    DemoAccount.id == account.id,
                    DemoAccount.available_balance >= data.amount,
                )
                .values(
                    available_balance=DemoAccount.available_balance - data.amount,
                    reserved_balance=DemoAccount.reserved_balance + data.amount,
                )
            )
            if reservation.rowcount != 1:
                existing2 = self.db.execute(
                    select(DemoWithdrawalRequest).where(
                        DemoWithdrawalRequest.idempotency_key == idempotency_key
                    )
                ).scalar_one_or_none()
                if existing2 and existing2.requester_id == user.id:
                    return existing2, True
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Withdrawal amount exceeds the available balance.",
                )
            withdrawal = DemoWithdrawalRequest(
                account_id=account.id,
                requester_id=user.id,
                idempotency_key=idempotency_key,
                amount=data.amount,
                destination_label=data.destination_label.strip(),
                status=WithdrawalStatus.on_hold,
                progress_percent=47,
                customer_support_response=HOLD_MESSAGE,
            )
            self.db.add(withdrawal)
            self.db.flush()
            self.db.add(DemoLedgerEntry(
                account_id=account.id,
                entry_type=LedgerEntryType.withdrawal_reservation,
                amount=data.amount,
                available_delta=-data.amount,
                reserved_delta=data.amount,
                description="Withdrawal request reservation — held at 47% review.",
                created_by_user_id=user.id,
                withdrawal_request_id=withdrawal.id,
            ))
            self.db.add_all([
                DemoWithdrawalEvent(
                    withdrawal_request_id=withdrawal.id,
                    event_type=WithdrawalEventType.requested,
                    actor_user_id=user.id,
                    progress_percent=0,
                    customer_message="Withdrawal request recorded.",
                ),
                DemoWithdrawalEvent(
                    withdrawal_request_id=withdrawal.id,
                    event_type=WithdrawalEventType.reached_hold,
                    actor_user_id=user.id,
                    progress_percent=47,
                    customer_message=HOLD_MESSAGE,
                ),
            ])
            self.db.commit()
            self.db.refresh(withdrawal)
            return withdrawal, False
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            existing3 = self.db.execute(
                select(DemoWithdrawalRequest).where(
                    DemoWithdrawalRequest.idempotency_key == idempotency_key
                )
            ).scalar_one_or_none()
            if existing3 and existing3.requester_id == user.id:
                return existing3, True
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Duplicate withdrawal key.",
            )

    # ── Open-another-account requests ─────────────────────────────────────

    def request_open_account(
        self, user: User, data: OpenAccountRequestCreate
    ) -> tuple[OpenAccountRequest, bool]:
        """Customer requests to open an additional account type they don't yet own."""
        account_type = data.account_type
        # Check whether the customer already owns this type.
        existing_account = self.db.execute(
            select(DemoAccount).where(
                DemoAccount.user_id == user.id,
                DemoAccount.account_type == account_type,
            )
        ).scalar_one_or_none()
        if existing_account:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"You already have a {account_type} account.",
            )
        # Idempotency check.
        idempotency_key = str(data.idempotency_key)
        existing_req = self.db.execute(
            select(OpenAccountRequest).where(
                OpenAccountRequest.idempotency_key == idempotency_key
            )
        ).scalar_one_or_none()
        if existing_req:
            if existing_req.user_id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Duplicate request key.",
                )
            return existing_req, True
        # Check for a pending request of the same type (prevent duplicate pending).
        pending = self.db.execute(
            select(OpenAccountRequest).where(
                OpenAccountRequest.user_id == user.id,
                OpenAccountRequest.account_type == account_type,
                OpenAccountRequest.status == OpenAccountRequestStatus.pending.value,
            )
        ).scalar_one_or_none()
        if pending:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"You already have a pending request to open a {account_type} account.",
            )
        try:
            req = OpenAccountRequest(
                user_id=user.id,
                account_type=account_type,
                idempotency_key=idempotency_key,
                status=OpenAccountRequestStatus.pending.value,
            )
            self.db.add(req)
            self.db.commit()
            self.db.refresh(req)
            return req, False
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            existing2 = self.db.execute(
                select(OpenAccountRequest).where(
                    OpenAccountRequest.idempotency_key == idempotency_key
                )
            ).scalar_one_or_none()
            if existing2 and existing2.user_id == user.id:
                return existing2, True
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Duplicate request key.",
            )

    def customer_open_account_requests(self, user: User) -> list[OpenAccountRequest]:
        return list(
            self.db.execute(
                select(OpenAccountRequest)
                .where(OpenAccountRequest.user_id == user.id)
                .order_by(OpenAccountRequest.created_at.desc())
            ).scalars().all()
        )

    def list_open_account_requests_for_admin(
        self,
        query: str | None,
        status_filter: str | None,
        limit: int,
    ) -> list[dict]:
        stmt = (
            select(OpenAccountRequest, User)
            .join(User, User.id == OpenAccountRequest.user_id)
            .order_by(OpenAccountRequest.created_at.desc())
            .limit(limit)
        )
        if status_filter:
            stmt = stmt.where(OpenAccountRequest.status == status_filter)
        if query:
            term = f"%{query.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(User.email).like(term),
                    func.lower(User.first_name).like(term),
                    func.lower(User.last_name).like(term),
                )
            )
        return [
            {
                "id": req.id,
                "user_id": req.user_id,
                "account_type": req.account_type,
                "reference": req.reference,
                "status": req.status,
                "rejection_reason": req.rejection_reason,
                "created_at": req.created_at,
                "reviewed_at": req.reviewed_at,
                "provisioned_account_id": req.provisioned_account_id,
                "customer_name": f"{user.first_name} {user.last_name}",
                "customer_email": user.email,
            }
            for req, user in self.db.execute(stmt).all()
        ]

    def review_open_account_request(
        self, admin: User, request_id: str, data: OpenAccountRequestAdminUpdate
    ) -> dict:
        req = self.db.execute(
            select(OpenAccountRequest)
            .where(OpenAccountRequest.id == request_id)
            .with_for_update()
        ).scalar_one_or_none()
        if not req:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Account opening request not found.",
            )
        if req.status != OpenAccountRequestStatus.pending.value:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only a pending account opening request may be reviewed.",
            )
        req.reviewed_by_administrator_id = admin.id
        req.reviewed_at = _now()
        customer = self.db.get(User, req.user_id)

        if data.action == "approve":
            # Verify the customer does not already own this account type.
            existing_account = self.db.execute(
                select(DemoAccount).where(
                    DemoAccount.user_id == req.user_id,
                    DemoAccount.account_type == req.account_type,
                )
            ).scalar_one_or_none()
            if existing_account:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Customer already has a {req.account_type} account.",
                )
            new_account = DemoAccount(
                user_id=req.user_id,
                account_type=req.account_type,
            )
            self.db.add(new_account)
            self.db.flush()
            req.status = OpenAccountRequestStatus.approved.value
            req.provisioned_account_id = new_account.id
            self._audit(
                admin.id,
                "open_account_request_approved",
                "open_account_request",
                req.id,
                {
                    "reference": req.reference,
                    "account_type": req.account_type,
                    "provisioned_account_id": new_account.id,
                    "customer_id": req.user_id,
                },
            )
        else:
            req.status = OpenAccountRequestStatus.rejected.value
            req.rejection_reason = data.rejection_reason
            self._audit(
                admin.id,
                "open_account_request_rejected",
                "open_account_request",
                req.id,
                {
                    "reference": req.reference,
                    "account_type": req.account_type,
                    "reason": data.rejection_reason,
                    "customer_id": req.user_id,
                },
            )
        self.db.commit()
        self.db.refresh(req)
        return {
            "id": req.id,
            "user_id": req.user_id,
            "account_type": req.account_type,
            "reference": req.reference,
            "status": req.status,
            "rejection_reason": req.rejection_reason,
            "created_at": req.created_at,
            "reviewed_at": req.reviewed_at,
            "provisioned_account_id": req.provisioned_account_id,
            "customer_name": f"{customer.first_name} {customer.last_name}",
            "customer_email": customer.email,
        }

    # ── Admin account management ───────────────────────────────────────────

    def list_accounts_for_admin(self, query: str | None, limit: int) -> list[dict]:
        # Backfill missing checking accounts for users who predate migration 0008.
        users_without_checking = self.db.execute(
            select(User.id)
            .outerjoin(
                DemoAccount,
                (DemoAccount.user_id == User.id) &
                (DemoAccount.account_type == AccountType.checking.value),
            )
            .where(DemoAccount.id.is_(None))
        ).scalars().all()
        if users_without_checking:
            self.db.add_all(
                DemoAccount(user_id=uid, account_type=AccountType.checking.value)
                for uid in users_without_checking
            )
            self.db.commit()

        stmt = (
            select(DemoAccount, User)
            .join(User, User.id == DemoAccount.user_id)
            .order_by(DemoAccount.created_at.desc())
            .limit(limit)
        )
        if query:
            term = f"%{query.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(User.email).like(term),
                    func.lower(User.first_name).like(term),
                    func.lower(User.last_name).like(term),
                    func.lower(DemoAccount.account_identifier).like(term),
                )
            )
        rows = self.db.execute(stmt).all()
        return [self._admin_account(account, user) for account, user in rows]

    def admin_credit(
        self, admin: User, account_id: str, data: DemoCreditCreate
    ) -> tuple[DemoCredit, bool]:
        idempotency_key = str(data.idempotency_key)
        existing = self.db.execute(
            select(DemoCredit).where(DemoCredit.idempotency_key == idempotency_key)
        ).scalar_one_or_none()
        if existing:
            if existing.administrator_id != admin.id or existing.account_id != account_id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Duplicate credit key.",
                )
            return existing, True
        try:
            account = self.db.execute(
                select(DemoAccount)
                .where(DemoAccount.id == account_id)
                .with_for_update()
            ).scalar_one_or_none()
            if not account:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Account not found.",
                )
            account.available_balance = Decimal(account.available_balance) + data.amount
            ledger = DemoLedgerEntry(
                account_id=account.id,
                entry_type=LedgerEntryType.admin_credit,
                amount=data.amount,
                available_delta=data.amount,
                reserved_delta=Decimal("0.00"),
                description=data.description.strip(),
                created_by_user_id=admin.id,
            )
            self.db.add(ledger)
            self.db.flush()
            credit = DemoCredit(
                account_id=account.id,
                ledger_entry_id=ledger.id,
                administrator_id=admin.id,
                idempotency_key=idempotency_key,
                amount=data.amount,
                description=data.description.strip(),
            )
            self.db.add(credit)
            self._audit(
                admin.id,
                "demo_credit_created",
                "demo_account",
                account.id,
                {
                    "amount": str(data.amount),
                    "account_type": account.account_type,
                    "ledger_reference": ledger.reference,
                    "administrator": f"{admin.first_name} {admin.last_name}",
                },
            )
            self.db.commit()
            self.db.refresh(credit)
            return credit, False
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            existing2 = self.db.execute(
                select(DemoCredit).where(DemoCredit.idempotency_key == idempotency_key)
            ).scalar_one_or_none()
            if (
                existing2
                and existing2.administrator_id == admin.id
                and existing2.account_id == account_id
            ):
                return existing2, True
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Duplicate credit key.",
            )

    def list_deposit_requests_for_admin(
        self, query: str | None, status_filter: str | None, limit: int
    ) -> list[dict]:
        stmt = (
            select(DemoDepositRequest, DemoAccount, User)
            .join(DemoAccount, DemoAccount.id == DemoDepositRequest.account_id)
            .join(User, User.id == DemoDepositRequest.requester_id)
            .order_by(DemoDepositRequest.created_at.desc())
            .limit(limit)
        )
        if status_filter:
            stmt = stmt.where(DemoDepositRequest.status == status_filter)
        if query:
            term = f"%{query.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(User.email).like(term),
                    func.lower(User.first_name).like(term),
                    func.lower(User.last_name).like(term),
                    func.lower(DemoDepositRequest.reference).like(term),
                )
            )
        return [
            self._admin_deposit_request(request, account, customer)
            for request, account, customer in self.db.execute(stmt).all()
        ]

    def update_deposit_request_for_admin(
        self, admin: User, request_id: str, data: DemoDepositRequestAdminUpdate
    ) -> dict:
        request = self.db.execute(
            select(DemoDepositRequest)
            .where(DemoDepositRequest.id == request_id)
            .with_for_update()
        ).scalar_one_or_none()
        if not request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Account-credit request not found.",
            )
        if request.status != "pending":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only a pending account-credit request can be reviewed.",
            )
        account = self.db.execute(
            select(DemoAccount)
            .where(DemoAccount.id == request.account_id)
            .with_for_update()
        ).scalar_one()
        request.reviewed_by_administrator_id = admin.id
        request.reviewed_at = _now()
        if data.action == "approve":
            account.available_balance = Decimal(account.available_balance) + request.amount
            ledger = DemoLedgerEntry(
                account_id=account.id,
                entry_type=LedgerEntryType.admin_credit,
                amount=request.amount,
                available_delta=request.amount,
                reserved_delta=Decimal("0.00"),
                description=(
                    f"Approved credit request {request.reference}"
                    + (f": {request.description}" if request.description else "")
                ),
                created_by_user_id=admin.id,
            )
            self.db.add(ledger)
            self.db.flush()
            credit = DemoCredit(
                account_id=account.id,
                ledger_entry_id=ledger.id,
                administrator_id=admin.id,
                idempotency_key=f"deposit-request:{request.id}",
                amount=request.amount,
                description=(
                    request.description or f"Approved credit request {request.reference}"
                ),
            )
            self.db.add(credit)
            self.db.flush()
            request.status = "approved"
            request.credit_id = credit.id
            self._audit(
                admin.id,
                "deposit_request_approved",
                "demo_deposit_request",
                request.id,
                {
                    "reference": request.reference,
                    "amount": str(request.amount),
                    "account_type": account.account_type,
                    "ledger_reference": ledger.reference,
                },
            )
        else:
            request.status = "rejected"
            request.rejection_reason = data.rejection_reason
            self._audit(
                admin.id,
                "deposit_request_rejected",
                "demo_deposit_request",
                request.id,
                {"reference": request.reference, "reason": data.rejection_reason},
            )
        self.db.commit()
        self.db.refresh(request)
        customer = self.db.get(User, request.requester_id)
        return self._admin_deposit_request(request, account, customer)

    def list_withdrawals_for_admin(
        self, query: str | None, status_filter: WithdrawalStatus | None, limit: int
    ) -> list[dict]:
        stmt = (
            select(DemoWithdrawalRequest, DemoAccount, User)
            .join(DemoAccount, DemoAccount.id == DemoWithdrawalRequest.account_id)
            .join(User, User.id == DemoWithdrawalRequest.requester_id)
            .order_by(DemoWithdrawalRequest.created_at.desc())
            .limit(limit)
        )
        if status_filter:
            stmt = stmt.where(DemoWithdrawalRequest.status == status_filter)
        if query:
            term = f"%{query.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(User.email).like(term),
                    func.lower(User.first_name).like(term),
                    func.lower(User.last_name).like(term),
                    func.lower(DemoWithdrawalRequest.reference).like(term),
                )
            )
        return [
            self._admin_withdrawal(w, acct, usr)
            for w, acct, usr in self.db.execute(stmt).all()
        ]

    def list_ledger_for_admin(self, query: str | None, limit: int) -> list[dict]:
        stmt = (
            select(DemoLedgerEntry, DemoAccount, User)
            .join(DemoAccount, DemoAccount.id == DemoLedgerEntry.account_id)
            .join(User, User.id == DemoAccount.user_id)
            .order_by(DemoLedgerEntry.created_at.desc())
            .limit(limit)
        )
        if query:
            term = f"%{query.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(User.email).like(term),
                    func.lower(DemoAccount.account_identifier).like(term),
                    func.lower(DemoLedgerEntry.reference).like(term),
                )
            )
        return [
            {
                "reference": entry.reference,
                "entry_type": entry.entry_type,
                "amount": entry.amount,
                "available_delta": entry.available_delta,
                "reserved_delta": entry.reserved_delta,
                "description": entry.description,
                "created_at": entry.created_at,
                "account_identifier": account.account_identifier,
                "account_type": account.account_type,
                "customer_name": f"{user.first_name} {user.last_name}",
            }
            for entry, account, user in self.db.execute(stmt).all()
        ]

    def list_audit_logs_for_admin(self, limit: int) -> list[AdminAuditLog]:
        return list(
            self.db.execute(
                select(AdminAuditLog)
                .order_by(AdminAuditLog.created_at.desc())
                .limit(limit)
            ).scalars().all()
        )

    def update_withdrawal_for_admin(
        self, admin: User, withdrawal_id: str, data: DemoWithdrawalAdminUpdate
    ) -> dict:
        withdrawal = self.db.execute(
            select(DemoWithdrawalRequest)
            .where(DemoWithdrawalRequest.id == withdrawal_id)
            .with_for_update()
        ).scalar_one_or_none()
        if not withdrawal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Withdrawal request not found.",
            )
        account = self.db.execute(
            select(DemoAccount)
            .where(DemoAccount.id == withdrawal.account_id)
            .with_for_update()
        ).scalar_one()
        action = data.action
        event_type = {
            "add_note": WithdrawalEventType.internal_note,
            "respond": WithdrawalEventType.customer_response,
            "resolve_simulated": WithdrawalEventType.resolved_simulated,
            "reject": WithdrawalEventType.rejected,
            "cancel": WithdrawalEventType.cancelled,
        }[action]
        if action in {"resolve_simulated", "reject", "cancel"}:
            if withdrawal.status != WithdrawalStatus.on_hold:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Only an on-hold withdrawal may be resolved.",
                )
            withdrawal.resolved_by_administrator_id = admin.id
            withdrawal.resolved_at = _now()
            if action == "resolve_simulated":
                withdrawal.status = WithdrawalStatus.resolved_simulated
                account.reserved_balance = Decimal(account.reserved_balance) - Decimal(withdrawal.amount)
                ledger = DemoLedgerEntry(
                    account_id=account.id,
                    entry_type=LedgerEntryType.withdrawal_simulated_completion,
                    amount=withdrawal.amount,
                    available_delta=Decimal("0.00"),
                    reserved_delta=-withdrawal.amount,
                    description="Withdrawal resolved. No real payout was made.",
                    created_by_user_id=admin.id,
                    withdrawal_request_id=withdrawal.id,
                )
                customer_message = (
                    data.customer_message
                    or "Your withdrawal request has been resolved. No real payment was made."
                )
            else:
                withdrawal.status = (
                    WithdrawalStatus.rejected
                    if action == "reject"
                    else WithdrawalStatus.cancelled
                )
                account.available_balance = (
                    Decimal(account.available_balance) + Decimal(withdrawal.amount)
                )
                account.reserved_balance = (
                    Decimal(account.reserved_balance) - Decimal(withdrawal.amount)
                )
                ledger = DemoLedgerEntry(
                    account_id=account.id,
                    entry_type=LedgerEntryType.withdrawal_release,
                    amount=withdrawal.amount,
                    available_delta=withdrawal.amount,
                    reserved_delta=-withdrawal.amount,
                    description=f"Withdrawal {action}ed; balance released.",
                    created_by_user_id=admin.id,
                    withdrawal_request_id=withdrawal.id,
                )
                customer_message = (
                    data.customer_message
                    or f"Your withdrawal was {action}ed. The balance has been released."
                )
            withdrawal.customer_support_response = customer_message
            self.db.add(ledger)
        else:
            customer_message = data.customer_message
            if action == "respond":
                withdrawal.customer_support_response = customer_message
        self.db.add(DemoWithdrawalEvent(
            withdrawal_request_id=withdrawal.id,
            event_type=event_type,
            actor_user_id=admin.id,
            progress_percent=withdrawal.progress_percent,
            internal_note=data.internal_note,
            customer_message=customer_message,
        ))
        self._audit(
            admin.id,
            f"demo_withdrawal_{action}",
            "demo_withdrawal_request",
            withdrawal.id,
            {"reference": withdrawal.reference, "status": withdrawal.status.value},
        )
        self.db.commit()
        self.db.refresh(withdrawal)
        customer = self.db.get(User, withdrawal.requester_id)
        return self._admin_withdrawal(withdrawal, account, customer)

    # ── Private helpers ────────────────────────────────────────────────────

    def _audit(
        self,
        administrator_id: str,
        action: str,
        target_type: str,
        target_id: str,
        context: dict,
    ) -> None:
        self.db.add(AdminAuditLog(
            administrator_id=administrator_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            context=context,
        ))

    def _recipient_by_identifier(
        self, account_identifier: str
    ) -> tuple[DemoAccount, User]:
        result = self.db.execute(
            select(DemoAccount, User)
            .join(User, User.id == DemoAccount.user_id)
            .where(DemoAccount.account_identifier == account_identifier)
        ).first()
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Recipient account not found.",
            )
        account, user = result
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Recipient account is not available.",
            )
        return account, user

    def _admin_account(self, account: DemoAccount, user: User) -> dict:
        return {
            "account_id": account.id,
            "customer_id": user.id,
            "customer_name": f"{user.first_name} {user.last_name}",
            "customer_email": user.email,
            "account_type": account.account_type,
            "account_identifier": account.account_identifier,
            "available_balance": account.available_balance,
            "reserved_balance": account.reserved_balance,
            "created_at": account.created_at,
        }

    def _admin_withdrawal(
        self,
        withdrawal: DemoWithdrawalRequest,
        account: DemoAccount,
        user: User,
    ) -> dict:
        events = self.db.execute(
            select(DemoWithdrawalEvent)
            .where(DemoWithdrawalEvent.withdrawal_request_id == withdrawal.id)
            .order_by(DemoWithdrawalEvent.created_at.asc())
        ).scalars().all()
        internal_notes = [
            e.internal_note
            for e in events
            if e.event_type == WithdrawalEventType.internal_note and e.internal_note
        ]
        return {
            **self._withdrawal_fields(withdrawal),
            "requester_id": withdrawal.requester_id,
            "account_identifier": account.account_identifier,
            "account_type": account.account_type,
            "customer_name": f"{user.first_name} {user.last_name}",
            "internal_notes": internal_notes,
            "events": [
                {
                    "event_type": e.event_type.value,
                    "progress_percent": e.progress_percent,
                    "customer_message": e.customer_message,
                    "created_at": e.created_at,
                }
                for e in events
                if e.customer_message
            ],
        }

    def _admin_deposit_request(
        self,
        request: DemoDepositRequest,
        account: DemoAccount,
        customer: User,
    ) -> dict:
        credit = self.db.get(DemoCredit, request.credit_id) if request.credit_id else None
        return {
            "id": request.id,
            "reference": request.reference,
            "amount": request.amount,
            "description": request.description,
            "status": request.status,
            "rejection_reason": request.rejection_reason,
            "credit_reference": credit.reference if credit else None,
            "created_at": request.created_at,
            "reviewed_at": request.reviewed_at,
            "requester_id": request.requester_id,
            "customer_name": f"{customer.first_name} {customer.last_name}",
            "customer_email": customer.email,
            "account_identifier": account.account_identifier,
            "account_type": account.account_type,
        }

    def _customer_withdrawal(self, withdrawal: DemoWithdrawalRequest) -> dict:
        events = self.db.execute(
            select(DemoWithdrawalEvent)
            .where(DemoWithdrawalEvent.withdrawal_request_id == withdrawal.id)
            .order_by(DemoWithdrawalEvent.created_at.asc())
        ).scalars().all()
        return {
            **self._withdrawal_fields(withdrawal),
            "events": [
                {
                    "event_type": e.event_type.value,
                    "progress_percent": e.progress_percent,
                    "customer_message": e.customer_message,
                    "created_at": e.created_at,
                }
                for e in events
                if e.customer_message
            ],
        }

    def _customer_deposit_request(self, request: DemoDepositRequest) -> dict:
        credit = self.db.get(DemoCredit, request.credit_id) if request.credit_id else None
        return {
            "id": request.id,
            "reference": request.reference,
            "amount": request.amount,
            "description": request.description,
            "status": request.status,
            "rejection_reason": request.rejection_reason,
            "credit_reference": credit.reference if credit else None,
            "created_at": request.created_at,
            "reviewed_at": request.reviewed_at,
        }

    def _customer_transfer(
        self, transfer: DemoTransfer, sender_account_ids: list[str]
    ) -> dict:
        is_sender = transfer.sender_account_id in sender_account_ids
        counterparty_id = (
            transfer.recipient_account_id if is_sender else transfer.sender_account_id
        )
        counterparty_account = self.db.get(DemoAccount, counterparty_id)
        # Privacy: the recipient does not see the sender's account identifier.
        # Only the sending side receives the counterparty_account_identifier.
        counterparty_identifier = (
            counterparty_account.account_identifier
            if is_sender and counterparty_account
            else None
        )
        return {
            "reference": transfer.reference,
            "direction": "sent" if is_sender else "received",
            "amount": transfer.amount,
            "description": transfer.description if is_sender else "Simulated transfer received.",
            "counterparty_account_identifier": counterparty_identifier,
            "created_at": transfer.created_at,
        }

    def _withdrawal_fields(self, withdrawal: DemoWithdrawalRequest) -> dict:
        return {
            "id": withdrawal.id,
            "reference": withdrawal.reference,
            "amount": withdrawal.amount,
            "destination_label": withdrawal.destination_label,
            "status": withdrawal.status,
            "progress_percent": withdrawal.progress_percent,
            "customer_support_response": withdrawal.customer_support_response,
            "created_at": withdrawal.created_at,
            "updated_at": withdrawal.updated_at,
        }
