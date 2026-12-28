"""Focused tests for the 12-digit account number feature.

Run with:
    cd backend
    python -m pytest tests/test_account_number.py -v

Covers:
  1.  _demo_account_number() produces exactly 12 decimal digits
  2.  Generator output is different for each call (uniqueness in practice)
  3.  account_number is distinct from account_identifier
  4.  New DemoAccount row receives a 12-digit account_number automatically
  5.  Two accounts for the same user (checking + savings) get different numbers
  6.  Two accounts for different users get different numbers
  7.  account_identifier is preserved and unchanged for transfer lookups
  8.  Migration backfill helper produces 12-digit output for any identifier
  9.  Migration backfill is deterministic: same identifier → same number
  10. Account overview response includes account_number
  11. Admin account list response includes account_number
  12. account_number exposed in AccountSummary schema
"""
from __future__ import annotations

import re
import uuid as _uuid
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app.database.base import Base
from app.models.demo_banking import DemoAccount, AccountType
from app.models.user import User
from app.models.demo_banking import _demo_account_number          # noqa: PLC2701
from app.schemas.demo_banking import AccountSummary
from app.services.demo_banking_service import DemoBankingService
from app.schemas.demo_banking import DemoCreditCreate

# ── Migration backfill helper (duplicated from the migration for testability) ─
def _derive_account_number(account_identifier: str) -> str:
    hex_part = account_identifier.split("-")[-1] if "-" in account_identifier else account_identifier
    n = int(hex_part, 16) % (10 ** 11)
    body = str(n).zfill(11)
    check = str(sum(int(d) for d in body) % 10)
    return body + check


TWELVE_DIGITS = re.compile(r"^\d{12}$")

# ── Fixtures ───────────────────────────────────────────────────────────────────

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
def db(engine) -> Session:
    connection = engine.connect()
    transaction = connection.begin()
    session = sessionmaker(bind=connection)()
    yield session
    session.close()
    transaction.rollback()
    connection.close()


def _user(db: Session, email: str) -> User:
    u = User(
        email=email,
        password_hash="$2b$12$placeholder",
        first_name="Acct",
        last_name="Test",
        is_active=True,
        email_verified=True,
    )
    db.add(u)
    db.flush()
    return u


def _account(db: Session, user: User, account_type: str = "checking") -> DemoAccount:
    acct = DemoAccount(user_id=user.id, account_type=account_type)
    db.add(acct)
    db.flush()
    return acct


# ── 1. Generator produces exactly 12 decimal digits ───────────────────────────

def test_generator_produces_12_digits():
    for _ in range(50):
        num = _demo_account_number()
        assert TWELVE_DIGITS.match(num), f"Expected 12 digits, got: {num!r}"


# ── 2. Generator produces unique numbers in practice ─────────────────────────

def test_generator_uniqueness():
    numbers = {_demo_account_number() for _ in range(1000)}
    assert len(numbers) >= 990, "Expected high uniqueness across 1000 calls"


# ── 3. account_number is distinct from account_identifier ─────────────────────

def test_account_number_distinct_from_identifier(db: Session):
    user = _user(db, "distinct@acctnum.test")
    acct = _account(db, user)
    assert acct.account_number != acct.account_identifier
    assert TWELVE_DIGITS.match(acct.account_number), (
        f"account_number must be 12 digits, got: {acct.account_number!r}"
    )
    assert acct.account_identifier.startswith("DBDA-DEMO-"), (
        "account_identifier must retain its DBDA-DEMO- prefix"
    )


# ── 4. New DemoAccount row gets account_number automatically ──────────────────

def test_new_account_has_account_number(db: Session):
    user = _user(db, "newacct@acctnum.test")
    acct = DemoAccount(user_id=user.id, account_type="checking")
    db.add(acct)
    db.flush()
    assert acct.account_number is not None
    assert TWELVE_DIGITS.match(acct.account_number)


# ── 5. Two accounts for same user get different numbers ───────────────────────

def test_two_accounts_same_user_different_numbers(db: Session):
    user = _user(db, "twoaccounts@acctnum.test")
    checking = DemoAccount(user_id=user.id, account_type="checking")
    savings  = DemoAccount(user_id=user.id, account_type="savings")
    db.add(checking)
    db.add(savings)
    db.flush()
    assert checking.account_number != savings.account_number, (
        "Checking and savings accounts must have distinct account numbers"
    )


# ── 6. Two accounts for different users get different numbers ─────────────────

def test_two_users_different_account_numbers(db: Session):
    user_a = _user(db, "usera@acctnum.test")
    user_b = _user(db, "userb@acctnum.test")
    acct_a = _account(db, user_a)
    acct_b = _account(db, user_b)
    assert acct_a.account_number != acct_b.account_number


# ── 7. account_identifier preserved for transfer lookups ─────────────────────

def test_account_identifier_preserved(db: Session):
    user = _user(db, "identifier@acctnum.test")
    acct = _account(db, user)
    original_identifier = acct.account_identifier
    # Simulate a reload from DB
    db.expire(acct)
    db.refresh(acct)
    assert acct.account_identifier == original_identifier
    assert acct.account_identifier.startswith("DBDA-DEMO-")
    # account_number must not equal account_identifier
    assert acct.account_number != acct.account_identifier


# ── 8. Migration backfill helper produces 12-digit output ─────────────────────

def test_backfill_produces_12_digits():
    test_identifiers = [
        "DBDA-DEMO-A1B2C3D4E5F6",
        "DBDA-DEMO-000000000000",
        "DBDA-DEMO-FFFFFFFFFFFF",
        "DBDA-DEMO-123456789ABC",
    ]
    for ident in test_identifiers:
        result = _derive_account_number(ident)
        assert TWELVE_DIGITS.match(result), (
            f"Backfill of {ident!r} produced {result!r} — expected 12 digits"
        )


# ── 9. Migration backfill is deterministic ────────────────────────────────────

def test_backfill_is_deterministic():
    identifier = "DBDA-DEMO-AABBCCDDEEFF"
    r1 = _derive_account_number(identifier)
    r2 = _derive_account_number(identifier)
    assert r1 == r2, "Same identifier must always produce the same account number"


# ── 10. Customer overview includes account_number ────────────────────────────

def test_overview_includes_account_number(db: Session):
    admin = _user(db, "admin_ov@acctnum.test")
    user  = _user(db, "customer_ov@acctnum.test")
    _account(db, user)

    svc = DemoBankingService(db)
    overview = svc.customer_overview(user)

    assert "accounts" in overview
    assert len(overview["accounts"]) >= 1
    for summary in overview["accounts"]:
        assert "account_number" in summary, "account_number must be in overview accounts"
        assert TWELVE_DIGITS.match(str(summary["account_number"])), (
            f"account_number in overview must be 12 digits, got: {summary['account_number']!r}"
        )


# ── 11. Admin account list includes account_number ────────────────────────────

def test_admin_list_includes_account_number(db: Session):
    admin = _user(db, "admin_al@acctnum.test")
    user  = _user(db, "customer_al@acctnum.test")
    _account(db, user)

    svc = DemoBankingService(db)
    rows = svc.list_accounts_for_admin(query=None, limit=50)

    # Find the row for our test user
    matches = [r for r in rows if r["customer_email"] == user.email]
    assert len(matches) >= 1
    for row in matches:
        assert "account_number" in row, "account_number must be in admin account list"
        assert TWELVE_DIGITS.match(str(row["account_number"])), (
            f"account_number must be 12 digits, got: {row['account_number']!r}"
        )


# ── 12. AccountSummary schema includes account_number field ──────────────────

def test_account_summary_schema_has_account_number():
    fields = AccountSummary.model_fields
    assert "account_number" in fields, (
        "AccountSummary Pydantic schema must declare account_number field"
    )


# ── 13. account_number uniqueness enforced at DB level ───────────────────────

def test_duplicate_account_number_rejected(db: Session):
    """Two accounts cannot share the same account_number (DB unique constraint)."""
    from sqlalchemy.exc import IntegrityError

    user_x = _user(db, "dupx@acctnum.test")
    user_y = _user(db, "dupy@acctnum.test")

    acct_x = DemoAccount(user_id=user_x.id, account_type="checking")
    db.add(acct_x)
    db.flush()

    # Force the second account to have the same account_number
    acct_y = DemoAccount(
        user_id=user_y.id,
        account_type="checking",
        account_number=acct_x.account_number,  # deliberate duplicate
    )
    db.add(acct_y)
    with pytest.raises((IntegrityError, Exception)):
        db.flush()
    db.rollback()
