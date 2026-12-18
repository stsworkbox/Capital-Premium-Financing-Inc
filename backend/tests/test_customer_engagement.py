"""Integration tests for persistent support and notification workflows."""
import uuid
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.database.base import SessionLocal
from app.main import app
from app.middleware.banking_safety import AuthRateLimitMiddleware
from app.models.customer_engagement import AccountNotification, SupportTicket, SupportTicketMessage
from app.models.demo_banking import AdminAuditLog
from app.models.user import User, UserRole


class CustomerEngagementTests(unittest.TestCase):
    def setUp(self):
        self.client_context = TestClient(app)
        self.client = self.client_context.__enter__()
        layer = app.middleware_stack
        while layer is not None:
            if isinstance(layer, AuthRateLimitMiddleware):
                layer.requests.clear()
                break
            layer = getattr(layer, "app", None)
        self.customer_email = f"customer-{uuid.uuid4().hex}@example.com"
        self.admin_email = f"admin-{uuid.uuid4().hex}@example.com"
        self.customer_headers = self._register_login(self.customer_email)
        self.admin_headers = self._register_login(self.admin_email)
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
        registration = self.client.post("/api/v1/auth/register", json={
            "email": email, "password": "DemoPassword1!", "first_name": "Demo", "last_name": "User",
        })
        self.assertEqual(registration.status_code, 201)
        login = self.client.post("/api/v1/auth/login", json={"email": email, "password": "DemoPassword1!"})
        self.assertEqual(login.status_code, 200)
        return {"Authorization": f"Bearer {login.json()['access_token']}"}

    def _create_ticket(self) -> dict:
        response = self.client.post("/api/v1/support/tickets", headers=self.customer_headers, json={
            "category": "Account access", "subject": "Need help with my demonstration account", "message": "Please help me understand the demonstration dashboard.", "priority": "normal",
        })
        self.assertEqual(response.status_code, 201)
        return response.json()

    def test_customer_ticket_ownership_and_internal_note_isolation(self):
        ticket = self._create_ticket()
        internal = self.client.post(
            f"/api/v1/admin/support/tickets/{ticket['id']}/messages",
            headers=self.admin_headers,
            json={"body": "Internal support triage details.", "is_internal": True},
        )
        public = self.client.post(
            f"/api/v1/admin/support/tickets/{ticket['id']}/messages",
            headers=self.admin_headers,
            json={"body": "Support reviewed your request.", "is_internal": False},
        )
        self.assertEqual(internal.status_code, 200)
        self.assertEqual(public.status_code, 200)
        customer_ticket = self.client.get(f"/api/v1/support/tickets/{ticket['id']}", headers=self.customer_headers)
        self.assertEqual(customer_ticket.status_code, 200)
        self.assertEqual([message["body"] for message in customer_ticket.json()["messages"]], [
            "Please help me understand the demonstration dashboard.",
            "Support reviewed your request.",
        ])
        self.assertNotIn("Internal support triage details.", str(customer_ticket.json()))

        other_headers = self._register_login(f"other-{uuid.uuid4().hex}@example.com")
        self.assertEqual(self.client.get(f"/api/v1/support/tickets/{ticket['id']}", headers=other_headers).status_code, 404)
        self.assertEqual(self.client.get("/api/v1/admin/support/tickets", headers=other_headers).status_code, 403)

    def test_notifications_are_owned_markable_and_created_for_support_activity(self):
        ticket = self._create_ticket()
        self.client.post(
            f"/api/v1/admin/support/tickets/{ticket['id']}/messages",
            headers=self.admin_headers,
            json={"body": "A customer-visible response.", "is_internal": False},
        )
        notifications = self.client.get("/api/v1/notifications", headers=self.customer_headers)
        self.assertEqual(notifications.status_code, 200)
        payload = notifications.json()
        self.assertGreaterEqual(len(payload), 2)
        notification_id = payload[0]["id"]
        self.assertEqual(self.client.patch(f"/api/v1/notifications/{notification_id}/read", headers=self.customer_headers).status_code, 200)
        other_headers = self._register_login(f"other-{uuid.uuid4().hex}@example.com")
        self.assertEqual(self.client.patch(f"/api/v1/notifications/{notification_id}/read", headers=other_headers).status_code, 404)
        self.assertEqual(self.client.post("/api/v1/notifications/read-all", headers=self.customer_headers).status_code, 200)

    def test_admin_support_actions_are_audited_and_customer_cannot_manage_ticket(self):
        ticket = self._create_ticket()
        customer_update = self.client.patch(
            f"/api/v1/admin/support/tickets/{ticket['id']}",
            headers=self.customer_headers,
            json={"status": "resolved"},
        )
        self.assertEqual(customer_update.status_code, 403)
        update = self.client.patch(
            f"/api/v1/admin/support/tickets/{ticket['id']}",
            headers=self.admin_headers,
            json={"status": "resolved", "priority": "high"},
        )
        self.assertEqual(update.status_code, 200)
        self.assertEqual(update.json()["status"], "resolved")
        db = SessionLocal()
        try:
            self.assertEqual(db.execute(select(func.count(SupportTicket.id)).where(SupportTicket.id == ticket["id"])).scalar_one(), 1)
            self.assertEqual(db.execute(select(func.count(SupportTicketMessage.id)).where(SupportTicketMessage.ticket_id == ticket["id"])).scalar_one(), 1)
            self.assertGreaterEqual(db.execute(select(func.count(AccountNotification.id)).where(AccountNotification.user_id == db.execute(select(User.id).where(User.email == self.customer_email)).scalar_one())).scalar_one(), 2)
            self.assertEqual(db.execute(select(func.count(AdminAuditLog.id)).where(
                AdminAuditLog.target_id == ticket["id"], AdminAuditLog.action == "support_ticket_updated",
            )).scalar_one(), 1)
        finally:
            db.close()
