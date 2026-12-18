"""
Loan application service — business logic for the full 12-step wizard flow.
"""
from __future__ import annotations
import logging
import os
import uuid
from datetime import datetime, timezone
from typing import Sequence

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.models.loan_application import (
    LoanApplication, ApplicationStatus,
)
from app.models.user import User
from app.repositories.loan_application_repository import LoanApplicationRepository
from app.schemas.loan_application import (
    SaveDraftRequest, SubmitRequest, PatchApplicationRequest,
    ApplicationSummary, ApplicationDetail, UploadResponse,
)
from app.core.config import settings

logger = logging.getLogger(__name__)

# ─── Allowed upload MIME types ────────────────────────────────────────────────
_ALLOWED_CONTENT_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/jpg",
    "image/png",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

_ALLOWED_EXTENSIONS = {e.strip().lower() for e in settings.ALLOWED_EXTENSIONS.split(",")}


class LoanService:
    def __init__(self, db: Session) -> None:
        self.repo = LoanApplicationRepository(db)

    # ── Save / update draft ───────────────────────────────────────────────────
    def save_draft(self, user: User, data: SaveDraftRequest) -> LoanApplication:
        """
        Create a new draft or update an existing one from wizard state.
        If data.application_id is supplied the record must belong to the caller.
        """
        if data.application_id:
            app = self.repo.get_by_id_and_user(data.application_id, user.id)
            if not app:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Application not found.",
                )
            if app.status not in (ApplicationStatus.draft,):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Application in status '{app.status}' cannot be edited.",
                )
        else:
            app = self.repo.create(user_id=user.id)

        steps = {
            "step1":  data.step1  or {},
            "step2":  data.step2  or {},
            "step3":  data.step3  or {},
            "step4":  data.step4  or {},
            "step5":  data.step5  or {},
            "step6":  data.step6  or {},
            "step7":  data.step7  or {},
            "step8":  data.step8  or {},
            "step9":  data.step9  or {},
            "step10": data.step10 or {},
            "step11": data.step11 or {},
        }
        return self.repo.save_draft_from_wizard(app, steps)

    # ── Submit ────────────────────────────────────────────────────────────────
    def submit(self, user: User, data: SubmitRequest) -> LoanApplication:
        app = self.repo.get_by_id_and_user(data.application_id, user.id)
        if not app:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Application not found.",
            )
        if app.status != ApplicationStatus.draft:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Application is already '{app.status}'.",
            )
        self._validate_for_submission(app)
        return self.repo.set_status(app, ApplicationStatus.submitted)

    # ── Get by ID ─────────────────────────────────────────────────────────────
    def get_application(self, user: User, app_id: str) -> LoanApplication:
        app = self.repo.get_by_id_and_user(app_id, user.id)
        if not app:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Application not found.",
            )
        return app

    def get_application_admin(self, app_id: str) -> LoanApplication:
        """Used by admin routes — no user_id filter."""
        app = self.repo.get_by_id(app_id)
        if not app:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Application not found.",
            )
        return app

    # ── List my applications ──────────────────────────────────────────────────
    def list_my_applications(
        self,
        user: User,
        *,
        skip: int = 0,
        limit: int = 20,
        status_filter: ApplicationStatus | None = None,
    ) -> Sequence[LoanApplication]:
        return self.repo.list_by_user(
            user.id, skip=skip, limit=limit, status=status_filter
        )

    def count_my_applications(self, user: User) -> int:
        return self.repo.count_by_user(user.id)

    # ── Admin patch ───────────────────────────────────────────────────────────
    def patch_application(
        self, app: LoanApplication, data: PatchApplicationRequest
    ) -> LoanApplication:
        if data.status == ApplicationStatus.funded:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Demonstration only. Funding and disbursement are disabled.",
            )
        if data.status is not None:
            app = self.repo.set_status(app, data.status)
        if data.admin_notes is not None:
            app = self.repo.update_fields(app, admin_notes=data.admin_notes)
        if data.decline_reason is not None:
            app = self.repo.update_fields(app, decline_reason=data.decline_reason)
        return app

    # ── File upload ───────────────────────────────────────────────────────────
    def upload_document(
        self, user: User, file: UploadFile, doc_type: str
    ) -> UploadResponse:
        # Validate content type
        if file.content_type not in _ALLOWED_CONTENT_TYPES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"File type '{file.content_type}' is not allowed.",
            )

        # Validate extension
        filename = file.filename or "upload"
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if ext not in _ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Extension '.{ext}' is not allowed.",
            )

        # Ensure upload directory exists
        upload_dir = os.path.join(settings.UPLOAD_DIR, user.id)
        os.makedirs(upload_dir, exist_ok=True)

        # Build safe filename
        file_key = f"{uuid.uuid4().hex}.{ext}"
        file_path = os.path.join(upload_dir, file_key)

        # Read and size-check
        content = file.file.read()
        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if len(content) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds {settings.MAX_UPLOAD_SIZE_MB} MB limit.",
            )

        # Persist
        with open(file_path, "wb") as fh:
            fh.write(content)

        relative_url = f"/uploads/{user.id}/{file_key}"
        return UploadResponse(
            file_key=file_key,
            original_name=filename,
            size=len(content),
            content_type=file.content_type or "application/octet-stream",
            url=relative_url,
        )

    # ── Application number helper ─────────────────────────────────────────────
    @staticmethod
    def generate_reference() -> str:
        """Callable externally if needed; the model also generates one on create."""
        from random import randint
        year = datetime.now(timezone.utc).year
        return f"CPF-{year}-{randint(10000, 99999)}"

    # ── Submission validation ─────────────────────────────────────────────────
    @staticmethod
    def _validate_for_submission(app: LoanApplication) -> None:
        missing: list[str] = []
        if not app.first_name:
            missing.append("first_name")
        if not app.last_name:
            missing.append("last_name")
        if not app.loan_amount:
            missing.append("loan_amount")
        if not app.loan_category:
            missing.append("loan_category")
        if not app.final_esig_name:
            missing.append("electronic_signature")
        if missing:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={
                    "message": "Application is incomplete. Please fill all required fields.",
                    "missing_fields": missing,
                },
            )
