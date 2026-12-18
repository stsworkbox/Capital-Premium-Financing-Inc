"""Test configuration: redirect every test to an isolated SQLite database.

The development database (capital_premium.db) holds 500+ real demo records from
previous sessions.  Running integration tests against it causes two problems:

1. SQLite WAL-mode write lock contention when a TestClient holds an open
   transaction while a second user registration attempt begins in the same
   test, observed as ``sqlite3.OperationalError: database is locked``.

2. Test assertions about row counts can fail because pre-existing data
   satisfies (or violates) expectations.

Fix: before any app module is imported we override DATABASE_URL in the
environment.  pydantic-settings reads environment variables *before* the
.env file, so the override wins.  We then rebuild the SQLAlchemy engine and
SessionLocal in ``app.database.base`` to point at the test file, apply all
Alembic migrations, and clean up after the session.
"""
from __future__ import annotations

import os
import subprocess
import sys
import uuid
import pytest

# ── 1. Patch DATABASE_URL before any app import ───────────────────────────────
# pydantic-settings v2 reads env vars *before* .env file by default
# (env_file priority is lower than actual env variables).
_TEST_DB_FILENAME = f"test_session_{uuid.uuid4().hex[:8]}.db"
_BACKEND_DIR = os.path.dirname(os.path.dirname(__file__))
_TEST_DB_FILE = os.path.join(_BACKEND_DIR, _TEST_DB_FILENAME)
_TEST_DB_URL = f"sqlite:///{_TEST_DB_FILE}"

os.environ["DATABASE_URL"] = _TEST_DB_URL
os.environ["ENVIRONMENT"] = "test"
os.environ["ENABLE_ADMIN_BOOTSTRAP"] = "false"


# ── 2. Session fixture: apply migrations and patch engine/session ─────────────

@pytest.fixture(scope="session", autouse=True)
def _test_database():  # type: ignore[return]
    """
    1. Run ``alembic upgrade head`` against the isolated test DB.
    2. Patch ``app.database.base.engine`` and ``SessionLocal`` so that the
       already-imported module uses the test database connection.
    3. Yield (all tests run).
    4. Remove the test database file.
    """
    # Step 1: apply all migrations
    result = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=_BACKEND_DIR,
        capture_output=True,
        text=True,
        timeout=120,
        env={**os.environ},  # includes the DATABASE_URL override
    )
    if result.returncode != 0:
        pytest.fail(
            f"Alembic migration failed on test database.\n"
            f"STDOUT:\n{result.stdout}\n"
            f"STDERR:\n{result.stderr}"
        )

    # Step 2: rebuild engine and SessionLocal in the already-imported module
    # This is necessary because app.database.base may have been imported
    # before our env patch took effect (pytest plugin loading order).
    import sqlalchemy
    from sqlalchemy.orm import sessionmaker
    import app.database.base as db_base

    test_engine = sqlalchemy.create_engine(
        _TEST_DB_URL,
        connect_args={"check_same_thread": False, "timeout": 30},
        pool_pre_ping=True,
    )
    test_session_local = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    # Patch module-level objects so all app code uses the test engine
    original_engine = db_base.engine
    original_session_local = db_base.SessionLocal
    db_base.engine = test_engine
    db_base.SessionLocal = test_session_local

    # Patch the settings object so config-aware code sees the test URL
    from app.core.config import settings as _settings
    original_db_url = _settings.DATABASE_URL
    object.__setattr__(_settings, "DATABASE_URL", _TEST_DB_URL)

    yield

    # Step 3: restore originals (not strictly needed but keeps things clean)
    db_base.engine = original_engine
    db_base.SessionLocal = original_session_local
    object.__setattr__(_settings, "DATABASE_URL", original_db_url)
    test_engine.dispose()

    # Step 4: remove the test database file
    for path in [_TEST_DB_FILE, _TEST_DB_FILE + "-wal", _TEST_DB_FILE + "-shm"]:
        try:
            if os.path.exists(path):
                os.remove(path)
        except OSError:
            pass
