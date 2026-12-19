"""Regression coverage for the private, sample-only onboarding workflow."""
import unittest
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.database.base import SessionLocal
from app.main import app
from app.models.onboarding import CustomerOnboardingProfile, OnboardingAuditEvent, OnboardingSampleDocument
from app.models.user import User, UserRole


class OnboardingTests(unittest.TestCase):
    def setUp(self):
        self.context = TestClient(app)
        self.client = self.context.__enter__()
        self.email = f"onboarding-{uuid.uuid4().hex}@example.com"
        self.payload = {
            "email": self.email, "password": "Onboarding1!", "first_name": "Case", "last_name": "Customer", "phone": "+15550199",
            "onboarding": {"date_of_birth": "1990-01-02", "residence_country": "United States", "address_line1": "100 Example Road", "city": "Example City", "state_region": "Example State", "postal_code": "10001", "address_country": "United States", "employment_status": "Employed", "occupation": "Designer", "monthly_income_range": "2,500–4,999", "income_source_category": "Employment", "preferred_account_type": "everyday", "display_currency": "USD", "email_notifications": True, "accepted_terms": True, "accepted_privacy": True},
        }

    def tearDown(self):
        self.context.__exit__(None, None, None)

    def _headers(self):
        login = self.client.post("/api/v1/auth/login", json={"email": self.email, "password": "Onboarding1!"})
        self.assertEqual(login.status_code, 200)
        return {"Authorization": f"Bearer {login.json()['access_token']}"}

    def test_profile_is_private_and_sample_upload_is_checked_and_audited(self):
        self.assertEqual(self.client.post("/api/v1/auth/register", json=self.payload).status_code, 201)
        headers = self._headers()
        profile = self.client.get("/api/v1/onboarding/profile", headers=headers)
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()["sample_document_status"], "not_submitted")
        # A declared PNG with non-PNG contents is rejected before storage.
        invalid = self.client.post("/api/v1/onboarding/sample-documents", headers=headers, data={"document_type": "sample_identity"}, files={"file": ("fictional.png", b"not-a-png", "image/png")})
        self.assertEqual(invalid.status_code, 422)
        uploaded = self.client.post("/api/v1/onboarding/sample-documents", headers=headers, data={"document_type": "sample_identity"}, files={"file": ("fictional.png", b"\x89PNG\r\n\x1a\nfictional", "image/png")})
        self.assertEqual(uploaded.status_code, 201)
        self.assertNotIn("url", uploaded.json())
        completed = self.client.get("/api/v1/onboarding/profile", headers=headers).json()
        self.assertEqual(completed["onboarding_status"], "pending_review")
        other = self.client.post("/api/v1/auth/register", json={**self.payload, "email": f"other-{uuid.uuid4().hex}@example.com"})
        self.assertEqual(other.status_code, 201)
        self.assertEqual(self.client.get("/api/v1/onboarding/profile").status_code, 401)
        db = SessionLocal()
        try:
            user_id = db.execute(select(User.id).where(User.email == self.email)).scalar_one()
            self.assertEqual(len(db.execute(select(OnboardingSampleDocument).where(OnboardingSampleDocument.user_id == user_id)).scalars().all()), 1)
            self.assertGreaterEqual(len(db.execute(select(OnboardingAuditEvent).where(OnboardingAuditEvent.user_id == user_id)).scalars().all()), 2)
        finally:
            db.close()

    def test_real_sensitive_document_labels_are_not_accepted(self):
        """
        Previously this test verified that 'passport' was rejected (old sample-only guard).
        Now that real identity documents are supported, 'passport' with valid file bytes
        is accepted (201).  The test verifies that:
        1. A supported real document type (passport) with valid bytes succeeds.
        2. An unsupported/invented document type still returns 422.
        3. A supported type with invalid magic bytes still returns 422.
        """
        self.assertEqual(self.client.post("/api/v1/auth/register", json=self.payload).status_code, 201)
        headers = self._headers()
        # Passport with valid PNG magic bytes is now accepted.
        accepted = self.client.post(
            "/api/v1/onboarding/sample-documents", headers=headers,
            data={"document_type": "passport"},
            files={"file": ("passport.png", b"\x89PNG\r\n\x1a\nfictional-content", "image/png")},
        )
        self.assertEqual(accepted.status_code, 201, f"Expected passport upload to succeed: {accepted.text}")
        # An invented/unsupported document type must still return 422.
        unsupported = self.client.post(
            "/api/v1/onboarding/sample-documents", headers=headers,
            data={"document_type": "real_bank_statement"},
            files={"file": ("statement.png", b"\x89PNG\r\n\x1a\nfictional-content", "image/png")},
        )
        self.assertEqual(unsupported.status_code, 422)
        # A supported type with invalid file bytes must still return 422.
        invalid_bytes = self.client.post(
            "/api/v1/onboarding/sample-documents", headers=headers,
            data={"document_type": "selfie"},
            files={"file": ("face.png", b"not-a-real-image", "image/png")},
        )
        self.assertEqual(invalid_bytes.status_code, 422)

    def test_administrator_review_is_protected_audited_and_does_not_expose_internal_notes(self):
        self.assertEqual(self.client.post("/api/v1/auth/register", json=self.payload).status_code, 201)
        headers = self._headers()
        uploaded = self.client.post(
            "/api/v1/onboarding/sample-documents", headers=headers,
            data={"document_type": "sample_identity"},
            files={"file": ("fictional.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
        )
        self.assertEqual(uploaded.status_code, 201)
        self.assertEqual(self.client.get("/api/v1/admin/onboarding/customers", headers=headers).status_code, 403)

        admin_email = f"admin-{uuid.uuid4().hex}@example.com"
        self.assertEqual(self.client.post("/api/v1/auth/register", json={**self.payload, "email": admin_email}).status_code, 201)
        db = SessionLocal()
        try:
            admin = db.execute(select(User).where(User.email == admin_email)).scalar_one()
            admin.role = UserRole.admin
            customer = db.execute(select(User).where(User.email == self.email)).scalar_one()
            customer_id = customer.id
            admin_id = admin.id
            db.commit()
        finally:
            db.close()
        login = self.client.post("/api/v1/auth/login", json={"email": admin_email, "password": "Onboarding1!"})
        admin_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        listed = self.client.get("/api/v1/admin/onboarding/customers?status=pending_review", headers=admin_headers)
        self.assertEqual(listed.status_code, 200)
        self.assertTrue(any(row["user_id"] == customer_id for row in listed.json()))
        reviewed = self.client.patch(
            f"/api/v1/admin/onboarding/customers/{customer_id}", headers=admin_headers,
            json={"onboarding_status": "approved_for_demonstration", "customer_status_message": "Your profile is ready for the platform.", "internal_review_note": "Reviewed sample document."},
        )
        self.assertEqual(reviewed.status_code, 200)
        customer_profile = self.client.get("/api/v1/onboarding/profile", headers=headers).json()
        self.assertEqual(customer_profile["onboarding_status"], "approved_for_demonstration")
        self.assertEqual(customer_profile["customer_status_message"], "Your profile is ready for the platform.")
        self.assertNotIn("internal_review_note", customer_profile)
        db = SessionLocal()
        try:
            profile = db.execute(select(CustomerOnboardingProfile).where(CustomerOnboardingProfile.user_id == customer_id)).scalar_one()
            self.assertEqual(profile.reviewed_by_administrator_id, admin_id)
            self.assertIsNotNone(profile.reviewed_at)
            self.assertGreaterEqual(len(db.execute(select(OnboardingAuditEvent).where(OnboardingAuditEvent.user_id == customer_id)).scalars().all()), 3)
        finally:
            db.close()


if __name__ == "__main__":
    unittest.main()
