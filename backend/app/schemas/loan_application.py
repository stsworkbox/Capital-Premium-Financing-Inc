"""
Pydantic schemas for loan application CRUD.
All step data maps to the 12-step frontend wizard.
"""
from __future__ import annotations
from datetime import datetime
from typing import Any
from pydantic import BaseModel, field_validator
from app.models.loan_application import ApplicationStatus, LoanCategory


# ─── Step sub-models ──────────────────────────────────────────────────────────

class PersonalInfoIn(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    middle_name: str | None = None
    date_of_birth: str | None = None
    gender: str | None = None
    marital_status: str | None = None
    nationality: str | None = None
    ssn: str | None = None          # plaintext inbound; stored as hash


class AddressIn(BaseModel):
    address_line1: str | None = None
    address_line2: str | None = None
    city: str | None = None
    state: str | None = None
    zip_code: str | None = None
    length_of_stay: str | None = None
    home_ownership: str | None = None


class EmploymentIn(BaseModel):
    employer_name: str | None = None
    occupation: str | None = None
    employment_type: str | None = None
    employment_length: str | None = None
    employer_address: str | None = None
    employer_phone: str | None = None


class IncomeIn(BaseModel):
    monthly_gross_income: str | None = None
    secondary_income: str | None = None
    annual_income: str | None = None
    income_source: str | None = None
    pay_frequency: str | None = None
    pay_schedule: str | None = None
    next_pay_date: str | None = None
    direct_deposit: str | None = None


class LoanDetailsIn(BaseModel):
    loan_category: str | None = None
    loan_amount: str | None = None
    loan_purpose: str | None = None
    repayment_term: str | None = None
    preferred_payment_date: str | None = None
    applied_before: str | None = None
    additional_notes: str | None = None


class BankingIn(BaseModel):
    bank_name: str | None = None
    account_holder: str | None = None
    account_number: str | None = None   # only last 4 stored
    routing_number: str | None = None   # stored as hash
    account_type: str | None = None
    direct_deposit: str | None = None
    banking_since: str | None = None
    preferred_payment_method: str | None = None


class IdentityIn(BaseModel):
    id_type: str | None = None
    id_number: str | None = None        # stored as hash
    issue_date: str | None = None
    expiry_date: str | None = None
    country_of_issue: str | None = None
    nationality: str | None = None
    marital_status: str | None = None
    ssn_optional: str | None = None
    confirm_correct: bool = False
    authorize_verify: bool = False
    consent_electronic: bool = False
    esig_full_name: str | None = None
    esig_date: str | None = None


class AgreementsIn(BaseModel):
    agree_terms: bool = False
    agree_privacy: bool = False
    authorize_verify: bool = False
    consent_electronic: bool = False
    esig_full_name: str | None = None


# ─── Save-draft request ───────────────────────────────────────────────────────

class SaveDraftRequest(BaseModel):
    """Accepts the entire frontend wizard state as partial data."""
    step1: dict[str, Any] | None = None
    step2: dict[str, Any] | None = None
    step3: dict[str, Any] | None = None
    step4: dict[str, Any] | None = None
    step5: dict[str, Any] | None = None
    step6: dict[str, Any] | None = None
    step7: dict[str, Any] | None = None
    step8: dict[str, Any] | None = None
    step9: dict[str, Any] | None = None
    step10: dict[str, Any] | None = None
    step11: dict[str, Any] | None = None
    application_id: str | None = None   # if updating existing draft


# ─── Submit request ───────────────────────────────────────────────────────────

class SubmitRequest(BaseModel):
    application_id: str


# ─── Patch request ───────────────────────────────────────────────────────────

class PatchApplicationRequest(BaseModel):
    status: ApplicationStatus | None = None
    admin_notes: str | None = None
    decline_reason: str | None = None


# ─── Response ─────────────────────────────────────────────────────────────────

class ApplicationSummary(BaseModel):
    id: str
    reference: str
    user_id: str
    status: ApplicationStatus
    loan_category: str | None
    loan_amount: str | None
    first_name: str | None
    last_name: str | None
    created_at: datetime
    updated_at: datetime
    submitted_at: datetime | None

    model_config = {"from_attributes": True}


class ApplicationDetail(ApplicationSummary):
    # Address
    address_line1: str | None = None
    city: str | None = None
    state: str | None = None
    zip_code: str | None = None

    # Employment
    employer_name: str | None = None
    occupation: str | None = None
    employment_type: str | None = None

    # Income
    monthly_gross_income: str | None = None
    annual_income: str | None = None
    income_source: str | None = None

    # Loan
    loan_purpose: str | None = None
    repayment_term: str | None = None
    additional_notes: str | None = None

    # Banking
    bank_name: str | None = None
    account_holder: str | None = None
    account_number_last4: str | None = None
    account_type: str | None = None

    # Identity
    id_type: str | None = None
    id_country_issue: str | None = None
    id_expiry_date: str | None = None

    # JSON blobs
    references_data: dict | None = None
    consents: dict | None = None
    agreements: dict | None = None
    documents_metadata: dict | None = None

    # Admin
    admin_notes: str | None = None
    decline_reason: str | None = None
    decided_at: datetime | None = None
    funded_at: datetime | None = None

    model_config = {"from_attributes": True}


class UploadResponse(BaseModel):
    file_key: str
    original_name: str
    size: int
    content_type: str
    url: str
