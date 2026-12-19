"""Authenticated onboarding profile and sample-document workflow."""
from __future__ import annotations
import os
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.demo_banking import AdminAuditLog
from app.models.onboarding import CustomerOnboardingProfile, OnboardingAuditEvent, OnboardingSampleDocument
from app.models.user import User
from app.schemas.onboarding import OnboardingProfileCreate, OnboardingProfileUpdate, OnboardingReviewUpdate

_ALLOWED_TYPES = {"application/pdf": b"%PDF", "image/jpeg": b"\xff\xd8\xff", "image/png": b"\x89PNG\r\n\x1a\n"}
_ALLOWED_EXTENSIONS = {"pdf", "jpg", "jpeg", "png"}
_MAX_SAMPLE_BYTES = 2 * 1024 * 1024
_SAMPLE_DOCUMENT_TYPES = {"sample_identity", "sample_address"}

# Real identity documents accepted by the extended upload workflow.
# 10 MB limit to accommodate high-resolution scans.
_IDENTITY_DOCUMENT_TYPES = {
    "passport",
    "drivers_licence_front",
    "drivers_licence_back",
    "government_id",
    "proof_of_address",
    "selfie",
}
_MAX_IDENTITY_BYTES = 10 * 1024 * 1024
_ALL_DOCUMENT_TYPES = _SAMPLE_DOCUMENT_TYPES | _IDENTITY_DOCUMENT_TYPES


def _now() -> datetime:
    return datetime.now(timezone.utc)


class OnboardingService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create_profile(self, user: User, data: OnboardingProfileCreate) -> CustomerOnboardingProfile:
        profile = CustomerOnboardingProfile(
            user_id=user.id,
            middle_name=data.middle_name,
            date_of_birth=data.date_of_birth.isoformat(),
            residence_country=data.residence_country,
            nationality=data.nationality,
            address_line1=data.address_line1,
            city=data.city,
            state_region=data.state_region,
            postal_code=data.postal_code,
            address_country=data.address_country,
            employment_status=data.employment_status,
            occupation=data.occupation,
            employer_name=data.employer_name,
            monthly_income_range=data.monthly_income_range,
            income_source_category=data.income_source_category,
            preferred_account_type=data.preferred_account_type,
            display_currency=data.display_currency,
            email_notifications=data.email_notifications,
            onboarding_status="new_submission",
            terms_accepted_at=_now(),
            privacy_accepted_at=_now(),
            billing_address_line1=data.billing_address_line1,
            billing_address_line2=data.billing_address_line2,
            billing_city=data.billing_city,
            billing_state_region=data.billing_state_region,
            billing_postal_code=data.billing_postal_code,
            billing_country=data.billing_country,
        )
        self.db.add(profile)
        self._audit(user.id, "onboarding_profile_created", {"status": profile.onboarding_status})
        self.db.flush()
        return profile

    def get_profile(self, user: User) -> dict:
        profile = self._profile(user)
        return self._response(profile)

    def update_profile(self, user: User, data: OnboardingProfileUpdate) -> dict:
        profile = self._profile(user)
        for name, value in data.model_dump(exclude_none=True).items():
            setattr(profile, name, value)
        self._audit(user.id, "onboarding_profile_updated", {"fields": sorted(data.model_dump(exclude_none=True))})
        self.db.commit()
        self.db.refresh(profile)
        return self._response(profile)

    def upload_sample_document(self, user: User, document_type: str, file: UploadFile) -> dict:
        if document_type not in _ALL_DOCUMENT_TYPES:
            raise HTTPException(status_code=422, detail="Choose a supported document type.")
        profile = self._profile(user)
        content_type = file.content_type or ""
        filename = os.path.basename(file.filename or "document")
        extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if content_type not in _ALLOWED_TYPES or extension not in _ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=422, detail="Upload a PDF, JPG, or PNG file only.")
        # Identity documents may be up to 10 MB; legacy sample documents remain 2 MB.
        max_bytes = _MAX_IDENTITY_BYTES if document_type in _IDENTITY_DOCUMENT_TYPES else _MAX_SAMPLE_BYTES
        content = file.file.read(max_bytes + 1)
        if not content or len(content) > max_bytes:
            limit_mb = max_bytes // (1024 * 1024)
            raise HTTPException(status_code=413, detail=f"Documents must be {limit_mb} MB or smaller.")
        if not content.startswith(_ALLOWED_TYPES[content_type]):
            raise HTTPException(status_code=422, detail="The file contents do not match its declared type.")

        storage_key = f"{uuid.uuid4().hex}.{extension}"
        storage_dir = os.path.join(settings.UPLOAD_DIR, "onboarding", user.id)
        os.makedirs(storage_dir, mode=0o700, exist_ok=True)
        path = os.path.join(storage_dir, storage_key)
        try:
            with open(path, "xb") as handle:
                handle.write(content)
        except OSError as exc:
            raise HTTPException(status_code=503, detail="Document storage is temporarily unavailable.") from exc

        document = OnboardingSampleDocument(
            user_id=user.id, profile_id=profile.id, document_type=document_type,
            storage_key=storage_key, original_name=filename, content_type=content_type,
            size_bytes=len(content),
        )
        self.db.add(document)
        profile.sample_document_status = "sample_received"
        profile.onboarding_status = "pending_review"
        self._audit(user.id, "onboarding_document_uploaded", {"document_type": document_type, "size_bytes": len(content)})
        self.db.commit()
        self.db.refresh(document)
        return self._document_response(document)

    def _profile(self, user: User) -> CustomerOnboardingProfile:
        profile = self.db.execute(select(CustomerOnboardingProfile).where(CustomerOnboardingProfile.user_id == user.id)).scalar_one_or_none()
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Onboarding profile not found.")
        return profile

    def _documents(self, profile_id: str) -> list[OnboardingSampleDocument]:
        return self.db.execute(select(OnboardingSampleDocument).where(OnboardingSampleDocument.profile_id == profile_id).order_by(OnboardingSampleDocument.created_at.desc())).scalars().all()

    def _response(self, profile: CustomerOnboardingProfile) -> dict:
        return {
            "middle_name": profile.middle_name, "date_of_birth": profile.date_of_birth,
            "residence_country": profile.residence_country, "nationality": profile.nationality,
            "address_line1": profile.address_line1, "city": profile.city, "state_region": profile.state_region,
            "postal_code": profile.postal_code, "address_country": profile.address_country,
            "employment_status": profile.employment_status, "occupation": profile.occupation,
            "employer_name": profile.employer_name, "monthly_income_range": profile.monthly_income_range,
            "income_source_category": profile.income_source_category,
            "preferred_account_type": profile.preferred_account_type, "display_currency": profile.display_currency,
            "email_notifications": profile.email_notifications, "onboarding_status": profile.onboarding_status,
            "sample_document_status": profile.sample_document_status,
            "customer_status_message": profile.customer_status_message,
            "billing_address_line1": profile.billing_address_line1,
            "billing_address_line2": profile.billing_address_line2,
            "billing_city": profile.billing_city,
            "billing_state_region": profile.billing_state_region,
            "billing_postal_code": profile.billing_postal_code,
            "billing_country": profile.billing_country,
            "documents": [self._document_response(item) for item in self._documents(profile.id)],
            "updated_at": profile.updated_at,
        }

    @staticmethod
    def _document_response(document: OnboardingSampleDocument) -> dict:
        return {"id": document.id, "document_type": document.document_type, "original_name": document.original_name,
                "content_type": document.content_type, "size_bytes": document.size_bytes, "status": document.status,
                "created_at": document.created_at}

    def _audit(self, user_id: str, action: str, context: dict) -> None:
        self.db.add(OnboardingAuditEvent(user_id=user_id, action=action, context=context))

    def list_profiles_for_admin(self, query: str | None, status_filter: str | None, limit: int) -> list[dict]:
        statement = select(CustomerOnboardingProfile, User).join(User, User.id == CustomerOnboardingProfile.user_id)
        if query:
            term = f"%{query.strip()}%"
            statement = statement.where(or_(User.email.ilike(term), User.first_name.ilike(term), User.last_name.ilike(term)))
        if status_filter:
            statement = statement.where(CustomerOnboardingProfile.onboarding_status == status_filter)
        rows = self.db.execute(statement.order_by(CustomerOnboardingProfile.updated_at.desc()).limit(limit)).all()
        return [self._admin_response(profile, user) for profile, user in rows]

    def get_profile_for_admin(self, user_id: str) -> dict:
        row = self.db.execute(
            select(CustomerOnboardingProfile, User)
            .join(User, User.id == CustomerOnboardingProfile.user_id)
            .where(CustomerOnboardingProfile.user_id == user_id)
        ).one_or_none()
        if not row:
            raise HTTPException(status_code=404, detail="Onboarding profile not found.")
        return self._admin_response(*row)

    def review_profile(self, administrator: User, user_id: str, data: OnboardingReviewUpdate) -> dict:
        row = self.db.execute(
            select(CustomerOnboardingProfile, User)
            .join(User, User.id == CustomerOnboardingProfile.user_id)
            .where(CustomerOnboardingProfile.user_id == user_id)
            .with_for_update()
        ).one_or_none()
        if not row:
            raise HTTPException(status_code=404, detail="Onboarding profile not found.")
        profile, customer = row
        if data.onboarding_status == "approved_for_demonstration" and not self._documents(profile.id):
            raise HTTPException(status_code=409, detail="A fictional sample document is required before approval.")
        profile.onboarding_status = data.onboarding_status
        profile.customer_status_message = data.customer_status_message.strip() if data.customer_status_message else None
        profile.internal_review_note = data.internal_review_note.strip() if data.internal_review_note else None
        profile.reviewed_by_administrator_id = administrator.id
        profile.reviewed_at = _now()
        context = {"administrator_id": administrator.id, "status": data.onboarding_status}
        self._audit(customer.id, "onboarding_reviewed", context)
        self.db.add(AdminAuditLog(
            administrator_id=administrator.id,
            action="onboarding_profile_reviewed",
            target_type="customer_onboarding_profile",
            target_id=profile.id,
            context=context,
        ))
        self.db.commit()
        self.db.refresh(profile)
        return self._admin_response(profile, customer)

    def document_for_owner_or_admin(self, document_id: str, requester: User, is_admin: bool) -> tuple[OnboardingSampleDocument, str]:
        document = self.db.execute(select(OnboardingSampleDocument).where(OnboardingSampleDocument.id == document_id)).scalar_one_or_none()
        if not document or (not is_admin and document.user_id != requester.id):
            raise HTTPException(status_code=404, detail="Sample document not found.")
        path = os.path.join(settings.UPLOAD_DIR, "onboarding", document.user_id, document.storage_key)
        if not os.path.isfile(path):
            raise HTTPException(status_code=404, detail="Sample document file not found.")
        return document, path

    def _admin_response(self, profile: CustomerOnboardingProfile, user: User) -> dict:
        return {
            "user_id": user.id, "email": user.email, "first_name": user.first_name, "last_name": user.last_name,
            "phone": user.phone, "profile": self._response(profile),
            "reviewed_by_administrator_id": profile.reviewed_by_administrator_id,
            "reviewed_at": profile.reviewed_at, "internal_review_note": profile.internal_review_note,
            "created_at": profile.created_at, "updated_at": profile.updated_at,
        }
