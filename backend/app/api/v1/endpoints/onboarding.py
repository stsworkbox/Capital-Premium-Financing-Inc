from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user, require_admin
from app.database.base import get_db
from app.models.user import User
from app.schemas.onboarding import AdminOnboardingCustomerResponse, OnboardingProfileResponse, OnboardingProfileUpdate, OnboardingDocumentResponse, OnboardingReviewUpdate
from app.services.onboarding_service import OnboardingService

router = APIRouter(prefix="/onboarding", tags=["Onboarding"])
admin_router = APIRouter(prefix="/admin/onboarding", tags=["Admin Onboarding"])

@router.get("/profile", response_model=OnboardingProfileResponse)
def get_profile(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return OnboardingService(db).get_profile(current_user)

@router.put("/profile", response_model=OnboardingProfileResponse)
def update_profile(data: OnboardingProfileUpdate, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return OnboardingService(db).update_profile(current_user, data)

@router.post("/sample-documents", response_model=OnboardingDocumentResponse, status_code=201)
def upload_sample_document(document_type: str = Form(...), file: UploadFile = File(...), current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return OnboardingService(db).upload_sample_document(current_user, document_type, file)


@router.get("/sample-documents/{document_id}/download")
def download_my_sample_document(document_id: str, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    document, path = OnboardingService(db).document_for_owner_or_admin(document_id, current_user, False)
    return FileResponse(path, media_type=document.content_type, filename=document.original_name, content_disposition_type="attachment")


@admin_router.get("/customers", response_model=list[AdminOnboardingCustomerResponse])
def list_onboarding_customers(query: str | None = None, status: str | None = None, limit: int = 100, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    return OnboardingService(db).list_profiles_for_admin(query, status, min(max(limit, 1), 200))


@admin_router.get("/customers/{user_id}", response_model=AdminOnboardingCustomerResponse)
def get_onboarding_customer(user_id: str, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    return OnboardingService(db).get_profile_for_admin(user_id)


@admin_router.patch("/customers/{user_id}", response_model=AdminOnboardingCustomerResponse)
def review_onboarding_customer(user_id: str, data: OnboardingReviewUpdate, administrator: User = Depends(require_admin), db: Session = Depends(get_db)):
    return OnboardingService(db).review_profile(administrator, user_id, data)


@admin_router.get("/sample-documents/{document_id}/download")
def download_onboarding_sample_document(document_id: str, administrator: User = Depends(require_admin), db: Session = Depends(get_db)):
    document, path = OnboardingService(db).document_for_owner_or_admin(document_id, administrator, True)
    return FileResponse(path, media_type=document.content_type, filename=document.original_name, content_disposition_type="attachment")
