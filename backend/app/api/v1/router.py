from fastapi import APIRouter

from app.api.v1.endpoints import admin, auth, customer_engagement, demo, health, loan, onboarding, uploads, users

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(demo.router)
api_router.include_router(onboarding.router)
api_router.include_router(onboarding.admin_router)
api_router.include_router(customer_engagement.notifications_router)
api_router.include_router(customer_engagement.support_router)
api_router.include_router(customer_engagement.admin_support_router)
api_router.include_router(loan.router)
api_router.include_router(users.router)
api_router.include_router(admin.router)
api_router.include_router(uploads.router)
api_router.include_router(health.router)
