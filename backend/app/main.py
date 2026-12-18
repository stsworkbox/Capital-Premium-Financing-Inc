"""
DBDA Enterprises LLC — FastAPI Application
"""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import settings
from app.api.v1.router import api_router
from app.middleware.logging import RequestLoggingMiddleware
from app.middleware.banking_safety import BankingSafetyMiddleware, AuthRateLimitMiddleware
from app.middleware.errors import (
    http_exception_handler,
    validation_exception_handler,
    unhandled_exception_handler,
)

# ─── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s — %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


# ─── Lifespan ─────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Startup ──────────────────────────────────────────────────────────────
    logger.info("🚀  %s v%s starting [%s]", settings.APP_NAME, settings.APP_VERSION, settings.ENVIRONMENT)

    # Ensure upload directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    logger.info("📁  Upload directory: %s", settings.UPLOAD_DIR)

    # Create database tables (SQLite dev — idempotent)
    from app.database.base import engine, Base
    # Import models so metadata is populated
    import app.models.user               # noqa: F401
    import app.models.loan_application   # noqa: F401
    import app.models.customer_engagement # noqa: F401
    if settings.ENVIRONMENT.lower() in {"development", "test"}:
        Base.metadata.create_all(bind=engine)
    logger.info("🗄️   Database tables ensured")

    # Seed admin account
    try:
        from app.database.base import SessionLocal
        from app.services.auth_service import AuthService
        db = SessionLocal()
        try:
            if settings.ENABLE_ADMIN_BOOTSTRAP and settings.ENVIRONMENT.lower() in {"development", "test"}:
                AuthService(db).ensure_admin_exists()
        finally:
            db.close()
    except Exception as exc:
        logger.warning("Admin seed skipped: %s", exc)

    yield

    # ── Shutdown ─────────────────────────────────────────────────────────────
    logger.info("🛑  %s shutting down", settings.APP_NAME)


# ─── App factory ──────────────────────────────────────────────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Private lending API for DBDA Enterprises LLC "
        "Provides JWT auth, customer portal, and loan application management."
    ),
    docs_url="/docs"    if settings.DEBUG else None,
    redoc_url="/redoc"  if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
    lifespan=lifespan,
)

# ─── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Request logging ──────────────────────────────────────────────────────────
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(AuthRateLimitMiddleware)
app.add_middleware(BankingSafetyMiddleware)

# ─── Exception handlers ───────────────────────────────────────────────────────
app.add_exception_handler(StarletteHTTPException, http_exception_handler)            # type: ignore[arg-type]
app.add_exception_handler(RequestValidationError, validation_exception_handler)       # type: ignore[arg-type]
app.add_exception_handler(Exception, unhandled_exception_handler)                     # type: ignore[arg-type]

# ─── Routers ──────────────────────────────────────────────────────────────────
app.include_router(api_router)

# ─── Root ─────────────────────────────────────────────────────────────────────
@app.get("/", include_in_schema=False)
def root():
    return {"message": f"Welcome to {settings.APP_NAME} API", "banking_mode": "demonstration", "financial_execution_enabled": False}
