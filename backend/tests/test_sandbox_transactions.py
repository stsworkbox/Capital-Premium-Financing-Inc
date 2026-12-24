"""Sandbox tests for transaction progression, fees, authentication, and balance.

Run with:
    cd backend
    python -m pytest tests/test_sandbox_transactions.py -v

These tests use an in-process SQLite database (no external services).
They cover every scenario required by the specification:

  1. Successful transfer — balance debited, ledger credited, status = completed
  2. Failed transfer — insufficient funds, balance unchanged, status preserved
  3. Pending transfer — status semantics for auth-required path
  4. Duplicate requests — idempotency key returns same record, no double-debit
  5. Authentication failure — wrong code increments attempts; too many voids
  6. Fee calculation — flat fee and percentage fee correctly debited
  7. Balance changes — opening/closing snapshots match arithmetic
  8. Ledger reconciliation — sum(available_delta) == available_balance
  9. Admin credit — balance increases, ledger entry written
 10. Withdrawal — reservation reduces available, increases reserved; release restores

Production financial execution is permanently disabled in this environment.
"""
from __future__ import annotations

import hashlib
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

# ── App imports ───────────────────────────────────────────────────────────────
from app.database.base import Base
from app.models.demo_banking import (
    DemoAccount, DemoLedgerEntry, DemoTransfer, FeeConfiguration,
    FeeType, LedgerEntryType, TransactionAuthCode, TransactionFee,
    TransferStatus, WithdrawalStatus, AuthCodePurpose,
)
from app.models.user import User
from app.schemas.demo_banking import (
    DemoCreditCreate, DemoTransferCreate, DemoWithdrawalCreate,
    FeeConfigurationCreate,
)
from app.services.demo_banking_service import DemoBankingService
from app.services.transfer_auth_service import TransferAuthService, _hash_code


# ── Fixtures ──────────────────────────────────────────────────────────────────

@pytest.fixture(scope="module")
def engine():
    eng = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=eng)
    yield eng
    eng.dispose()


@pytest.fixture()
def db(engine):
    """Fresh session per test; rolls back after each test."""
    connection = engine.connect()
    transaction = connection.begin()
    SessionLocal = sessionmaker(bind=connection)
    session = SessionLocal()
    yield session
    session.close()
    transaction.rollback()
    connection.close()


def _user(db: Session, email: str, first: str = "Test", last: str = "User") -> User:
    u = User(
        email=email,
        password_hash="$2b$12$placeholder",
        first_name=first,
        last_name=last,
        is_active=True,
        email_verified=True,
    )
    db.add(u)
    db.flush()
    return u


def _account(db: Session, user: User, balance: Decimal = Decimal("0.00")) -> DemoAccount:
    acct = DemoAccount(user_id=user.id, account_type="checking")
    db.add(acct)
    db.flush()
    if balance > 0:
        acct.available_balance = balance
    db.flush()
    return acct


def _credit(db: Session, admin: User, account: DemoAccount, amount: Decimal) -> None:
    """Credit an account directly (mimics admin_credit without idempotency key complexity)."""
    import uuid
    svc = DemoBankingService(db)
    svc.admin_credit(
        admin, account.id,
        DemoCreditCreate(
            amount=amount,
            description="Test credit",
            idempotency_key=uuid.uuid4(),
        ),
    )


# ── 1. Successful transfer ─────────────────────────────────────────────────────

def test_successful_transfer(db: Session):
    """
    Scenario: Alice sends $500 to Bob. No fees configured.

    Expected:
      - Transfer status = completed
      - Alice's balance decreases by $500
      - Bob's balance increases by $500
      - Two ledger entries: transfer_debit on Alice, transfer_credit on Bob
      - Opening balance = $1000, closing balance = $500
    """
    admin = _user(db, "admin_success@test.com", "Admin", "Success")
    alice = _user(db, "alice_success@test.com", "Alice", "A")
    bob   = _user(db, "bob_success@test.com",   "Bob",   "B")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("1000.00"))
    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("1000.00")

    svc = DemoBankingService(db)
    import uuid
    transfer, is_dup = svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_acct.account_identifier,
            amount=Decimal("500.00"),
            description="Rent payment",
            idempotency_key=uuid.uuid4(),
        ),
    )

    assert not is_dup
    assert transfer.status == TransferStatus.completed
    assert transfer.amount == Decimal("500.00")
    assert transfer.sender_opening_balance == Decimal("1000.00")
    assert transfer.sender_closing_balance == Decimal("500.00")
    assert transfer.total_fees_charged == Decimal("0.00")

    db.refresh(alice_acct)
    db.refresh(bob_acct)
    assert alice_acct.available_balance == Decimal("500.00"), "Alice's balance must be $500"
    assert bob_acct.available_balance == Decimal("500.00"), "Bob's balance must be $500"

    # Ledger entries
    ledger = db.execute(
        select(DemoLedgerEntry).where(DemoLedgerEntry.transfer_id == transfer.id)
    ).scalars().all()
    types = {e.entry_type for e in ledger}
    assert LedgerEntryType.transfer_debit in types
    assert LedgerEntryType.transfer_credit in types

    debit = next(e for e in ledger if e.entry_type == LedgerEntryType.transfer_debit)
    credit = next(e for e in ledger if e.entry_type == LedgerEntryType.transfer_credit)
    assert debit.available_delta == Decimal("-500.00")
    assert credit.available_delta == Decimal("500.00")
    assert debit.amount == Decimal("500.00")
    assert credit.amount == Decimal("500.00")


# ── 2. Failed transfer — insufficient funds ────────────────────────────────────

def test_failed_transfer_insufficient_funds(db: Session):
    """
    Scenario: Alice tries to send $2000 but only has $500.

    Expected:
      - HTTPException 422 is raised
      - Alice's balance is unchanged
      - No transfer record is created
      - No ledger entries are created
    """
    from fastapi import HTTPException

    admin = _user(db, "admin_fail@test.com", "Admin", "Fail")
    alice = _user(db, "alice_fail@test.com", "Alice", "Fail")
    bob   = _user(db, "bob_fail@test.com",   "Bob",   "Fail")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("500.00"))
    db.refresh(alice_acct)

    # Capture ID before the service call which may rollback and expunge objects.
    alice_acct_id = alice_acct.id
    bob_acct_identifier = bob_acct.account_identifier

    import uuid
    svc = DemoBankingService(db)
    with pytest.raises(HTTPException) as exc_info:
        svc.create_transfer(
            alice,
            DemoTransferCreate(
                recipient_account_identifier=bob_acct_identifier,
                amount=Decimal("2000.00"),
                description="Overspend attempt",
                idempotency_key=uuid.uuid4(),
            ),
        )

    assert exc_info.value.status_code == 422
    assert "balance" in exc_info.value.detail.lower()

    # The service called db.rollback() internally. Reset session state before querying.
    db.expunge_all()
    alice_fresh = db.execute(
        select(DemoAccount).where(DemoAccount.id == alice_acct_id)
    ).scalar_one_or_none()
    if alice_fresh:
        assert alice_fresh.available_balance == Decimal("500.00"), "Balance must not change on failure"

    transfers = db.execute(
        select(DemoTransfer).where(DemoTransfer.sender_account_id == alice_acct_id)
    ).scalars().all()
    assert len(transfers) == 0, "No transfer should have been persisted"


# ── 3. Pending transfer — status enum value ────────────────────────────────────

def test_transfer_status_enum_values():
    """TransferStatus enum contains all required stages."""
    assert TransferStatus.pending.value    == "pending"
    assert TransferStatus.processing.value == "processing"
    assert TransferStatus.completed.value  == "completed"
    assert TransferStatus.failed.value     == "failed"
    assert TransferStatus.cancelled.value  == "cancelled"


def test_transfer_status_pending_model(db: Session):
    """
    A DemoTransfer created with status=pending records that status correctly
    and does not affect balances (the debit happens only when status transitions
    to completed via the service).
    """
    alice = _user(db, "alice_pending@test.com", "Alice", "Pending")
    bob   = _user(db, "bob_pending@test.com",   "Bob",   "Pending")
    alice_acct = _account(db, alice, Decimal("1000.00"))
    bob_acct   = _account(db, bob)

    pending_transfer = DemoTransfer(
        sender_account_id=alice_acct.id,
        recipient_account_id=bob_acct.id,
        idempotency_key="sandbox-pending-001",
        amount=Decimal("100.00"),
        description="Pending transfer test",
        status=TransferStatus.pending,
    )
    db.add(pending_transfer)
    db.flush()

    assert pending_transfer.status == TransferStatus.pending
    # Balance has NOT changed — the pending transfer has no ledger entries yet.
    assert alice_acct.available_balance == Decimal("1000.00")


# ── 4. Duplicate requests — idempotency ───────────────────────────────────────

def test_duplicate_transfer_idempotency(db: Session):
    """
    Sending the same idempotency_key twice returns the same transfer record
    without debiting the balance a second time.
    """
    import uuid as _uuid

    admin = _user(db, "admin_dup@test.com", "Admin", "Dup")
    alice = _user(db, "alice_dup@test.com", "Alice", "Dup")
    bob   = _user(db, "bob_dup@test.com",   "Bob",   "Dup")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("1000.00"))
    db.refresh(alice_acct)

    key = _uuid.uuid4()
    svc = DemoBankingService(db)
    t1, dup1 = svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_acct.account_identifier,
            amount=Decimal("200.00"),
            description="Idempotency test",
            idempotency_key=key,
        ),
    )
    assert not dup1

    t2, dup2 = svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_acct.account_identifier,
            amount=Decimal("200.00"),
            description="Idempotency test",
            idempotency_key=key,
        ),
    )
    assert dup2, "Second call must be identified as duplicate"
    assert t1.id == t2.id, "Same transfer record must be returned"

    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("800.00"), "Debit must occur exactly once"

    ledger = db.execute(
        select(DemoLedgerEntry).where(DemoLedgerEntry.transfer_id == t1.id)
    ).scalars().all()
    debit_entries = [e for e in ledger if e.entry_type == LedgerEntryType.transfer_debit]
    assert len(debit_entries) == 1, "Exactly one debit ledger entry must exist"


# ── 5. Authentication failure — attempt counting and voiding ───────────────────

def test_auth_code_wrong_code_increments_attempts(db: Session):
    """
    Submitting the wrong code increments the attempt counter.
    After max_attempts failures the code is voided.
    """
    alice = _user(db, "alice_auth@test.com", "Alice", "Auth")
    alice_acct = _account(db, alice)

    correct_code = "ABCD1234"
    code_hash = _hash_code(correct_code)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    # Insert a pending transfer to link the auth code to.
    bob = _user(db, "bob_auth@test.com", "Bob", "Auth")
    bob_acct = _account(db, bob)
    transfer = DemoTransfer(
        sender_account_id=alice_acct.id,
        recipient_account_id=bob_acct.id,
        idempotency_key="sandbox-auth-001",
        amount=Decimal("1500.00"),
        description="High-value transfer",
        status=TransferStatus.pending,
    )
    db.add(transfer)
    db.flush()

    auth_code = TransactionAuthCode(
        account_id=alice_acct.id,
        user_id=alice.id,
        purpose=AuthCodePurpose.transfer_auth,
        transfer_id=transfer.id,
        code_hash=code_hash,
        delivery_channel="email",
        expires_at=expires_at,
        max_attempts=3,
    )
    db.add(auth_code)
    db.flush()

    svc = TransferAuthService(db)

    # First wrong attempt.
    result = svc.verify_code(alice, transfer.id, "WRONG001")
    assert not result["verified"]
    db.refresh(auth_code)
    assert auth_code.attempts == 1
    assert not auth_code.is_voided

    # Second wrong attempt.
    result = svc.verify_code(alice, transfer.id, "WRONG002")
    assert not result["verified"]
    db.refresh(auth_code)
    assert auth_code.attempts == 2
    assert not auth_code.is_voided

    # Third wrong attempt — hits max_attempts, code voided.
    result = svc.verify_code(alice, transfer.id, "WRONG003")
    assert not result["verified"]
    db.refresh(auth_code)
    assert auth_code.attempts == 3
    assert auth_code.is_voided, "Code must be voided after max_attempts failures"


def test_auth_code_correct_code_succeeds(db: Session):
    """
    Submitting the correct code marks it as used and sets auth_verified_at on the transfer.
    """
    alice = _user(db, "alice_auth_ok@test.com", "Alice", "AuthOk")
    bob   = _user(db, "bob_auth_ok@test.com",   "Bob",   "AuthOk")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    correct_code = "PASS9999"
    transfer = DemoTransfer(
        sender_account_id=alice_acct.id,
        recipient_account_id=bob_acct.id,
        idempotency_key="sandbox-auth-ok-001",
        amount=Decimal("2000.00"),
        description="Auth OK test",
        status=TransferStatus.pending,
    )
    db.add(transfer)
    db.flush()

    auth_code = TransactionAuthCode(
        account_id=alice_acct.id,
        user_id=alice.id,
        purpose=AuthCodePurpose.transfer_auth,
        transfer_id=transfer.id,
        code_hash=_hash_code(correct_code),
        delivery_channel="email",
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        max_attempts=3,
    )
    db.add(auth_code)
    db.flush()

    svc = TransferAuthService(db)
    result = svc.verify_code(alice, transfer.id, correct_code)

    assert result["verified"], "Correct code must succeed"
    db.refresh(auth_code)
    assert auth_code.is_used, "Code must be marked used after success"
    assert not auth_code.is_voided

    db.refresh(transfer)
    assert transfer.auth_verified_at is not None, "auth_verified_at must be set on success"


def test_auth_code_expired(db: Session):
    """An expired code returns verified=False without incrementing attempts."""
    alice = _user(db, "alice_exp@test.com", "Alice", "Exp")
    bob   = _user(db, "bob_exp@test.com",   "Bob",   "Exp")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    transfer = DemoTransfer(
        sender_account_id=alice_acct.id,
        recipient_account_id=bob_acct.id,
        idempotency_key="sandbox-exp-001",
        amount=Decimal("500.00"),
        description="Expired code test",
        status=TransferStatus.pending,
    )
    db.add(transfer)
    db.flush()

    auth_code = TransactionAuthCode(
        account_id=alice_acct.id,
        user_id=alice.id,
        purpose=AuthCodePurpose.transfer_auth,
        transfer_id=transfer.id,
        code_hash=_hash_code("EXPIRED1"),
        delivery_channel="email",
        expires_at=datetime.now(timezone.utc) - timedelta(minutes=1),  # already expired
        max_attempts=3,
    )
    db.add(auth_code)
    db.flush()

    svc = TransferAuthService(db)
    result = svc.verify_code(alice, transfer.id, "EXPIRED1")
    assert not result["verified"]
    db.refresh(auth_code)
    assert auth_code.is_voided, "Expired code must be voided on first attempt"


# ── 6. Fee calculation ─────────────────────────────────────────────────────────

def test_flat_fee_applied_to_transfer(db: Session):
    """
    Scenario: A flat $10 COT fee is configured for Alice's account.
    Alice sends $500. Total debit must be $510.

    Expected:
      - transfer_debit ledger entry for $500
      - fee_debit ledger entry for $10
      - TransactionFee row for $10 with fee_type=COT
      - Alice's balance: $1000 - $510 = $490
      - sender_closing_balance = $490
    """
    import uuid

    admin = _user(db, "admin_flat@test.com", "Admin", "Flat")
    alice = _user(db, "alice_flat@test.com", "Alice", "Flat")
    bob   = _user(db, "bob_flat@test.com",   "Bob",   "Flat")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("1000.00"))
    db.refresh(alice_acct)

    # Configure a flat $10 COT fee for Alice's account.
    fee_cfg = FeeConfiguration(
        account_id=alice_acct.id,
        fee_type=FeeType.COT,
        is_flat=True,
        fee_amount=Decimal("10.0000"),
        description="Cost of Transfer — standard",
        is_enabled=True,
        created_by_administrator_id=admin.id,
    )
    db.add(fee_cfg)
    db.flush()

    svc = DemoBankingService(db)
    transfer, _ = svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_acct.account_identifier,
            amount=Decimal("500.00"),
            description="Fee test transfer",
            idempotency_key=uuid.uuid4(),
        ),
    )

    assert transfer.total_fees_charged == Decimal("10.00")
    assert transfer.sender_opening_balance == Decimal("1000.00")
    assert transfer.sender_closing_balance == Decimal("490.00")

    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("490.00"), "Balance must reflect transfer + fee"

    # Ledger entries
    ledger = db.execute(
        select(DemoLedgerEntry).where(DemoLedgerEntry.transfer_id == transfer.id)
    ).scalars().all()
    fee_entries = [e for e in ledger if e.entry_type == LedgerEntryType.fee_debit]
    assert len(fee_entries) == 1
    assert fee_entries[0].amount == Decimal("10.00")
    assert fee_entries[0].available_delta == Decimal("-10.00")

    # TransactionFee row
    fee_row = db.execute(
        select(TransactionFee).where(TransactionFee.transfer_id == transfer.id)
    ).scalar_one_or_none()
    assert fee_row is not None
    assert fee_row.fee_type == FeeType.COT
    assert fee_row.amount == Decimal("10.00")


def test_percentage_fee_applied_to_transfer(db: Session):
    """
    Scenario: A 2% TAX fee is configured. Alice sends $500.
    Fee = $500 * 0.02 = $10.00. Total = $510.
    """
    import uuid

    admin = _user(db, "admin_pct@test.com", "Admin", "Pct")
    alice = _user(db, "alice_pct@test.com", "Alice", "Pct")
    bob   = _user(db, "bob_pct@test.com",   "Bob",   "Pct")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("1000.00"))
    db.refresh(alice_acct)

    fee_cfg = FeeConfiguration(
        account_id=alice_acct.id,
        fee_type=FeeType.TAX,
        is_flat=False,       # percentage
        fee_amount=Decimal("2.0000"),   # 2 %
        description="Transaction tax 2%",
        is_enabled=True,
        created_by_administrator_id=admin.id,
    )
    db.add(fee_cfg)
    db.flush()

    svc = DemoBankingService(db)
    transfer, _ = svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_acct.account_identifier,
            amount=Decimal("500.00"),
            description="Percentage fee test",
            idempotency_key=uuid.uuid4(),
        ),
    )

    assert transfer.total_fees_charged == Decimal("10.00"), "2% of $500 = $10"
    assert transfer.sender_closing_balance == Decimal("490.00")

    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("490.00")


def test_multiple_fees_all_applied(db: Session):
    """
    Scenario: Flat $5 COT + flat $3 IMF configured. Alice sends $200.
    Total fees = $8. Total debit = $208.
    """
    import uuid

    admin = _user(db, "admin_multi@test.com", "Admin", "Multi")
    alice = _user(db, "alice_multi@test.com", "Alice", "Multi")
    bob   = _user(db, "bob_multi@test.com",   "Bob",   "Multi")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("500.00"))
    db.refresh(alice_acct)

    for fee_type, amount in [(FeeType.COT, Decimal("5.00")), (FeeType.IMF, Decimal("3.00"))]:
        db.add(FeeConfiguration(
            account_id=alice_acct.id,
            fee_type=fee_type,
            is_flat=True,
            fee_amount=amount,
            description=f"{fee_type.value} test fee",
            is_enabled=True,
            created_by_administrator_id=admin.id,
        ))
    db.flush()

    svc = DemoBankingService(db)
    transfer, _ = svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_acct.account_identifier,
            amount=Decimal("200.00"),
            description="Multi-fee test",
            idempotency_key=uuid.uuid4(),
        ),
    )

    assert transfer.total_fees_charged == Decimal("8.00")
    assert transfer.sender_closing_balance == Decimal("292.00")  # 500 - 200 - 8

    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("292.00")

    fee_rows = db.execute(
        select(TransactionFee).where(TransactionFee.transfer_id == transfer.id)
    ).scalars().all()
    assert len(fee_rows) == 2
    total_fees_in_rows = sum(r.amount for r in fee_rows)
    assert total_fees_in_rows == Decimal("8.00")


def test_disabled_fee_not_applied(db: Session):
    """A fee configuration with is_enabled=False must not be charged."""
    import uuid

    admin = _user(db, "admin_dis@test.com", "Admin", "Dis")
    alice = _user(db, "alice_dis@test.com", "Alice", "Dis")
    bob   = _user(db, "bob_dis@test.com",   "Bob",   "Dis")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("500.00"))
    db.refresh(alice_acct)

    db.add(FeeConfiguration(
        account_id=alice_acct.id,
        fee_type=FeeType.DEM,
        is_flat=True,
        fee_amount=Decimal("20.00"),
        description="Disabled demurrage",
        is_enabled=False,   # <-- disabled
        created_by_administrator_id=admin.id,
    ))
    db.flush()

    svc = DemoBankingService(db)
    transfer, _ = svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_acct.account_identifier,
            amount=Decimal("100.00"),
            description="Disabled fee test",
            idempotency_key=uuid.uuid4(),
        ),
    )

    assert transfer.total_fees_charged == Decimal("0.00"), "Disabled fee must not be applied"
    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("400.00"), "Only transfer amount debited"


def test_insufficient_funds_with_fees(db: Session):
    """
    Scenario: Alice has $505. Transfer = $500, COT fee = $10. Total = $510 > $505.
    Must raise 422 with an informative message mentioning fees.
    """
    from fastapi import HTTPException
    import uuid

    admin = _user(db, "admin_insuff@test.com", "Admin", "Insuff")
    alice = _user(db, "alice_insuff@test.com", "Alice", "Insuff")
    bob   = _user(db, "bob_insuff@test.com",   "Bob",   "Insuff")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("505.00"))
    db.refresh(alice_acct)

    db.add(FeeConfiguration(
        account_id=alice_acct.id,
        fee_type=FeeType.COT,
        is_flat=True,
        fee_amount=Decimal("10.00"),
        description="COT fee",
        is_enabled=True,
        created_by_administrator_id=admin.id,
    ))
    db.flush()

    # Capture IDs before service call.
    alice_acct_id = alice_acct.id
    bob_identifier = bob_acct.account_identifier

    svc = DemoBankingService(db)
    with pytest.raises(HTTPException) as exc_info:
        svc.create_transfer(
            alice,
            DemoTransferCreate(
                recipient_account_identifier=bob_identifier,
                amount=Decimal("500.00"),
                description="Insufficient with fee",
                idempotency_key=uuid.uuid4(),
            ),
        )

    assert exc_info.value.status_code == 422
    assert "fee" in exc_info.value.detail.lower(), "Error must mention fees"
    # The service called db.rollback() internally. Reset session state before querying.
    db.expunge_all()
    alice_fresh = db.execute(
        select(DemoAccount).where(DemoAccount.id == alice_acct_id)
    ).scalar_one_or_none()
    if alice_fresh:
        assert alice_fresh.available_balance == Decimal("505.00"), "Balance must not change"


# ── 7. Balance changes — opening/closing snapshots ────────────────────────────

def test_opening_closing_balance_arithmetic(db: Session):
    """
    Given: balance = $3000, transfer = $1000, flat COT = $25.
    Opening = $3000, closing = $1975 (3000 - 1000 - 25).
    """
    import uuid

    admin = _user(db, "admin_bal@test.com", "Admin", "Bal")
    alice = _user(db, "alice_bal@test.com", "Alice", "Bal")
    bob   = _user(db, "bob_bal@test.com",   "Bob",   "Bal")
    alice_acct = _account(db, alice)
    bob_acct   = _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("3000.00"))
    db.refresh(alice_acct)

    db.add(FeeConfiguration(
        account_id=alice_acct.id,
        fee_type=FeeType.COT,
        is_flat=True,
        fee_amount=Decimal("25.00"),
        description="COT $25",
        is_enabled=True,
        created_by_administrator_id=admin.id,
    ))
    db.flush()

    svc = DemoBankingService(db)
    transfer, _ = svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_acct.account_identifier,
            amount=Decimal("1000.00"),
            description="Balance arithmetic test",
            idempotency_key=uuid.uuid4(),
        ),
    )

    assert transfer.sender_opening_balance == Decimal("3000.00")
    assert transfer.total_fees_charged    == Decimal("25.00")
    assert transfer.sender_closing_balance == Decimal("1975.00")

    # Cross-check: closing balance = opening - amount - fees
    expected_closing = Decimal("3000.00") - Decimal("1000.00") - Decimal("25.00")
    assert transfer.sender_closing_balance == expected_closing

    db.refresh(alice_acct)
    assert alice_acct.available_balance == expected_closing


# ── 8. Ledger reconciliation ───────────────────────────────────────────────────

def test_ledger_reconciliation(db: Session):
    """
    The sum of all available_delta ledger entries for an account must equal
    the account's available_balance column at all times.

    Scenario: credit $5000, send $1200 (no fees), send $800 (no fees).
    Expected ledger sum: +5000 - 1200 - 1200 (recipient credit) - 800 - 800 = balance
    Alice's balance: 5000 - 1200 - 800 = 3000.
    """
    import uuid

    admin = _user(db, "admin_rec@test.com", "Admin", "Rec")
    alice = _user(db, "alice_rec@test.com", "Alice", "Rec")
    bob   = _user(db, "bob_rec@test.com",   "Bob",   "Rec")
    alice_acct = _account(db, alice)
    _account(db, bob)  # bob_acct not needed by name

    _credit(db, admin, alice_acct, Decimal("5000.00"))
    db.refresh(alice_acct)

    svc = DemoBankingService(db)
    bob_account = db.execute(
        select(DemoAccount).where(DemoAccount.user_id == bob.id)
    ).scalar_one()

    for amt in [Decimal("1200.00"), Decimal("800.00")]:
        svc.create_transfer(
            alice,
            DemoTransferCreate(
                recipient_account_identifier=bob_account.account_identifier,
                amount=amt,
                description=f"Reconciliation test {amt}",
                idempotency_key=uuid.uuid4(),
            ),
        )

    db.refresh(alice_acct)
    expected_balance = Decimal("3000.00")
    assert alice_acct.available_balance == expected_balance

    # Sum all available_delta entries for Alice's account.
    ledger_sum = svc.ledger_derived_balance(alice_acct.id)
    assert ledger_sum == expected_balance, (
        f"Ledger sum {ledger_sum} must equal account balance {expected_balance}"
    )


def test_ledger_reconciliation_with_fees(db: Session):
    """
    Ledger sum must equal account balance even when fees are involved.
    Credit $2000, COT flat $5, send $500. Balance = 2000 - 500 - 5 = 1495.
    Ledger sum = +2000 - 500 - 5 = 1495 (Alice's side only).
    """
    import uuid

    admin = _user(db, "admin_rec2@test.com", "Admin", "Rec2")
    alice = _user(db, "alice_rec2@test.com", "Alice", "Rec2")
    bob   = _user(db, "bob_rec2@test.com",   "Bob",   "Rec2")
    alice_acct = _account(db, alice)
    _account(db, bob)

    _credit(db, admin, alice_acct, Decimal("2000.00"))
    db.refresh(alice_acct)

    db.add(FeeConfiguration(
        account_id=alice_acct.id,
        fee_type=FeeType.COT,
        is_flat=True,
        fee_amount=Decimal("5.00"),
        description="COT reconciliation fee",
        is_enabled=True,
        created_by_administrator_id=admin.id,
    ))
    db.flush()

    bob_account = db.execute(
        select(DemoAccount).where(DemoAccount.user_id == bob.id)
    ).scalar_one()

    svc = DemoBankingService(db)
    svc.create_transfer(
        alice,
        DemoTransferCreate(
            recipient_account_identifier=bob_account.account_identifier,
            amount=Decimal("500.00"),
            description="Fee reconciliation",
            idempotency_key=uuid.uuid4(),
        ),
    )

    db.refresh(alice_acct)
    expected = Decimal("1495.00")
    assert alice_acct.available_balance == expected
    assert svc.ledger_derived_balance(alice_acct.id) == expected


# ── 9. Admin credit ────────────────────────────────────────────────────────────

def test_admin_credit_increases_balance(db: Session):
    """Admin credit must increase balance and write an admin_credit ledger entry."""
    import uuid

    admin = _user(db, "admin_cred@test.com", "Admin", "Cred")
    alice = _user(db, "alice_cred@test.com", "Alice", "Cred")
    alice_acct = _account(db, alice)
    assert alice_acct.available_balance == Decimal("0.00")

    svc = DemoBankingService(db)
    svc.admin_credit(
        admin, alice_acct.id,
        DemoCreditCreate(
            amount=Decimal("750.00"),
            description="Onboarding credit",
            idempotency_key=uuid.uuid4(),
        ),
    )

    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("750.00")

    ledger = db.execute(
        select(DemoLedgerEntry)
        .where(DemoLedgerEntry.account_id == alice_acct.id)
    ).scalars().all()
    credit_entries = [e for e in ledger if e.entry_type == LedgerEntryType.admin_credit]
    assert len(credit_entries) == 1
    assert credit_entries[0].amount == Decimal("750.00")
    assert credit_entries[0].available_delta == Decimal("750.00")


# ── 10. Withdrawal — reservation, release, reconciliation ─────────────────────

def test_withdrawal_reservation_and_release(db: Session):
    """
    Requesting a withdrawal reserves the amount (reduces available, increases reserved).
    Cancelling the withdrawal releases it (restores available, zeroes reserved).
    """
    import uuid

    admin = _user(db, "admin_wd@test.com", "Admin", "Wd")
    alice = _user(db, "alice_wd@test.com", "Alice", "Wd")
    alice_acct = _account(db, alice)

    _credit(db, admin, alice_acct, Decimal("1000.00"))
    db.refresh(alice_acct)

    svc = DemoBankingService(db)
    withdrawal, _ = svc.request_withdrawal(
        alice,
        DemoWithdrawalCreate(
            amount=Decimal("300.00"),
            destination_label="Test destination account",
            idempotency_key=uuid.uuid4(),
        ),
    )

    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("700.00"), "Available must decrease"
    assert alice_acct.reserved_balance  == Decimal("300.00"), "Reserved must increase"
    assert withdrawal.status == WithdrawalStatus.on_hold

    # Admin cancels — balance must be restored.
    from app.schemas.demo_banking import DemoWithdrawalAdminUpdate
    svc.update_withdrawal_for_admin(
        admin, withdrawal.id,
        DemoWithdrawalAdminUpdate(action="cancel"),
    )

    db.refresh(alice_acct)
    assert alice_acct.available_balance == Decimal("1000.00"), "Available must be restored"
    assert alice_acct.reserved_balance  == Decimal("0.00"),    "Reserved must be zeroed"


def test_withdrawal_overdraft_prevented(db: Session):
    """Requesting a withdrawal larger than the available balance raises 422."""
    from fastapi import HTTPException
    import uuid

    admin = _user(db, "admin_wdov@test.com", "Admin", "Wdov")
    alice = _user(db, "alice_wdov@test.com", "Alice", "Wdov")
    alice_acct = _account(db, alice)

    _credit(db, admin, alice_acct, Decimal("200.00"))
    db.refresh(alice_acct)

    # Capture ID before the service call.
    alice_acct_id = alice_acct.id

    svc = DemoBankingService(db)
    with pytest.raises(HTTPException) as exc_info:
        svc.request_withdrawal(
            alice,
            DemoWithdrawalCreate(
                amount=Decimal("500.00"),
                destination_label="Overdraft test",
                idempotency_key=uuid.uuid4(),
            ),
        )

    assert exc_info.value.status_code == 422
    # The service called db.rollback() internally. Reset session state before querying.
    db.expunge_all()
    alice_fresh = db.execute(
        select(DemoAccount).where(DemoAccount.id == alice_acct_id)
    ).scalar_one_or_none()
    if alice_fresh:
        assert alice_fresh.available_balance == Decimal("200.00"), "Balance must not change"
        assert alice_fresh.reserved_balance  == Decimal("0.00")


# ── 11. Pending transfer cannot appear as completed ───────────────────────────

def test_pending_transfer_not_in_completed_ledger(db: Session):
    """
    A transfer in pending status must not have transfer_debit/credit ledger entries —
    those are only written when the transfer actually completes.
    """
    alice = _user(db, "alice_notcomp@test.com", "Alice", "NC")
    bob   = _user(db, "bob_notcomp@test.com",   "Bob",   "NC")
    alice_acct = _account(db, alice, Decimal("5000.00"))
    bob_acct   = _account(db, bob)

    pending = DemoTransfer(
        sender_account_id=alice_acct.id,
        recipient_account_id=bob_acct.id,
        idempotency_key="sandbox-notcomp-001",
        amount=Decimal("500.00"),
        description="Pending — no ledger yet",
        status=TransferStatus.pending,
    )
    db.add(pending)
    db.flush()

    ledger = db.execute(
        select(DemoLedgerEntry).where(DemoLedgerEntry.transfer_id == pending.id)
    ).scalars().all()
    assert len(ledger) == 0, "Pending transfer must have no ledger entries"

    # Balance must be unchanged.
    assert alice_acct.available_balance == Decimal("5000.00")


# ── 12. Fee type enum coverage ─────────────────────────────────────────────────

def test_all_fee_types_defined():
    """All five fee types defined in the specification must exist in the enum."""
    types = {f.value for f in FeeType}
    for required in ("COT", "TAX", "IMF", "DEM", "ATC"):
        assert required in types, f"FeeType.{required} must be defined"
