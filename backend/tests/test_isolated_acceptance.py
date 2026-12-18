"""End-to-end acceptance coverage for an isolated migrated database only.

The test uses the public application routes and normal bearer-token auth.  The
single direct role assignment creates the temporary administrator fixture; all
customer and administrator actions still pass through the real dependencies,
authorization checks, services, audit logging, and database transaction paths.
"""
from __future__ import annotations

import uuid
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.database.base import SessionLocal
from app.main import app
from app.middleware.banking_safety import AuthRateLimitMiddleware
from app.models.customer_engagement import SupportTicket
from app.models.demo_banking import AdminAuditLog
from app.models.onboarding import OnboardingAuditEvent, OnboardingSampleDocument
from app.models.user import User, UserRole


class IsolatedAcceptanceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.context = TestClient(app)
        self.client = self.context.__enter__()
        layer = app.middleware_stack
        while layer is not None:
            if isinstance(layer, AuthRateLimitMiddleware):
                layer.requests.clear()
                break
            layer = getattr(layer, "app", None)
        suffix = uuid.uuid4().hex
        self.customer_a = f"acceptance-a-{suffix}@example.com"
        self.customer_b = f"acceptance-b-{suffix}@example.com"
        self.admin = f"acceptance-admin-{suffix}@example.com"
        self.customer_a_headers = self._register_and_login(self.customer_a, onboarding=True)
        self.customer_b_headers = self._register_and_login(self.customer_b)
        self._register_and_login(self.admin)
        db = SessionLocal()
        try:
            administrator = db.execute(select(User).where(User.email == self.admin)).scalar_one()
            administrator.role = UserRole.admin
            db.commit()
        finally:
            db.close()
        self.admin_headers = self._login(self.admin)

    def tearDown(self) -> None:
        self.context.__exit__(None, None, None)

    def _payload(self, email: str, onboarding: bool = False) -> dict:
        payload = {
            "email": email,
            "password": "IsolatedAcceptance1!",
            "first_name": "Isolated",
            "last_name": "Tester",
            "phone": "+1555010111",
        }
        if onboarding:
            payload["onboarding"] = {
                "date_of_birth": "1990-01-02",
                "residence_country": "United States",
                "address_line1": "100 Fictional Way",
                "city": "Example City",
                "state_region": "Example State",
                "postal_code": "10001",
                "address_country": "United States",
                "employment_status": "Employed",
                "occupation": "Tester",
                "monthly_income_range": "2,500-4,999",
                "income_source_category": "Employment",
                "preferred_account_type": "everyday",
                "display_currency": "USD",
                "email_notifications": True,
                "accepted_terms": True,
                "accepted_privacy": True,
            }
        return payload

    def _register_and_login(self, email: str, onboarding: bool = False) -> dict[str, str]:
        response = self.client.post("/api/v1/auth/register", json=self._payload(email, onboarding))
        self.assertEqual(response.status_code, 201)
        return self._login(email)

    def _login(self, email: str) -> dict[str, str]:
        response = self.client.post("/api/v1/auth/login", json={"email": email, "password": "IsolatedAcceptance1!"})
        self.assertEqual(response.status_code, 200)
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    def test_support_and_onboarding_review_workflows_are_private_and_audited(self) -> None:
        # Anonymous and ordinary-customer requests are rejected by the actual
        # application dependencies before any service operation occurs.
        self.assertEqual(self.client.get("/api/v1/support/tickets").status_code, 401)
        self.assertEqual(self.client.get("/api/v1/admin/support/tickets", headers=self.customer_a_headers).status_code, 403)
        self.assertEqual(self.client.get("/api/v1/admin/onboarding/customers", headers=self.customer_a_headers).status_code, 403)

        ticket = self.client.post(
            "/api/v1/support/tickets",
            headers=self.customer_a_headers,
            json={
                "category": "Account access",
                "subject": "ISOLATED ACCEPTANCE SUPPORT ENQUIRY",
                "message": "This fictional support request verifies persistence and access control.",
                "priority": "normal",
            },
        )
        self.assertEqual(ticket.status_code, 201)
        ticket_data = ticket.json()
        ticket_id = ticket_data["id"]

        db = SessionLocal()
        try:
            self.assertEqual(db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id)).scalar_one().subject, "ISOLATED ACCEPTANCE SUPPORT ENQUIRY")
        finally:
            db.close()
        self.assertEqual(self.client.get(f"/api/v1/support/tickets/{ticket_id}", headers=self.customer_b_headers).status_code, 404)

        inbox = self.client.get("/api/v1/admin/support/tickets", headers=self.admin_headers)
        self.assertEqual(inbox.status_code, 200)
        self.assertTrue(any(item["id"] == ticket_id for item in inbox.json()))
        updated = self.client.patch(f"/api/v1/admin/support/tickets/{ticket_id}", headers=self.admin_headers, json={"status": "resolved"})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["status"], "resolved")
        customer_ticket = self.client.get(f"/api/v1/support/tickets/{ticket_id}", headers=self.customer_a_headers)
        self.assertEqual(customer_ticket.status_code, 200)
        self.assertEqual(customer_ticket.json()["status"], "resolved")

        document = self.client.post(
            "/api/v1/onboarding/sample-documents",
            headers=self.customer_a_headers,
            data={"document_type": "sample_identity"},
            files={"file": ("fictional.png", b"\x89PNG\r\n\x1a\nfake-image-data", "image/png")},
        )
        self.assertEqual(document.status_code, 201)
        document_id = document.json()["id"]
        self.assertNotIn("url", document.json())
        self.assertEqual(self.client.get(f"/api/v1/onboarding/sample-documents/{document_id}/download").status_code, 401)
        self.assertEqual(self.client.get(f"/api/v1/onboarding/sample-documents/{document_id}/download", headers=self.customer_b_headers).status_code, 404)
        self.assertEqual(self.client.get(f"/api/v1/onboarding/sample-documents/{document_id}/download", headers=self.customer_a_headers).status_code, 200)
        self.assertEqual(self.client.get(f"/api/v1/admin/onboarding/sample-documents/{document_id}/download", headers=self.admin_headers).status_code, 200)

        db = SessionLocal()
        try:
            customer = db.execute(select(User).where(User.email == self.customer_a)).scalar_one()
            administrator = db.execute(select(User).where(User.email == self.admin)).scalar_one()
            customer_id, administrator_id = customer.id, administrator.id
            self.assertEqual(db.execute(select(OnboardingSampleDocument).where(OnboardingSampleDocument.id == document_id)).scalar_one().user_id, customer_id)
        finally:
            db.close()
        review = self.client.patch(
            f"/api/v1/admin/onboarding/customers/{customer_id}",
            headers=self.admin_headers,
            json={
                "onboarding_status": "approved_for_demonstration",
                "customer_status_message": "Your fictional onboarding profile is ready for the platform.",
                "internal_review_note": "Isolated acceptance review completed.",
            },
        )
        self.assertEqual(review.status_code, 200)
        self.assertEqual(review.json()["reviewed_by_administrator_id"], administrator_id)
        profile = self.client.get("/api/v1/onboarding/profile", headers=self.customer_a_headers)
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()["onboarding_status"], "approved_for_demonstration")
        self.assertEqual(profile.json()["customer_status_message"], "Your fictional onboarding profile is ready for the platform.")
        self.assertNotIn("internal_review_note", profile.json())

        db = SessionLocal()
        try:
            self.assertGreaterEqual(db.execute(select(AdminAuditLog).where(AdminAuditLog.target_id == ticket_id, AdminAuditLog.action == "support_ticket_updated")).scalars().all().__len__(), 1)
            self.assertGreaterEqual(db.execute(select(AdminAuditLog).where(AdminAuditLog.target_type == "customer_onboarding_profile", AdminAuditLog.action == "onboarding_profile_reviewed")).scalars().all().__len__(), 1)
            self.assertGreaterEqual(db.execute(select(OnboardingAuditEvent).where(OnboardingAuditEvent.user_id == customer_id, OnboardingAuditEvent.action == "onboarding_reviewed")).scalars().all().__len__(), 1)
        finally:
            db.close()


if __name__ == "__main__":
    unittest.main()
