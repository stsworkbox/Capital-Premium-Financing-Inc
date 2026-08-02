from fastapi import APIRouter

from app.api.v1.endpoints import auth, loan, users, admin, uploads, health

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(loan.router)
api_router.include_router(users.router)
api_router.include_router(admin.router)
api_router.include_router(uploads.router)
api_router.include_router(health.router)
