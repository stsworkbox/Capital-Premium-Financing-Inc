"""
Seed the database with:
  - 1 admin account
  - 1 sample customer
  - 1 sample loan application (draft)
Run:  python seed.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))

from app.database.base import engine, Base, SessionLocal
import app.models.user              # noqa: F401
import app.models.loan_application  # noqa: F401

from app.models.user import UserRole
from app.repositories.user_repository import UserRepository
from app.repositories.loan_application_repository import LoanApplicationRepository
from app.security.hashing import hash_password
from app.core.config import settings

Base.metadata.create_all(bind=engine)

db = SessionLocal()
user_repo = UserRepository(db)
loan_repo = LoanApplicationRepository(db)

# ── Admin ─────────────────────────────────────────────────────────────────────
if not settings.ADMIN_EMAIL or not settings.ADMIN_PASSWORD:
    raise RuntimeError("ADMIN_EMAIL and ADMIN_PASSWORD must be configured before seeding an admin account.")

if not user_repo.email_exists(settings.ADMIN_EMAIL):
    admin = user_repo.create(
        email=settings.ADMIN_EMAIL,
        password_hash=hash_password(settings.ADMIN_PASSWORD),
        first_name="Admin",
        last_name="Capital",
        role=UserRole.admin,
    )
    print(f"✓ Admin created: {admin.email}")
else:
    print("  Admin already exists.")

# ── Sample customer ───────────────────────────────────────────────────────────
if not user_repo.email_exists("john.doe@example.com"):
    customer = user_repo.create(
        email="john.doe@example.com",
        password_hash=hash_password("Customer@2024!"),
        first_name="John",
        last_name="Doe",
        phone="+1 (555) 000-1234",
    )
    print(f"[OK] Customer created: {customer.email}")

    # ── Sample loan application ───────────────────────────────────────────────
    app_obj = loan_repo.create(user_id=customer.id)
    loan_repo.save_draft_from_wizard(app_obj, {
        "step1": {"loan_category": "personal"},
        "step2": {
            "first_name": "John", "last_name": "Doe",
            "date_of_birth": "1985-06-15", "gender": "male",
            "marital_status": "single", "nationality": "American",
        },
        "step3": {
            "address_line1": "123 Main Street", "city": "New York",
            "state": "New York", "zip_code": "10001",
            "length_of_stay": "3_to_5", "home_ownership": "rent",
        },
        "step6": {
            "loan_category": "personal", "loan_amount": "25000",
            "loan_purpose": "debt_consolidation", "repayment_term": "60",
        },
    })
    print(f"[OK] Sample application created: {app_obj.reference}")
else:
    print("  Sample customer already exists.")

db.close()
print("\n[OK] Seed complete.")
