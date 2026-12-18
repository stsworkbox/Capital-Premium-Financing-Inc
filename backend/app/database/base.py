"""
Database engine, session factory, and declarative base.
Supports SQLite (development) and PostgreSQL (production).
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.core.config import settings

# ─── Engine ───────────────────────────────────────────────────────────────────
def _make_engine():
    url = settings.DATABASE_URL
    kwargs: dict = {"pool_pre_ping": True}
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
    else:
        kwargs["pool_size"] = 10
        kwargs["max_overflow"] = 20
    return create_engine(url, **kwargs)


engine = _make_engine()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# ─── Declarative base ─────────────────────────────────────────────────────────
class Base(DeclarativeBase):
    pass


# Import models so Alembic autogenerate detects them
import app.models.user              # noqa: F401, E402
import app.models.loan_application  # noqa: F401, E402
import app.models.demo_banking       # noqa: F401, E402
import app.models.customer_engagement # noqa: F401, E402
import app.models.onboarding          # noqa: F401, E402


# ─── Dependency ───────────────────────────────────────────────────────────────
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
