"""Integration coverage for authentication and the read-only demonstration boundary."""
import unittest
import uuid
from fastapi.testclient import TestClient

from app.database.base import SessionLocal
from app.models.loan_application import LoanApplication
from app.models.user import User, UserRole
from app.main import app


class DemoApiTests(unittest.TestCase):
    def setUp(self):
        self.client_context = TestClient(app)
        self.client = self.client_context.__enter__()
        self.email = f"demo-{uuid.uuid4().hex}@example.com"
        registration = self.client.post("/api/v1/auth/register", json={
            "email": self.email,
            "password": "SafeDemoPassword1!",
            "first_name": "Demo",
            "last_name": "User",
        })
        self.assertEqual(registration.status_code, 201)
        login = self.client.post("/api/v1/auth/login", json={
            "email": self.email,
            "password": "SafeDemoPassword1!",
        })
        self.assertEqual(login.status_code, 200)
        self.tokens = login.json()
        self.headers = {"Authorization": f"Bearer {self.tokens['access_token']}"}

    def tearDown(self):
        self.client_context.__exit__(None, None, None)

    def test_authenticated_user_can_view_only_sample_account_data(self):
        self.assertEqual(self.client.get("/api/v1/auth/me", headers=self.headers).status_code, 200)
        overview = self.client.get("/api/v1/demo/overview", headers=self.headers)
        self.assertEqual(overview.status_code, 200)
        self.assertEqual(overview.json()["mode"], "demonstration")
        self.assertTrue(overview.json()["account_identifier"].startswith("DBDA-DEMO-"))
        self.assertEqual(str(overview.json()["available_balance"]), "0.00")
        self.assertEqual(
            overview.json()["disclaimer"],
            "Account balances and transaction records are platform entries only and do not represent real financial transactions.",
        )

        blocked = self.client.post("/api/v1/loan/save-draft", headers=self.headers, json={})
        self.assertEqual(blocked.status_code, 503)
        self.assertEqual(blocked.json()["code"], "DEMONSTRATION_DATA_COLLECTION_DISABLED")

    def test_refresh_tokens_are_not_stored_as_bearer_values_and_logout_revokes_them(self):
        db = SessionLocal()
        try:
            user = db.query(User).filter(User.email == self.email).one()
            self.assertNotEqual(user.refresh_token, self.tokens["refresh_token"])
            self.assertEqual(len(user.refresh_token or ""), 64)
        finally:
            db.close()
        self.assertEqual(self.client.post("/api/v1/auth/logout", headers=self.headers).status_code, 200)
        refresh = self.client.post("/api/v1/auth/refresh", json={"refresh_token": self.tokens["refresh_token"]})
        self.assertEqual(refresh.status_code, 401)

    def test_customer_cannot_access_administration(self):
        self.assertEqual(self.client.get("/api/v1/admin/users", headers=self.headers).status_code, 403)

    def test_admin_cannot_mark_an_application_funded(self):
        db = SessionLocal()
        try:
            user = db.query(User).filter(User.email == self.email).one()
            user.role = UserRole.admin
            application = LoanApplication(user_id=user.id)
            db.add(application)
            db.commit()
            db.refresh(application)
            application_id = application.id
        finally:
            db.close()
        blocked = self.client.patch(
            f"/api/v1/admin/applications/{application_id}",
            headers=self.headers,
            json={"status": "funded"},
        )
        self.assertEqual(blocked.status_code, 503)
        self.assertIn("Funding and disbursement are disabled", blocked.json()["detail"])
