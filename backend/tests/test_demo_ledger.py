"""End-to-end safety checks for the database-backed demonstration ledger."""
import uuid
import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.database.base import SessionLocal
from app.main import app
from app.middleware.banking_safety import AuthRateLimitMiddleware
from app.models.demo_banking import AdminAuditLog, DemoAccount, DemoCredit, DemoDepositRequest, DemoLedgerEntry, DemoTransfer, DemoWithdrawalRequest, LedgerEntryType
from app.models.user import User, UserRole
from app.schemas.demo_banking import DemoTransferCreate, DemoWithdrawalCreate
from app.services.demo_banking_service import DemoBankingService


class DemoLedgerTests(unittest.TestCase):
    def setUp(self):
        self.client_context = TestClient(app)
        self.client = self.client_context.__enter__()
        # The production limiter deliberately keeps a 60-second in-memory
        # window. Clear only that test-process state so independent test cases
        # do not share synthetic registration traffic.
        layer = app.middleware_stack
        while layer is not None:
            if isinstance(layer, AuthRateLimitMiddleware):
                layer.requests.clear()
                break
            layer = getattr(layer, "app", None)
        self.admin_email = f"admin-{uuid.uuid4().hex}@example.com"
        self.customer_email = f"customer-{uuid.uuid4().hex}@example.com"
        self.admin_headers = self._register_login(self.admin_email)
        self.customer_headers = self._register_login(self.customer_email)
        db = SessionLocal()
        try:
            admin = db.execute(select(User).where(User.email == self.admin_email)).scalar_one()
            admin.role = UserRole.admin
            db.commit()
        finally:
            db.close()

    def tearDown(self):
        self.client_context.__exit__(None, None, None)

    def _register_login(self, email: str) -> dict[str, str]:
        register = self.client.post("/api/v1/auth/register", json={
            "email": email, "password": "DemoPassword1!", "first_name": "Demo", "last_name": "Person",
        })
        self.assertEqual(register.status_code, 201)
        login = self.client.post("/api/v1/auth/login", json={"email": email, "password": "DemoPassword1!"})
        self.assertEqual(login.status_code, 200)
        return {"Authorization": f"Bearer {login.json()['access_token']}"}

    def _account_id(self) -> str:
        accounts = self.client.get("/api/v1/demo/admin/accounts", headers=self.admin_headers)
        self.assertEqual(accounts.status_code, 200)
        return next(item["account_id"] for item in accounts.json() if item["customer_email"] == self.customer_email)

    def _credit(self, amount: str = "100.00") -> str:
        key = str(uuid.uuid4())
        response = self.client.post(
            f"/api/v1/demo/admin/accounts/{self._account_id()}/credits",
            headers=self.admin_headers,
            json={"amount": amount, "description": "Simulated administrator credit", "idempotency_key": key},
        )
        self.assertEqual(response.status_code, 201)
        return key

    def _overview(self, headers: dict[str, str] | None = None) -> dict:
        response = self.client.get("/api/v1/demo/overview", headers=headers or self.customer_headers)
        self.assertEqual(response.status_code, 200)
        return response.json()

    def _ledger_totals_match_account(self, account_id: str) -> None:
        db = SessionLocal()
        try:
            account = db.get(DemoAccount, account_id)
            available_total, reserved_total = db.execute(
                select(
                    func.coalesce(func.sum(DemoLedgerEntry.available_delta), 0),
                    func.coalesce(func.sum(DemoLedgerEntry.reserved_delta), 0),
                ).where(DemoLedgerEntry.account_id == account_id)
            ).one()
            self.assertEqual(str(account.available_balance), str(available_total))
            self.assertEqual(str(account.reserved_balance), str(reserved_total))
        finally:
            db.close()

    def test_admin_credit_is_authorized_idempotent_and_audited(self):
        account_id = self._account_id()
        key = str(uuid.uuid4())
        payload = {"amount": "125.50", "description": "Simulated credit", "idempotency_key": key}
        first = self.client.post(f"/api/v1/demo/admin/accounts/{account_id}/credits", headers=self.admin_headers, json=payload)
        second = self.client.post(f"/api/v1/demo/admin/accounts/{account_id}/credits", headers=self.admin_headers, json=payload)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        overview = self.client.get("/api/v1/demo/overview", headers=self.customer_headers).json()
        self.assertEqual(str(overview["available_balance"]), "125.50")
        self.assertEqual(len(overview["recent_ledger_entries"]), 1)
        admin_ledger = self.client.get("/api/v1/demo/admin/ledger", headers=self.admin_headers)
        admin_audit = self.client.get("/api/v1/demo/admin/audit-logs", headers=self.admin_headers)
        self.assertEqual(admin_ledger.status_code, 200)
        self.assertEqual(admin_audit.status_code, 200)
        self.assertEqual(admin_ledger.json()[0]["account_identifier"], overview["account_identifier"])
        self.assertEqual(admin_audit.json()[0]["action"], "demo_credit_created")
        self._ledger_totals_match_account(account_id)
        db = SessionLocal()
        try:
            self.assertEqual(db.execute(select(func.count(DemoCredit.id)).where(DemoCredit.account_id == account_id)).scalar_one(), 1)
            self.assertEqual(db.execute(select(func.count(AdminAuditLog.id)).where(AdminAuditLog.administrator_id == db.execute(select(User.id).where(User.email == self.admin_email)).scalar_one())).scalar_one(), 1)
        finally:
            db.close()
        denied = self.client.post(f"/api/v1/demo/admin/accounts/{account_id}/credits", headers=self.customer_headers, json={**payload, "idempotency_key": str(uuid.uuid4())})
        self.assertEqual(denied.status_code, 403)

    def test_invalid_credit_amounts_are_rejected(self):
        account_id = self._account_id()
        for amount in ["0", "-1", "NaN", "Infinity", "not-money"]:
            response = self.client.post(f"/api/v1/demo/admin/accounts/{account_id}/credits", headers=self.admin_headers, json={"amount": amount, "description": "Bad input", "idempotency_key": str(uuid.uuid4())})
            self.assertEqual(response.status_code, 422)

    def test_deposit_request_is_idempotent_requires_admin_approval_and_is_audited(self):
        account_id = self._account_id()
        key = str(uuid.uuid4())
        payload = {"amount": "125.50", "description": "Controlled non-monetary credit", "idempotency_key": key}
        first = self.client.post("/api/v1/demo/deposit-requests", headers=self.customer_headers, json=payload)
        duplicate = self.client.post("/api/v1/demo/deposit-requests", headers=self.customer_headers, json=payload)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(duplicate.status_code, 201)
        self.assertEqual(first.json()["reference"], duplicate.json()["reference"])
        self.assertEqual(first.json()["status"], "pending")
        self.assertEqual(str(self._overview()["available_balance"]), "0.00")
        self.assertEqual(self.client.get("/api/v1/demo/admin/deposit-requests", headers=self.customer_headers).status_code, 403)
        request_id = first.json()["id"]
        approved = self.client.patch(
            f"/api/v1/demo/admin/deposit-requests/{request_id}", headers=self.admin_headers, json={"action": "approve"},
        )
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.json()["status"], "approved")
        self.assertIsNotNone(approved.json()["credit_reference"])
        repeated = self.client.patch(
            f"/api/v1/demo/admin/deposit-requests/{request_id}", headers=self.admin_headers, json={"action": "approve"},
        )
        self.assertEqual(repeated.status_code, 409)
        overview = self._overview()
        self.assertEqual(str(overview["available_balance"]), "125.50")
        self.assertEqual(len(overview["recent_ledger_entries"]), 1)
        history = self.client.get("/api/v1/demo/deposit-requests", headers=self.customer_headers)
        self.assertEqual(history.status_code, 200)
        self.assertEqual(history.json()[0]["status"], "approved")
        self._ledger_totals_match_account(account_id)
        db = SessionLocal()
        try:
            self.assertEqual(db.execute(select(func.count(DemoDepositRequest.id)).where(DemoDepositRequest.idempotency_key == key)).scalar_one(), 1)
            self.assertEqual(db.execute(select(func.count(DemoCredit.id)).where(DemoCredit.account_id == account_id)).scalar_one(), 1)
            self.assertEqual(db.execute(select(func.count(AdminAuditLog.id)).where(
                AdminAuditLog.action == "deposit_request_approved", AdminAuditLog.target_id == request_id,
            )).scalar_one(), 1)
        finally:
            db.close()

    def test_deposit_request_rejects_invalid_amounts_and_customer_cannot_review(self):
        for amount in ["0", "-1", "NaN", "Infinity", "not-money"]:
            response = self.client.post("/api/v1/demo/deposit-requests", headers=self.customer_headers, json={
                "amount": amount, "idempotency_key": str(uuid.uuid4()),
            })
            self.assertEqual(response.status_code, 422)
        pending = self.client.post("/api/v1/demo/deposit-requests", headers=self.customer_headers, json={
            "amount": "10.00", "idempotency_key": str(uuid.uuid4()),
        })
        self.assertEqual(pending.status_code, 201)
        denied = self.client.patch(
            f"/api/v1/demo/admin/deposit-requests/{pending.json()['id']}", headers=self.customer_headers, json={"action": "approve"},
        )
        self.assertEqual(denied.status_code, 403)
        rejected = self.client.patch(
            f"/api/v1/demo/admin/deposit-requests/{pending.json()['id']}", headers=self.admin_headers,
            json={"action": "reject", "rejection_reason": "Controlled validation review"},
        )
        self.assertEqual(rejected.status_code, 200)
        self.assertEqual(rejected.json()["status"], "rejected")
        self.assertEqual(str(self._overview()["available_balance"]), "0.00")

    def test_only_admin_can_manage_customer_status_and_action_is_audited(self):
        db = SessionLocal()
        try:
            customer_id = db.execute(select(User.id).where(User.email == self.customer_email)).scalar_one()
            admin_id = db.execute(select(User.id).where(User.email == self.admin_email)).scalar_one()
        finally:
            db.close()
        denied = self.client.patch(
            f"/api/v1/admin/users/{customer_id}/status", headers=self.customer_headers, json={"is_active": False},
        )
        self.assertEqual(denied.status_code, 403)
        deactivate = self.client.patch(
            f"/api/v1/admin/users/{customer_id}/status", headers=self.admin_headers, json={"is_active": False},
        )
        self.assertEqual(deactivate.status_code, 200)
        self.assertFalse(deactivate.json()["is_active"])
        self.assertEqual(self.client.get("/api/v1/demo/overview", headers=self.customer_headers).status_code, 403)
        reactivate = self.client.patch(
            f"/api/v1/admin/users/{customer_id}/status", headers=self.admin_headers, json={"is_active": True},
        )
        self.assertEqual(reactivate.status_code, 200)
        self.assertTrue(reactivate.json()["is_active"])
        self.assertEqual(self.client.get("/api/v1/demo/overview", headers=self.customer_headers).status_code, 200)
        self.assertEqual(self.client.patch(
            f"/api/v1/admin/users/{admin_id}/status", headers=self.admin_headers, json={"is_active": False},
        ).status_code, 409)
        db = SessionLocal()
        try:
            self.assertEqual(db.execute(select(func.count(AdminAuditLog.id)).where(
                AdminAuditLog.administrator_id == admin_id,
                AdminAuditLog.action == "user_account_status_changed",
                AdminAuditLog.target_id == customer_id,
            )).scalar_one(), 2)
        finally:
            db.close()

    def test_withdrawal_holds_at_47_and_rejection_releases_once(self):
        self._credit("100.00")
        key = str(uuid.uuid4())
        request = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={"amount": "40.00", "destination_label": "Simulated destination", "idempotency_key": key})
        duplicate = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={"amount": "40.00", "destination_label": "Simulated destination", "idempotency_key": key})
        self.assertEqual(request.status_code, 201)
        self.assertEqual(duplicate.status_code, 201)
        withdrawal = request.json()
        self.assertEqual(withdrawal["status"], "on_hold")
        self.assertEqual(withdrawal["progress_percent"], 47)
        self.assertIn("47% review stage", withdrawal["customer_support_response"])
        overview = self.client.get("/api/v1/demo/overview", headers=self.customer_headers).json()
        self.assertEqual(str(overview["available_balance"]), "60.00")
        self.assertEqual(str(overview["reserved_balance"]), "40.00")
        note = self.client.patch(f"/api/v1/demo/admin/withdrawal-requests/{withdrawal['id']}", headers=self.admin_headers, json={"action": "add_note", "internal_note": "Administrator-only simulation note"})
        response = self.client.patch(f"/api/v1/demo/admin/withdrawal-requests/{withdrawal['id']}", headers=self.admin_headers, json={"action": "respond", "customer_message": "Support has reviewed your demonstration request."})
        self.assertEqual(note.status_code, 200)
        self.assertEqual(response.status_code, 200)
        customer_history_before_resolution = self.client.get("/api/v1/demo/withdrawal-requests", headers=self.customer_headers)
        self.assertEqual(customer_history_before_resolution.status_code, 200)
        self.assertNotIn("internal_notes", customer_history_before_resolution.json()[0])
        self.assertEqual(customer_history_before_resolution.json()[0]["customer_support_response"], "Support has reviewed your demonstration request.")
        too_large = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={"amount": "61.00", "destination_label": "Simulated destination", "idempotency_key": str(uuid.uuid4())})
        self.assertEqual(too_large.status_code, 422)
        resolution = self.client.patch(f"/api/v1/demo/admin/withdrawal-requests/{withdrawal['id']}", headers=self.admin_headers, json={"action": "reject", "internal_note": "Simulation review rejected", "customer_message": "Your demo request was rejected."})
        self.assertEqual(resolution.status_code, 200)
        self.assertEqual(resolution.json()["status"], "rejected")
        overview_after = self.client.get("/api/v1/demo/overview", headers=self.customer_headers).json()
        self.assertEqual(str(overview_after["available_balance"]), "100.00")
        self.assertEqual(str(overview_after["reserved_balance"]), "0.00")
        customer_history = self.client.get("/api/v1/demo/withdrawal-requests", headers=self.customer_headers)
        self.assertEqual(customer_history.status_code, 200)
        self.assertNotIn("internal_notes", customer_history.json()[0])
        self.assertEqual(customer_history.json()[0]["customer_support_response"], "Your demo request was rejected.")
        db = SessionLocal()
        try:
            customer_id = db.execute(select(User.id).where(User.email == self.customer_email)).scalar_one()
            self.assertEqual(db.execute(select(func.count(DemoWithdrawalRequest.id)).where(DemoWithdrawalRequest.requester_id == customer_id)).scalar_one(), 1)
            self.assertEqual(db.execute(select(func.count(DemoLedgerEntry.id)).where(DemoLedgerEntry.account_id == self._account_id())).scalar_one(), 3)
            admin_id = db.execute(select(User.id).where(User.email == self.admin_email)).scalar_one()
            self.assertEqual(db.execute(select(func.count(AdminAuditLog.id)).where(
                AdminAuditLog.administrator_id == admin_id,
                AdminAuditLog.action.in_({"demo_credit_created", "demo_withdrawal_add_note", "demo_withdrawal_respond", "demo_withdrawal_reject"}),
            )).scalar_one(), 4)
        finally:
            db.close()
        self._ledger_totals_match_account(self._account_id())

    def test_resolve_consumes_reserved_balance_once_and_reconciles_ledger(self):
        account_id = self._account_id()
        self._credit("100.00")
        request = self.client.post(
            "/api/v1/demo/withdrawal-requests",
            headers=self.customer_headers,
            json={"amount": "40.00", "destination_label": "Simulated destination", "idempotency_key": str(uuid.uuid4())},
        )
        self.assertEqual(request.status_code, 201)
        withdrawal_id = request.json()["id"]
        resolved = self.client.patch(
            f"/api/v1/demo/admin/withdrawal-requests/{withdrawal_id}",
            headers=self.admin_headers,
            json={"action": "resolve_simulated", "customer_message": "Resolved only in the demonstration."},
        )
        self.assertEqual(resolved.status_code, 200)
        self.assertEqual(resolved.json()["status"], "resolved_simulated")
        overview = self._overview()
        self.assertEqual(str(overview["available_balance"]), "60.00")
        self.assertEqual(str(overview["reserved_balance"]), "0.00")
        second_resolution = self.client.patch(
            f"/api/v1/demo/admin/withdrawal-requests/{withdrawal_id}",
            headers=self.admin_headers,
            json={"action": "cancel"},
        )
        self.assertEqual(second_resolution.status_code, 409)
        self._ledger_totals_match_account(account_id)
        db = SessionLocal()
        try:
            self.assertEqual(db.execute(select(func.count(DemoLedgerEntry.id)).where(
                DemoLedgerEntry.withdrawal_request_id == withdrawal_id,
                DemoLedgerEntry.entry_type == LedgerEntryType.withdrawal_simulated_completion,
            )).scalar_one(), 1)
            self.assertEqual(db.execute(select(func.count(AdminAuditLog.id)).where(
                AdminAuditLog.action == "demo_withdrawal_resolve_simulated",
                AdminAuditLog.target_id == withdrawal_id,
            )).scalar_one(), 1)
        finally:
            db.close()

    def test_cancel_releases_reserved_balance_exactly_once(self):
        account_id = self._account_id()
        self._credit("75.00")
        request = self.client.post(
            "/api/v1/demo/withdrawal-requests",
            headers=self.customer_headers,
            json={"amount": "25.00", "destination_label": "Simulated destination", "idempotency_key": str(uuid.uuid4())},
        )
        self.assertEqual(request.status_code, 201)
        withdrawal_id = request.json()["id"]
        cancelled = self.client.patch(
            f"/api/v1/demo/admin/withdrawal-requests/{withdrawal_id}",
            headers=self.admin_headers,
            json={"action": "cancel"},
        )
        self.assertEqual(cancelled.status_code, 200)
        repeated = self.client.patch(
            f"/api/v1/demo/admin/withdrawal-requests/{withdrawal_id}",
            headers=self.admin_headers,
            json={"action": "cancel"},
        )
        self.assertEqual(repeated.status_code, 409)
        overview = self._overview()
        self.assertEqual(str(overview["available_balance"]), "75.00")
        self.assertEqual(str(overview["reserved_balance"]), "0.00")
        self._ledger_totals_match_account(account_id)
        db = SessionLocal()
        try:
            self.assertEqual(db.execute(select(func.count(DemoLedgerEntry.id)).where(
                DemoLedgerEntry.withdrawal_request_id == withdrawal_id,
                DemoLedgerEntry.entry_type == LedgerEntryType.withdrawal_release,
            )).scalar_one(), 1)
        finally:
            db.close()

    def test_customer_cannot_manage_or_view_other_customer_withdrawals(self):
        self._credit("20.00")
        request = self.client.post("/api/v1/demo/withdrawal-requests", headers=self.customer_headers, json={"amount": "10.00", "destination_label": "Simulated destination", "idempotency_key": str(uuid.uuid4())})
        self.assertEqual(request.status_code, 201)
        withdrawal_id = request.json()["id"]
        response = self.client.patch(
            f"/api/v1/demo/admin/withdrawal-requests/{withdrawal_id}",
            headers=self.admin_headers,
            json={"action": "respond", "customer_message": "Visible only to the requesting demonstration customer."},
        )
        self.assertEqual(response.status_code, 200)
        other_headers = self._register_login(f"other-{uuid.uuid4().hex}@example.com")
        self.assertEqual(self.client.get("/api/v1/demo/withdrawal-requests", headers=other_headers).json(), [])
        other_overview = self._overview(other_headers)
        self.assertEqual(str(other_overview["available_balance"]), "0.00")
        self.assertEqual(str(other_overview["reserved_balance"]), "0.00")
        own_withdrawal = self.client.get("/api/v1/demo/withdrawal-requests", headers=self.customer_headers).json()[0]
        self.assertEqual(own_withdrawal["id"], withdrawal_id)
        self.assertEqual(own_withdrawal["customer_support_response"], "Visible only to the requesting demonstration customer.")
        forbidden = self.client.patch(f"/api/v1/demo/admin/withdrawal-requests/{withdrawal_id}", headers=other_headers, json={"action": "cancel", "internal_note": "not allowed"})
        self.assertEqual(forbidden.status_code, 403)
        self.assertEqual(self.client.get("/api/v1/demo/admin/accounts", headers=other_headers).status_code, 403)
        self.assertEqual(self.client.get("/api/v1/demo/admin/withdrawal-requests", headers=other_headers).status_code, 403)

    def test_concurrent_withdrawals_cannot_overspend_available_balance(self):
        account_id = self._account_id()
        self._credit("100.00")
        db = SessionLocal()
        try:
            customer_id = db.execute(select(User.id).where(User.email == self.customer_email)).scalar_one()
        finally:
            db.close()
        barrier = Barrier(2)

        def reserve(amount: str) -> int:
            session = SessionLocal()
            try:
                customer = session.get(User, customer_id)
                barrier.wait(timeout=10)
                try:
                    DemoBankingService(session).request_withdrawal(
                        customer,
                        DemoWithdrawalCreate(amount=amount, destination_label="Concurrent demonstration request", idempotency_key=uuid.uuid4()),
                    )
                    return 201
                except HTTPException as error:
                    return error.status_code
            finally:
                session.close()

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(reserve, ["60.00", "60.00"]))
        self.assertEqual(sorted(results), [201, 422])
        overview = self._overview()
        self.assertEqual(str(overview["available_balance"]), "40.00")
        self.assertEqual(str(overview["reserved_balance"]), "60.00")
        self._ledger_totals_match_account(account_id)

    def test_concurrent_duplicate_withdrawal_idempotency_key_creates_one_reservation(self):
        account_id = self._account_id()
        self._credit("100.00")
        db = SessionLocal()
        try:
            customer_id = db.execute(select(User.id).where(User.email == self.customer_email)).scalar_one()
        finally:
            db.close()
        barrier = Barrier(2)
        idempotency_key = uuid.uuid4()

        def reserve_once() -> int:
            session = SessionLocal()
            try:
                customer = session.get(User, customer_id)
                barrier.wait(timeout=10)
                try:
                    DemoBankingService(session).request_withdrawal(
                        customer,
                        DemoWithdrawalCreate(amount="60.00", destination_label="Duplicate demonstration request", idempotency_key=idempotency_key),
                    )
                    return 201
                except HTTPException as error:
                    return error.status_code
            finally:
                session.close()

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda _: reserve_once(), range(2)))
        self.assertEqual(results, [201, 201])
        overview = self._overview()
        self.assertEqual(str(overview["available_balance"]), "40.00")
        self.assertEqual(str(overview["reserved_balance"]), "60.00")
        db = SessionLocal()
        try:
            self.assertEqual(db.execute(select(func.count(DemoWithdrawalRequest.id)).where(
                DemoWithdrawalRequest.idempotency_key == str(idempotency_key)
            )).scalar_one(), 1)
            self.assertEqual(db.execute(select(func.count(DemoLedgerEntry.id)).where(
                DemoLedgerEntry.account_id == account_id,
                DemoLedgerEntry.entry_type == LedgerEntryType.withdrawal_reservation,
            )).scalar_one(), 1)
        finally:
            db.close()
        self._ledger_totals_match_account(account_id)

    def test_customer_transfer_is_atomic_idempotent_and_private(self):
        sender_account_id = self._account_id()
        self._credit("100.00")
        recipient_email = f"recipient-{uuid.uuid4().hex}@example.com"
        recipient_headers = self._register_login(recipient_email)
        recipient_overview = self._overview(recipient_headers)
        recipient_identifier = recipient_overview["account_identifier"]

        confirmation = self.client.get(
            f"/api/v1/demo/transfer-recipients/{recipient_identifier}", headers=self.customer_headers,
        )
        self.assertEqual(confirmation.status_code, 200)
        self.assertEqual(confirmation.json()["account_identifier"], recipient_identifier)
        self.assertNotIn("email", confirmation.json())
        self.assertNotIn("customer_id", confirmation.json())

        key = str(uuid.uuid4())
        payload = {
            "recipient_account_identifier": recipient_identifier,
            "amount": "40.00",
            "description": "Shared simulated expense",
            "idempotency_key": key,
        }
        first = self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json=payload)
        duplicate = self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json=payload)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(duplicate.status_code, 201)
        self.assertEqual(first.json()["reference"], duplicate.json()["reference"])
        self.assertEqual(first.json()["direction"], "sent")

        sender_overview = self._overview()
        recipient_after = self._overview(recipient_headers)
        self.assertEqual(str(sender_overview["available_balance"]), "60.00")
        self.assertEqual(str(recipient_after["available_balance"]), "40.00")
        self.assertEqual(sender_overview["recent_transfers"][0]["counterparty_account_identifier"], recipient_identifier)
        self.assertIsNone(recipient_after["recent_transfers"][0]["counterparty_account_identifier"])
        self.assertEqual(recipient_after["recent_transfers"][0]["description"], "Simulated transfer received.")

        other_headers = self._register_login(f"other-transfer-{uuid.uuid4().hex}@example.com")
        reused_by_other = self.client.post("/api/v1/demo/transfers", headers=other_headers, json=payload)
        self.assertEqual(reused_by_other.status_code, 409)
        self.assertEqual(self.client.get("/api/v1/demo/admin/ledger", headers=self.customer_headers).status_code, 403)
        self.assertEqual(self.client.get("/api/v1/demo/admin/audit-logs", headers=self.customer_headers).status_code, 403)

        db = SessionLocal()
        try:
            recipient_account_id = db.execute(select(DemoAccount.id).join(User).where(User.email == recipient_email)).scalar_one()
            transfer_id = db.execute(select(DemoTransfer.id).where(DemoTransfer.idempotency_key == key)).scalar_one()
            self.assertEqual(db.execute(select(func.count(DemoTransfer.id)).where(DemoTransfer.idempotency_key == key)).scalar_one(), 1)
            self.assertEqual(db.execute(select(func.count(DemoLedgerEntry.id)).where(DemoLedgerEntry.transfer_id == transfer_id)).scalar_one(), 2)
        finally:
            db.close()
        self._ledger_totals_match_account(sender_account_id)
        self._ledger_totals_match_account(recipient_account_id)

    def test_transfer_rejects_self_insufficient_and_concurrent_overspend(self):
        sender_account_id = self._account_id()
        self._credit("100.00")
        recipient_headers = self._register_login(f"recipient-race-{uuid.uuid4().hex}@example.com")
        recipient_identifier = self._overview(recipient_headers)["account_identifier"]
        sender_identifier = self._overview()["account_identifier"]
        self.assertEqual(self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": sender_identifier, "amount": "1.00", "description": "Self transfer", "idempotency_key": str(uuid.uuid4()),
        }).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/demo/transfers", headers=self.customer_headers, json={
            "recipient_account_identifier": recipient_identifier, "amount": "101.00", "description": "Too large", "idempotency_key": str(uuid.uuid4()),
        }).status_code, 422)

        db = SessionLocal()
        try:
            customer_id = db.execute(select(User.id).where(User.email == self.customer_email)).scalar_one()
        finally:
            db.close()
        barrier = Barrier(2)

        def transfer_once() -> int:
            session = SessionLocal()
            try:
                sender = session.get(User, customer_id)
                barrier.wait(timeout=10)
                try:
                    DemoBankingService(session).create_transfer(sender, DemoTransferCreate(
                        recipient_account_identifier=recipient_identifier,
                        amount="60.00",
                        description="Concurrent simulated transfer",
                        idempotency_key=uuid.uuid4(),
                    ))
                    return 201
                except HTTPException as error:
                    return error.status_code
            finally:
                session.close()

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda _: transfer_once(), range(2)))
        self.assertEqual(sorted(results), [201, 422])
        self.assertEqual(str(self._overview()["available_balance"]), "40.00")
        self._ledger_totals_match_account(sender_account_id)
