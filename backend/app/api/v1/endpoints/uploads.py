"""Standalone upload endpoint with static file serving."""
import os
from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database.base import get_db
from app.core.deps import get_current_active_user
from app.core.config import settings
from app.models.user import User
from app.schemas.loan_application import UploadResponse
from app.services.loan_service import LoanService

router = APIRouter(prefix="/uploads", tags=["Uploads"])


@router.post("", response_model=UploadResponse)
def upload_file(
    file: UploadFile = File(...),
    doc_type: str = Form(...),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    svc = LoanService(db)
    return svc.upload_document(current_user, file, doc_type)


@router.get("/{user_id}/{filename}")
def serve_upload(
    user_id: str,
    filename: str,
    current_user: User = Depends(get_current_active_user),
):
    from fastapi import HTTPException
    # Users can only access their own uploads; admins can access any
    from app.models.user import UserRole
    if current_user.id != user_id and current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Access denied.")
    file_path = os.path.join(settings.UPLOAD_DIR, user_id, filename)
    if not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(file_path)
