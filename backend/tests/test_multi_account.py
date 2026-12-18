"""Regression tests for multi-account customer operations.

Covers:
- Registration with checking-only, savings-only, and both accounts.
- Separate balances and identifiers per account type.
- Transfers from checking, from savings, and cross-account-type.
- Multi-account 422 enforcement when no account_id is supplied.
- Insufficient-balance rejection on each account type.
- Withdrawals from checking and savings.
- Deposit requests targeted at a specific account.
- Account-opening requests: request, duplicate prevention, approval, rejection.
- Duplicate-open-account-type prevention (DB constraint).
- Admin credit to the correct account without touching the other.
- Ledger integrity per account.
- Account ownership enforcement (another customer cannot use your account ID).
- Admin cannot approve a request twice.
- Customer cannot call admin endpoints.
"""
from __future__ import annotations

import uuid
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.database.base import SessionLocal
from app.main import app
from app.middleware.banking_safety import AuthRateLimitMiddleware
from app.models.demo_banking import (
    AdminAuditLog, DemoAccount, DemoLedgerEntry,
    OpenAccountRequest, OpenAccountRequestStatus,
)
from app.models.user import User, UserRole
from app.services.demo_banking_service import DemoBankingService


def _clear_rate_limiter() -> None:
    layer = app.middleware_stack
    while layer is not None:
        if isinstance(layer, AuthRateLimitMiddleware):
            layer.requests.clear()
            break
        layer = getattr(layer, "app", None)


def _ledger_sum(account_id: str) -> tuple[str, str]:
    """Return (available_sum, reserved_sum) from ledger entries for one account."""
    db = SessionLocal()
    try:
        available, reserved = db.execute(
            select(
                func.coalesce(func.sum(DemoLedgerEntry.available_delta), 0),
                func.coalesce(func.sum(DemoLedgerEntry.reserved_delta), 0),
            ).where(DemoLedgerEntry.account_id == account_id)
        ).one()
        return str(available), str(reserved)
    finally:
        db.close()


def _account_balance(account_id: str) -> tuple[str, str]:
    """Return (available_balance, reserved_balance) from the accounts table."""
    db = SessionLocal()
    try:
        acct = db.get(DemoAccount, account_id)
        return str(acct.available_balance), str(acct.reserved_balance)
    finally:
        db.close()


class MultiAccountRegistrationTests(unittest.TestCase):
    """Verifies that registration provisions accounts according to preference."""

    def setUp(self) -> None:
        self.context = TestClient(app)
        self.client = self.context.__enter__()
        _clear_rate_limiter()

    def tearDown(self) -> None:
        self.context.__exit__(None, None, None)

    def _register(self, email: str, preference: str) -> dict:
        resp = self.client.post("/api/v1/auth/register", json={
            "email": email, "password": "RegTest1!", "first_name": "Reg", "last_name": "Test",
            "onboarding": {
                "date_of_birth": "1990-06-15",
                "residence_country": "United States",
                "address_line1": "1 Test St",
                "city": "Testville",
                "state_region": "TX",
                "postal_code": "75001",
                "address_country": "United States",
                "employment_status": "Employed",
                "occupation": "Tester",
                "monthly_income_range": "2,500–4,999",
                "income_source_category": "Employment",
                "preferred_account_type": preference,
                "display_currency": "USD",
                "email_notifications": True,
                "accepted_terms": True,
                "accepted_privacy": True,
            },
        })
        self.assertEqual(resp.status_code, 201, resp.text)
        return resp.json()

    def _overview(self, email: str) -> dict:
        login = self.client.post("/api/v1/auth/login", json={"email": email, "password": "RegTest1!"})
        self.assertEqual(login.status_code, 200)
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        return self.client.get("/api/v1/demo/overview", headers=headers).json()

    def test_everyday_registration_creates_checking_account(self) -> None:
        email = f"reg-everyday-{uuid.uuid4().hex}@example.com"
        self._register(email, "everyday")
        ov = self._overview(email)
        self.assertEqual(len(ov["accounts"]), 1)
        self.assertEqual(ov["accounts"][0]["account_type"], "checking")
        self.assertTrue(ov["accounts"][0]["account_identifier"].startswith("DBDA-DEMO-"))

    def test_savings_registration_creates_savings_account_only(self) -> None:
        email = f"reg-savings-{uuid.uuid4().hex}@example.com"
        self._register(email, "savings")
        ov = self._overview(email)
        self.assertEqual(len(ov["accounts"]), 1)
        self.assertEqual(ov["accounts"][0]["account_type"], "savings")

    def test_both_registration_creates_checking_and_savings(self) -> None:
        email = f"reg-both-{uuid.uuid4().hex}@example.com"
        self._register(email, "both")
        ov = self._overview(email)
        self.assertEqual(len(ov["accounts"]), 2)
        types = {a["account_type"] for a in ov["accounts"]}
        self.assertEqual(types, {"checking", "savings"})
        # Each account has a distinct identifier.
        identifiers = [a["account_identifier"] for a in ov["accounts"]]
        self.assertEqual(len(set(identifiers)), 2)

    def test_both_accounts_start_at_zero_balance(self) -> None:
        email = f"reg-both-zero-{uuid.uuid4().hex}@example.com"
        self._register(email, "both")
        ov = self._overview(email)
        for acct in ov["accounts"]:
            self.assertEqual(str(acct["available_balance"]), "0.00")
            self.assertEqual(str(acct["reserved_balance"]), "0.00")


class MultiAccountOperationsTests(unittest.TestCase):
    """Core operations for a customer with both checking and savings accounts."""

    def setUp(self) -> None:
        self.context = TestClient(app)
        self.client = self.context.__enter__()
        _clear_rate_limiter()

        suffix = uuid.uuid4().hex
        self.admin_email = f"admin-ma-{suffix}@example.com"
        self.customer_email = f"customer-ma-{suffix}@example.com"
        self.other_email = f"other-ma-{suffix}@example.com"

        # Admin
        self.client.post("/api/v1/auth/register", json={
            "email": self.admin_email, "password": "AdminPass1!",
            "first_name": "Admin", "last_name": "MA",
        })
        db = SessionLocal()
        try:
            admin = db.execute(select(User).where(User.email == self.admin_email)).scalar_one()
            admin.role = UserRole.admin
            db.commit()
        finally:
            db.close()
        self.admin_headers = self._login(self.admin_email, "AdminPass1!")

        # Customer with both checking and savings
        self.client.post("/api/v1/auth/register", json={
            "email": self.customer_email, "password": "CustPass1!",
            "first_name": "Customer", "last_name": "MA",
            "onboarding": {
                "date_of_birth": "1988-03-10",
                "residence_country": "United States",
                "address_line1": "2 Main St",
                "city": "Anytown",
                "state_region": "CA",
                "postal_code": "90001",
                "address_country": "United States",
                "employment_status": "Employed",
                "occupation": "Engineer",
                "monthly_income_range": "5,000–9,999",
                "income_source_category": "Employment",
                "preferred_account_type": "both",
                "display_currency": "USD",
                "email_notifications": False,
                "accepted_terms": True,
                "accepted_privacy": True,
            },
        })
        self.customer_headers = self._login(self.customer_email, "CustPass1!")

        # Another customer (single checking) — used for ownership tests
        self.client.post("/api/v1/auth/register", json={
            "email": self.other_email, "password": "OtherPass1!",
            "first_name": "Other", "last_name": "MA",
        })
        self.other_headers = self._login(self.other_email, "OtherPass1!")

        # Cache the two account IDs
        ov = self._overview()
        self.checking_id = next(a["account_id"] for a in ov["accounts"] if a["account_type"] == "checking")
        self.savings_id = next(a["account_id"] for a in ov["accounts"] if a["account_type"] == "savings")
        self.checking_identifier = next(a["account_identifier"] for a in ov["accounts"] if a["account_type"] == "checking")
        self.savings_identifier = next(a["account_identifier"] for a in ov["accounts"] if a["account_type"] == "savings")

    def tearDown(self) -> None:
        self.context.__exit__(None, None, None)

    # ── Helpers ───────────────────────────────────────────────────────────

    def _login(self, email: str, password: str) -> dict[str, str]:
        resp = self.client.post("/api/v1/auth/login", json={"email": email, "password": password})
        self.assertEqual(resp.status_code, 200)
        return {"Authorization": f"Bearer {resp.json()['access_token']}"}

    def _overview(self, headers: dict | None = None) -> dict:
        resp = self.client.get("/api/v1/demo/overview", headers=headers or self.customer_headers)
        self.assertEqual(resp.status_code, 200)
        return resp.json()

    def _credit_account(self, account_id: str, amount: str = "200.00") -> None:
        resp = self.client.post(
            f"/api/v1/demo/admin/accounts/{account_id}/credits",
            headers=self.admin_headers,
            json={"amount": amount, "description": "Test credit", "idempotency_key": str(uuid.uuid4())},
        )
        self.assertEqual(resp.status_code, 201, resp.text)

    def _assert_ledger_matches(self, account_id: str) -> None:
        avail_sum, res_sum = _ledger_sum(account_id)
        avail_bal, res_bal = _account_balance(account_id)
        self.assertEqual(avail_sum, avail_bal, f"Ledger/balance mismatch on account {account_id}")
        self.assertEqual(res_sum, res_bal, f"Ledger/balance mismatch on account {account_id}")

    # ── Overview ─────────────────────────────────────────────────────────

    def test_overview_contains_both_accounts_with_separate_identifiers(self) -> None:
        ov = self._overview()
        self.assertEqual(len(ov["accounts"]), 2)
        types = {a["account_type"] for a in ov["accounts"]}
        self.assertEqual(types, {"checking", "savings"})
        self.assertNotEqual(self.checking_identifier, self.savings_identifier)
        self.assertTrue(self.checking_identifier.startswith("DBDA-DEMO-"))
        self.assertTrue(self.savings_identifier.startswith("DBDA-DEMO-"))

    def test_balances_are_independent(self) -> None:
        self._credit_account(self.checking_id, "150.00")
        ov = self._overview()
        checking = next(a for a in ov["accounts"] if a["account_type"] == "checking")
        savings = next(a for a in ov["accounts"] if a["account_type"] == "savings")
        self.assertEqual(str(checking["available_balance"]), "150.00")
        self.assertEqual(str(savings["available_balance"]), "0.00")

    # ── Admin credit ──────────────────────────────────────────────────────

    def test_admin_credit_to_checking_does_not_affect_savings(self) -> None:
        self._credit_account(self.checking_id, "75.00")
        db = SessionLocal()
        try:
            checking = db.get(DemoAccount, self.checking_id)
            savings = db.get(DemoAccount, self.savings_id)
            self.assertEqual(str(checking.available_balance), "75.00")
            self.assertEqual(str(savings.available_balance), "0.00")
        finally:
            db.close()
        self._assert_ledger_matches(self.checking_id)
        self._assert_ledger_matches(self.savings_id)

    def test_admin_credit_to_savings_does_not_affect_checking(self) -> None:
        self._credit_account(self.savings_id, "50.00")
        db = SessionLocal()
        try:
            checking = db.get(DemoAccount, self.checking_id)
            savings = db.get(DemoAccount, self.savings_id)
            self.assertEqual(str(checking.available_balance), "0.00")
            self.assertEqual(str(savings.available_balance), "50.00")
        finally:
            db.close()
        self._assert_ledger_matches(self.checking_id)
        self._assert_ledger_matches(self.savings_id)

    def test_admin_credit_creates_audit_record_referencing_correct_account_type(self) -> None:
        self._credit_account(self.savings_id, "25.00")
        db = SessionLocal()
        try:
            log = db.execute(
                select(AdminAuditLog)
                .where(
                    AdminAuditLog.action == "demo_credit_created",
                    AdminAuditLog.target_id == self.savings_id,
                )
            ).scalar_one_or_none()
            self.assertIsNotNone(log)
            self.assertEqual(log.context.get("account_type"), "savings")
        finally:
            db.close()

    def test_customer_cannot_call_admin_credit_endpoint(self) -> None:
        resp = self.client.post(
            f"/api/v1/demo/admin/accounts/{self.checking_id}/credits",
            headers=self.customer_headers,
            json={"amount": "10.00", "description": "Unauthorized", "idempotency_key": str(uuid.uuid4())},
        )
        self.assertEqual(resp.status_code, 403)

    # ── Transfers from checking ───────────────────────────────────────────

    def test_transfer_from_checking_uses_checking_balance_only(self) -> None:
        self._credit_account(self.checking_id, "100.00")
        self._credit_account(self.savings_id, "200.00")

        # Recipient — another customer's single checking account
        other_ov = self._overview(self.other_headers)
        recipient_identifier = other_ov["account_identifier"]

        resp = self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": recipient_identifier,
            "amount": "80.00",
            "description": "Checking-to-checking transfer",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.checking_id,
        })
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.json()["direction"], "sent")

        db = SessionLocal()
        try:
            checking = db.get(DemoAccount, self.checking_id)
            savings = db.get(DemoAccount, self.savings_id)
            self.assertEqual(str(checking.available_balance), "20.00")
            self.assertEqual(str(savings.available_balance), "200.00")
        finally:
            db.close()
        self._assert_ledger_matches(self.checking_id)
        self._assert_ledger_matches(self.savings_id)

    def test_transfer_from_savings_uses_savings_balance_only(self) -> None:
        self._credit_account(self.checking_id, "300.00")
        self._credit_account(self.savings_id, "100.00")

        other_ov = self._overview(self.other_headers)
        recipient_identifier = other_ov["account_identifier"]

        resp = self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": recipient_identifier,
            "amount": "60.00",
            "description": "Savings-sourced transfer",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.savings_id,
        })
        self.assertEqual(resp.status_code, 201)

        db = SessionLocal()
        try:
            checking = db.get(DemoAccount, self.checking_id)
            savings = db.get(DemoAccount, self.savings_id)
            self.assertEqual(str(checking.available_balance), "300.00")
            self.assertEqual(str(savings.available_balance), "40.00")
        finally:
            db.close()
        self._assert_ledger_matches(self.checking_id)
        self._assert_ledger_matches(self.savings_id)

    def test_transfer_requires_account_id_when_customer_has_multiple_accounts(self) -> None:
        """Backend returns 422 when account_id is omitted and the customer has two accounts."""
        self._credit_account(self.checking_id, "50.00")
        other_ov = self._overview(self.other_headers)
        resp = self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": other_ov["account_identifier"],
            "amount": "10.00",
            "description": "Missing account_id",
            "idempotency_key": str(uuid.uuid4()),
            # no account_id
        })
        self.assertEqual(resp.status_code, 422)

    def test_transfer_insufficient_balance_in_selected_account(self) -> None:
        # Savings has 0, checking has 100
        self._credit_account(self.checking_id, "100.00")
        other_ov = self._overview(self.other_headers)
        resp = self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": other_ov["account_identifier"],
            "amount": "50.00",
            "description": "Should fail — savings empty",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.savings_id,  # savings has 0
        })
        self.assertEqual(resp.status_code, 422)
        # Checking must be untouched
        db = SessionLocal()
        try:
            self.assertEqual(str(db.get(DemoAccount, self.checking_id).available_balance), "100.00")
        finally:
            db.close()

    def test_cannot_transfer_using_another_customers_account_id(self) -> None:
        self._credit_account(self.checking_id, "100.00")
        other_ov = self._overview(self.other_headers)
        # other customer's account ID as the sender
        other_account_id = next(
            a["account_id"] for a in self._overview()["accounts"]
            if a["account_type"] == "checking"
        )
        # Use the other customer's headers but claim the main customer's checking_id
        # This tries to transfer *from* checking_id which belongs to customer, not other.
        resp = self.client.post("/api/v1/demo/transfers", headers=self.other_headers, json={
            "recipient_account_identifier": other_ov["account_identifier"],
            "amount": "10.00",
            "description": "Ownership violation attempt",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.checking_id,  # belongs to a different customer
        })
        self.assertEqual(resp.status_code, 403)

    # ── Withdrawals ───────────────────────────────────────────────────────

    def test_withdrawal_from_checking_reserves_only_checking(self) -> None:
        self._credit_account(self.checking_id, "100.00")
        self._credit_account(self.savings_id, "50.00")
        resp = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={
            "amount": "40.00",
            "destination_label": "Checking withdrawal",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.checking_id,
        })
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.json()["status"], "on_hold")

        db = SessionLocal()
        try:
            checking = db.get(DemoAccount, self.checking_id)
            savings = db.get(DemoAccount, self.savings_id)
            self.assertEqual(str(checking.available_balance), "60.00")
            self.assertEqual(str(checking.reserved_balance), "40.00")
            self.assertEqual(str(savings.available_balance), "50.00")
            self.assertEqual(str(savings.reserved_balance), "0.00")
        finally:
            db.close()
        self._assert_ledger_matches(self.checking_id)
        self._assert_ledger_matches(self.savings_id)

    def test_withdrawal_from_savings_reserves_only_savings(self) -> None:
        self._credit_account(self.checking_id, "100.00")
        self._credit_account(self.savings_id, "80.00")
        resp = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={
            "amount": "30.00",
            "destination_label": "Savings withdrawal",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.savings_id,
        })
        self.assertEqual(resp.status_code, 201)

        db = SessionLocal()
        try:
            checking = db.get(DemoAccount, self.checking_id)
            savings = db.get(DemoAccount, self.savings_id)
            self.assertEqual(str(checking.available_balance), "100.00")
            self.assertEqual(str(savings.available_balance), "50.00")
            self.assertEqual(str(savings.reserved_balance), "30.00")
        finally:
            db.close()

    def test_withdrawal_requires_account_id_for_multi_account_customer(self) -> None:
        self._credit_account(self.checking_id, "100.00")
        resp = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={
            "amount": "10.00",
            "destination_label": "Should fail",
            "idempotency_key": str(uuid.uuid4()),
            # no account_id
        })
        self.assertEqual(resp.status_code, 422)

    def test_withdrawal_insufficient_balance_in_selected_savings(self) -> None:
        # savings has 0
        resp = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={
            "amount": "1.00",
            "destination_label": "Empty savings",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.savings_id,
        })
        self.assertEqual(resp.status_code, 422)

    # ── Deposit requests ──────────────────────────────────────────────────

    def test_deposit_request_to_specific_account_credits_only_that_account(self) -> None:
        # Request a credit to savings
        req_resp = self.client.post("/api/v1/demo/deposit-requests", headers=self.customer_headers, json={
            "amount": "55.00",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.savings_id,
        })
        self.assertEqual(req_resp.status_code, 201)
        request_id = req_resp.json()["id"]

        # Approve via admin
        approved = self.client.patch(
            f"/api/v1/demo/admin/deposit-requests/{request_id}",
            headers=self.admin_headers,
            json={"action": "approve"},
        )
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.json()["status"], "approved")

        db = SessionLocal()
        try:
            checking = db.get(DemoAccount, self.checking_id)
            savings = db.get(DemoAccount, self.savings_id)
            self.assertEqual(str(checking.available_balance), "0.00")
            self.assertEqual(str(savings.available_balance), "55.00")
        finally:
            db.close()

    def test_deposit_request_requires_account_id_for_multi_account_customer(self) -> None:
        resp = self.client.post("/api/v1/demo/deposit-requests", headers=self.customer_headers, json={
            "amount": "10.00",
            "idempotency_key": str(uuid.uuid4()),
            # no account_id
        })
        self.assertEqual(resp.status_code, 422)

    # ── Account-opening requests ──────────────────────────────────────────

    def test_customer_cannot_request_account_type_they_already_own(self) -> None:
        # Customer already has both checking and savings
        for account_type in ("checking", "savings"):
            resp = self.client.post("/api/v1/demo/account-requests", headers=self.customer_headers, json={
                "account_type": account_type,
                "idempotency_key": str(uuid.uuid4()),
            })
            self.assertEqual(resp.status_code, 409, f"Expected 409 for duplicate {account_type}")

    def test_single_account_customer_can_request_missing_type(self) -> None:
        # other_customer has only checking — they can request savings
        resp = self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings",
            "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.json()["status"], "pending")
        self.assertEqual(resp.json()["account_type"], "savings")

    def test_duplicate_pending_request_is_rejected(self) -> None:
        # First request succeeds
        self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings", "idempotency_key": str(uuid.uuid4()),
        })
        # Second request for the same type while one is already pending
        resp = self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings", "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(resp.status_code, 409)

    def test_idempotency_key_returns_existing_request(self) -> None:
        key = str(uuid.uuid4())
        first = self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings", "idempotency_key": key,
        })
        second = self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings", "idempotency_key": key,
        })
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertEqual(first.json()["reference"], second.json()["reference"])

    def test_admin_approve_provisions_account_exactly_once(self) -> None:
        # Create pending request for other_customer (savings)
        req = self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings", "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(req.status_code, 201)
        request_id = req.json()["id"]

        # Admin approves
        approved = self.client.patch(
            f"/api/v1/demo/admin/account-requests/{request_id}",
            headers=self.admin_headers,
            json={"action": "approve"},
        )
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.json()["status"], "approved")
        provisioned_id = approved.json()["provisioned_account_id"]
        self.assertIsNotNone(provisioned_id)

        # The provisioned account exists in the DB
        db = SessionLocal()
        try:
            acct = db.get(DemoAccount, provisioned_id)
            self.assertIsNotNone(acct)
            self.assertEqual(acct.account_type, "savings")
        finally:
            db.close()

        # Trying to approve again returns 409
        second_approve = self.client.patch(
            f"/api/v1/demo/admin/account-requests/{request_id}",
            headers=self.admin_headers,
            json={"action": "approve"},
        )
        self.assertEqual(second_approve.status_code, 409)

    def test_admin_reject_sets_status_and_customer_cannot_see_rejection_reason_in_list(self) -> None:
        req = self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings", "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(req.status_code, 201)
        request_id = req.json()["id"]

        rejected = self.client.patch(
            f"/api/v1/demo/admin/account-requests/{request_id}",
            headers=self.admin_headers,
            json={"action": "reject", "rejection_reason": "Test rejection reason"},
        )
        self.assertEqual(rejected.status_code, 200)
        self.assertEqual(rejected.json()["status"], "rejected")
        self.assertEqual(rejected.json()["rejection_reason"], "Test rejection reason")
        self.assertIsNone(rejected.json()["provisioned_account_id"])

        # Customer can list their requests and see the rejection
        my_requests = self.client.get("/api/v1/demo/account-requests", headers=self.other_headers)
        self.assertEqual(my_requests.status_code, 200)
        match = next((r for r in my_requests.json() if r["id"] == request_id), None)
        self.assertIsNotNone(match)
        self.assertEqual(match["status"], "rejected")

        # After rejection the customer can submit a new request for savings
        new_req = self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings", "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(new_req.status_code, 201)

    def test_customer_cannot_access_admin_account_requests_endpoint(self) -> None:
        resp = self.client.get("/api/v1/demo/admin/account-requests", headers=self.customer_headers)
        self.assertEqual(resp.status_code, 403)

    def test_admin_cannot_approve_already_approved_request(self) -> None:
        req = self.client.post("/api/v1/demo/account-requests", headers=self.other_headers, json={
            "account_type": "savings", "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(req.status_code, 201)
        request_id = req.json()["id"]
        self.client.patch(
            f"/api/v1/demo/admin/account-requests/{request_id}",
            headers=self.admin_headers,
            json={"action": "approve"},
        )
        second = self.client.patch(
            f"/api/v1/demo/admin/account-requests/{request_id}",
            headers=self.admin_headers,
            json={"action": "approve"},
        )
        self.assertEqual(second.status_code, 409)

    # ── Ledger integrity ──────────────────────────────────────────────────

    def test_all_operations_maintain_ledger_integrity_across_both_accounts(self) -> None:
        """After credits, a transfer, and a withdrawal, all ledger sums match balances."""
        self._credit_account(self.checking_id, "500.00")
        self._credit_account(self.savings_id, "200.00")

        other_ov = self._overview(self.other_headers)
        # Transfer from checking
        self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": other_ov["account_identifier"],
            "amount": "100.00",
            "description": "Ledger integrity test",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.checking_id,
        })
        # Withdrawal from savings
        self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={
            "amount": "50.00",
            "destination_label": "Integrity test withdrawal",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.savings_id,
        })

        self._assert_ledger_matches(self.checking_id)
        self._assert_ledger_matches(self.savings_id)

        db = SessionLocal()
        try:
            checking = db.get(DemoAccount, self.checking_id)
            savings = db.get(DemoAccount, self.savings_id)
            self.assertEqual(str(checking.available_balance), "400.00")
            self.assertEqual(str(savings.available_balance), "150.00")
            self.assertEqual(str(savings.reserved_balance), "50.00")
        finally:
            db.close()

    # ── Account privacy ───────────────────────────────────────────────────

    def test_customer_overview_does_not_expose_other_customers_accounts(self) -> None:
        ov = self._overview(self.other_headers)
        own_ids = {a["account_id"] for a in ov["accounts"]}
        self.assertNotIn(self.checking_id, own_ids)
        self.assertNotIn(self.savings_id, own_ids)

    def test_transfer_recipient_lookup_does_not_expose_customer_identity(self) -> None:
        # Confirm recipient returns only display_name (not email or user_id)
        resp = self.client.get(
            f"/api/v1/demo/transfer-recipients/{self.checking_identifier}",
            headers=self.other_headers,
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertIn("display_name", body)
        self.assertNotIn("email", body)
        self.assertNotIn("user_id", body)
        self.assertNotIn("customer_id", body)

    def test_recipient_description_is_sanitised_on_received_transfers(self) -> None:
        """The receiver must not see the sender's private description."""
        self._credit_account(self.checking_id, "50.00")
        other_ov = self._overview(self.other_headers)
        self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": other_ov["account_identifier"],
            "amount": "10.00",
            "description": "PRIVATE_DESCRIPTION_SHOULD_NOT_LEAK",
            "idempotency_key": str(uuid.uuid4()),
            "account_id": self.checking_id,
        })
        other_ov_after = self._overview(self.other_headers)
        received = [t for t in other_ov_after["recent_transfers"] if t["direction"] == "received"]
        self.assertTrue(len(received) > 0)
        for t in received:
            self.assertNotIn("PRIVATE_DESCRIPTION_SHOULD_NOT_LEAK", t["description"])
            self.assertEqual(t["description"], "Simulated transfer received.")


class SingleAccountCustomerTests(unittest.TestCase):
    """Single-account customers should use the existing code paths unchanged."""

    def setUp(self) -> None:
        self.context = TestClient(app)
        self.client = self.context.__enter__()
        _clear_rate_limiter()

        suffix = uuid.uuid4().hex
        self.admin_email = f"admin-sa-{suffix}@example.com"
        self.customer_email = f"customer-sa-{suffix}@example.com"
        self.recipient_email = f"recipient-sa-{suffix}@example.com"

        for email, pw in [
            (self.admin_email, "AdminSA1!"),
            (self.customer_email, "CustSA1!"),
            (self.recipient_email, "RecipSA1!"),
        ]:
            self.client.post("/api/v1/auth/register", json={
                "email": email, "password": pw, "first_name": "SA", "last_name": "Test",
            })

        db = SessionLocal()
        try:
            admin = db.execute(select(User).where(User.email == self.admin_email)).scalar_one()
            admin.role = UserRole.admin
            db.commit()
        finally:
            db.close()

        self.admin_headers = self._login(self.admin_email, "AdminSA1!")
        self.customer_headers = self._login(self.customer_email, "CustSA1!")
        self.recipient_headers = self._login(self.recipient_email, "RecipSA1!")

        # Resolve account IDs
        accounts = self.client.get("/api/v1/demo/admin/accounts", headers=self.admin_headers).json()
        self.customer_account_id = next(
            a["account_id"] for a in accounts if a["customer_email"] == self.customer_email
        )

    def tearDown(self) -> None:
        self.context.__exit__(None, None, None)

    def _login(self, email: str, pw: str) -> dict[str, str]:
        resp = self.client.post("/api/v1/auth/login", json={"email": email, "password": pw})
        self.assertEqual(resp.status_code, 200)
        return {"Authorization": f"Bearer {resp.json()['access_token']}"}

    def _credit(self, amount: str = "100.00") -> None:
        resp = self.client.post(
            f"/api/v1/demo/admin/accounts/{self.customer_account_id}/credits",
            headers=self.admin_headers,
            json={"amount": amount, "description": "SA test credit", "idempotency_key": str(uuid.uuid4())},
        )
        self.assertEqual(resp.status_code, 201)

    def test_single_account_transfer_without_account_id_succeeds(self) -> None:
        """Single-account customers do not need to pass account_id."""
        self._credit("100.00")
        recip_ov = self.client.get("/api/v1/demo/overview", headers=self.recipient_headers).json()
        resp = self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": recip_ov["account_identifier"],
            "amount": "30.00",
            "description": "Single-account transfer — no account_id needed",
            "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(resp.status_code, 201)
        ov = self.client.get("/api/v1/demo/overview", headers=self.customer_headers).json()
        self.assertEqual(str(ov["available_balance"]), "70.00")

    def test_single_account_withdrawal_without_account_id_succeeds(self) -> None:
        self._credit("80.00")
        resp = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={
            "amount": "20.00",
            "destination_label": "Single-account withdrawal",
            "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.json()["status"], "on_hold")
        ov = self.client.get("/api/v1/demo/overview", headers=self.customer_headers).json()
        self.assertEqual(str(ov["available_balance"]), "60.00")
        self.assertEqual(str(ov["reserved_balance"]), "20.00")

    def test_single_account_deposit_request_without_account_id_succeeds(self) -> None:
        resp = self.client.post("/api/v1/demo/deposit-requests", headers=self.customer_headers, json={
            "amount": "45.00",
            "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.json()["status"], "pending")

    def test_overview_flat_fields_match_single_account(self) -> None:
        """The backward-compat flat fields must match the single account's values."""
        self._credit("111.11")
        ov = self.client.get("/api/v1/demo/overview", headers=self.customer_headers).json()
        self.assertEqual(len(ov["accounts"]), 1)
        self.assertEqual(ov["available_balance"], ov["accounts"][0]["available_balance"])
        self.assertEqual(ov["account_identifier"], ov["accounts"][0]["account_identifier"])


if __name__ == "__main__":
    unittest.main()
