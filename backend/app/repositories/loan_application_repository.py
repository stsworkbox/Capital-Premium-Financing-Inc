"""
Loan Application repository — all database access for LoanApplication entities.
"""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Sequence
from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_
from app.models.loan_application import LoanApplication, ApplicationStatus


def _now() -> datetime:
    return datetime.now(timezone.utc)


class LoanApplicationRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    # ── Create ────────────────────────────────────────────────────────────────
    def create(self, *, user_id: str) -> LoanApplication:
        app = LoanApplication(user_id=user_id)
        self.db.add(app)
        self.db.commit()
        self.db.refresh(app)
        return app

    # ── Read ──────────────────────────────────────────────────────────────────
    def get_by_id(self, app_id: str) -> LoanApplication | None:
        return self.db.get(LoanApplication, app_id)

    def get_by_reference(self, reference: str) -> LoanApplication | None:
        stmt = select(LoanApplication).where(LoanApplication.reference == reference)
        return self.db.execute(stmt).scalar_one_or_none()

    def get_by_id_and_user(self, app_id: str, user_id: str) -> LoanApplication | None:
        stmt = select(LoanApplication).where(
            LoanApplication.id == app_id,
            LoanApplication.user_id == user_id,
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def list_by_user(
        self,
        user_id: str,
        *,
        skip: int = 0,
        limit: int = 20,
        status: ApplicationStatus | None = None,
    ) -> Sequence[LoanApplication]:
        stmt = select(LoanApplication).where(LoanApplication.user_id == user_id)
        if status is not None:
            stmt = stmt.where(LoanApplication.status == status)
        stmt = stmt.offset(skip).limit(limit).order_by(LoanApplication.updated_at.desc())
        return self.db.execute(stmt).scalars().all()

    def count_by_user(self, user_id: str) -> int:
        stmt = select(func.count(LoanApplication.id)).where(
            LoanApplication.user_id == user_id
        )
        return self.db.execute(stmt).scalar_one()

    def list_all(
        self,
        *,
        skip: int = 0,
        limit: int = 20,
        status: ApplicationStatus | None = None,
        loan_category: str | None = None,
    ) -> Sequence[LoanApplication]:
        stmt = select(LoanApplication)
        if status is not None:
            stmt = stmt.where(LoanApplication.status == status)
        if loan_category is not None:
            stmt = stmt.where(LoanApplication.loan_category == loan_category)
        stmt = stmt.offset(skip).limit(limit).order_by(LoanApplication.updated_at.desc())
        return self.db.execute(stmt).scalars().all()

    def count_all(self, *, status: ApplicationStatus | None = None) -> int:
        stmt = select(func.count(LoanApplication.id))
        if status is not None:
            stmt = stmt.where(LoanApplication.status == status)
        return self.db.execute(stmt).scalar_one()

    def search(self, query: str, *, skip: int = 0, limit: int = 20) -> Sequence[LoanApplication]:
        q = f"%{query}%"
        stmt = (
            select(LoanApplication)
            .where(
                or_(
                    LoanApplication.reference.ilike(q),
                    LoanApplication.first_name.ilike(q),
                    LoanApplication.last_name.ilike(q),
                )
            )
            .offset(skip)
            .limit(limit)
            .order_by(LoanApplication.updated_at.desc())
        )
        return self.db.execute(stmt).scalars().all()

    # ── Update helpers ────────────────────────────────────────────────────────
    def update_fields(self, app: LoanApplication, **fields) -> LoanApplication:
        for k, v in fields.items():
            if hasattr(app, k):
                setattr(app, k, v)
        self.db.commit()
        self.db.refresh(app)
        return app

    def set_status(
        self, app: LoanApplication, status: ApplicationStatus
    ) -> LoanApplication:
        app.status = status
        now = _now()
        if status == ApplicationStatus.submitted:
            app.submitted_at = now
        elif status in (ApplicationStatus.approved, ApplicationStatus.declined):
            app.decided_at = now
        elif status == ApplicationStatus.funded:
            app.funded_at = now
        self.db.commit()
        self.db.refresh(app)
        return app

    def save_draft_from_wizard(
        self, app: LoanApplication, steps: dict
    ) -> LoanApplication:
        """
        Map wizard step data (dict keyed step1–step11) onto model columns.
        Sensitive fields (ssn, account_number, routing_number, id_number)
        are hashed before storage; only last 4 of account_number is kept.
        """
        from app.security.hashing import hash_password

        def _get(d: dict | None, key: str):
            return d.get(key) if d else None

        s1 = steps.get("step1") or {}
        s2 = steps.get("step2") or {}
        s3 = steps.get("step3") or {}
        s4 = steps.get("step4") or {}
        s5 = steps.get("step5") or {}
        s6 = steps.get("step6") or {}
        s7 = steps.get("step7") or {}
        s8 = steps.get("step8") or {}
        s9 = steps.get("step9") or {}
        s10 = steps.get("step10") or {}
        s11 = steps.get("step11") or {}

        # Step 1
        if lc := s1.get("loan_category"):
            app.loan_category = lc

        # Step 2
        app.first_name     = s2.get("first_name") or app.first_name
        app.last_name      = s2.get("last_name")  or app.last_name
        app.middle_name    = s2.get("middle_name")
        app.date_of_birth  = s2.get("date_of_birth")
        app.gender         = s2.get("gender")
        app.marital_status = s2.get("marital_status")
        app.nationality    = s2.get("nationality")
        if ssn := s2.get("ssn"):
            app.ssn_hash = hash_password(ssn)

        # Step 3
        app.address_line1  = s3.get("address_line1")
        app.address_line2  = s3.get("address_line2")
        app.city           = s3.get("city")
        app.state          = s3.get("state")
        app.zip_code       = s3.get("zip_code")
        app.length_of_stay = s3.get("length_of_stay")
        app.home_ownership = s3.get("home_ownership")

        # Step 4
        app.employer_name     = s4.get("employer_name")
        app.occupation        = s4.get("occupation")
        app.employment_type   = s4.get("employment_type")
        app.employment_length = s4.get("employment_length")
        app.employer_address  = s4.get("employer_address")
        app.employer_phone    = s4.get("employer_phone")

        # Step 5
        app.monthly_gross_income  = s5.get("monthly_gross_income")
        app.secondary_income      = s5.get("secondary_income")
        app.annual_income         = s5.get("annual_income")
        app.income_source         = s5.get("income_source")
        app.pay_frequency         = s5.get("pay_frequency")
        app.pay_schedule          = s5.get("pay_schedule")
        app.next_pay_date         = s5.get("next_pay_date")
        if dd := s5.get("direct_deposit"):
            app.income_direct_deposit = dd == "yes"

        # Step 6
        app.loan_category           = s6.get("loan_category") or app.loan_category
        app.loan_amount             = s6.get("loan_amount")
        app.loan_purpose            = s6.get("loan_purpose")
        app.repayment_term          = s6.get("repayment_term")
        app.preferred_payment_date  = s6.get("preferred_payment_date")
        if ab := s6.get("applied_before"):
            app.applied_before = ab == "yes"
        app.additional_notes = s6.get("additional_notes")

        # Step 7
        app.bank_name                = s7.get("bank_name")
        app.account_holder           = s7.get("account_holder")
        app.account_type             = s7.get("account_type")
        app.banking_since            = s7.get("banking_since")
        app.preferred_payment_method = s7.get("preferred_payment_method")
        if dd7 := s7.get("direct_deposit"):
            app.banking_direct_deposit = dd7 == "yes"
        if acct := s7.get("account_number"):
            cleaned = "".join(c for c in acct if c.isdigit())
            app.account_number_last4 = cleaned[-4:] if len(cleaned) >= 4 else cleaned
        if rtn := s7.get("routing_number"):
            app.routing_number_hash = hash_password(rtn)

        # Step 8 — references stored as JSON
        app.references_data = {
            "reference1": s8.get("reference1", {}),
            "reference2": s8.get("reference2", {}),
        }

        # Step 9 — identity
        app.id_type         = s9.get("id_type")
        app.id_issue_date   = s9.get("issue_date")
        app.id_expiry_date  = s9.get("expiry_date")
        app.id_country_issue = s9.get("country_of_issue")
        app.esig_name       = s9.get("esig_full_name")
        app.esig_date       = s9.get("esig_date")
        if idn := s9.get("id_number"):
            app.id_number_hash = hash_password(idn)
        app.consents = {
            "confirm_correct":    s9.get("confirm_correct", False),
            "authorize_verify":   s9.get("authorize_verify", False),
            "consent_electronic": s9.get("consent_electronic", False),
        }

        # Step 10 — document metadata
        app.documents_metadata = {k: v for k, v in s10.items() if v}

        # Step 11 — agreements
        app.agreements = {
            "agree_terms":        s11.get("agree_terms", False),
            "agree_privacy":      s11.get("agree_privacy", False),
            "authorize_verify":   s11.get("authorize_verify", False),
            "consent_electronic": s11.get("consent_electronic", False),
        }
        app.final_esig_name = s11.get("esig_full_name")
        app.final_esig_date = s11.get("esig_date")

        self.db.commit()
        self.db.refresh(app)
        return app

    # ── Delete ────────────────────────────────────────────────────────────────
    def delete(self, app: LoanApplication) -> None:
        self.db.delete(app)
        self.db.commit()
