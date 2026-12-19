from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

# All document types accepted by the upload endpoint.
# 'sample_identity' and 'sample_address' are kept for backward compatibility.
DOCUMENT_TYPES = {
    "passport",
    "drivers_licence_front",
    "drivers_licence_back",
    "government_id",
    "proof_of_address",
    "selfie",
    # legacy
    "sample_identity",
    "sample_address",
}


class OnboardingProfileCreate(BaseModel):
    middle_name: str | None = Field(default=None, max_length=100)
    date_of_birth: date
    residence_country: str = Field(min_length=2, max_length=100)
    nationality: str | None = Field(default=None, max_length=100)
    address_line1: str = Field(min_length=3, max_length=200)
    city: str = Field(min_length=2, max_length=100)
    state_region: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(min_length=2, max_length=24)
    address_country: str = Field(min_length=2, max_length=100)
    employment_status: str = Field(min_length=2, max_length=64)
    occupation: str = Field(min_length=2, max_length=100)
    employer_name: str | None = Field(default=None, max_length=150)
    monthly_income_range: str = Field(min_length=2, max_length=64)
    income_source_category: str = Field(min_length=2, max_length=100)
    preferred_account_type: Literal["everyday", "savings", "both"] = "everyday"
    display_currency: Literal["USD", "CAD", "EUR", "GBP"] = "USD"
    email_notifications: bool = True
    # Billing address — optional at registration; can be provided later.
    billing_address_line1: str | None = Field(default=None, max_length=200)
    billing_address_line2: str | None = Field(default=None, max_length=200)
    billing_city: str | None = Field(default=None, max_length=100)
    billing_state_region: str | None = Field(default=None, max_length=100)
    billing_postal_code: str | None = Field(default=None, max_length=24)
    billing_country: str | None = Field(default=None, max_length=100)
    accepted_terms: bool
    accepted_privacy: bool

    @field_validator("date_of_birth")
    @classmethod
    def adult_and_plausible(cls, value: date) -> date:
        today = date.today()
        years = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
        if years < 18 or years > 120:
            raise ValueError("Enter a valid date of birth for an adult account holder.")
        return value

    @field_validator("accepted_terms", "accepted_privacy")
    @classmethod
    def acceptance_required(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Acceptance is required to continue.")
        return value


class OnboardingProfileUpdate(BaseModel):
    address_line1: str | None = Field(default=None, min_length=3, max_length=200)
    city: str | None = Field(default=None, min_length=2, max_length=100)
    state_region: str | None = Field(default=None, min_length=2, max_length=100)
    postal_code: str | None = Field(default=None, min_length=2, max_length=24)
    address_country: str | None = Field(default=None, min_length=2, max_length=100)
    employment_status: str | None = Field(default=None, min_length=2, max_length=64)
    occupation: str | None = Field(default=None, min_length=2, max_length=100)
    employer_name: str | None = Field(default=None, max_length=150)
    monthly_income_range: str | None = Field(default=None, min_length=2, max_length=64)
    income_source_category: str | None = Field(default=None, min_length=2, max_length=100)
    preferred_account_type: Literal["everyday", "savings", "both"] | None = None
    display_currency: Literal["USD", "CAD", "EUR", "GBP"] | None = None
    email_notifications: bool | None = None
    billing_address_line1: str | None = Field(default=None, max_length=200)
    billing_address_line2: str | None = Field(default=None, max_length=200)
    billing_city: str | None = Field(default=None, max_length=100)
    billing_state_region: str | None = Field(default=None, max_length=100)
    billing_postal_code: str | None = Field(default=None, max_length=24)
    billing_country: str | None = Field(default=None, max_length=100)


class OnboardingDocumentResponse(BaseModel):
    id: str
    document_type: str
    original_name: str
    content_type: str
    size_bytes: int
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class OnboardingProfileResponse(BaseModel):
    middle_name: str | None
    date_of_birth: str
    residence_country: str
    nationality: str | None
    address_line1: str
    city: str
    state_region: str
    postal_code: str
    address_country: str
    employment_status: str
    occupation: str
    employer_name: str | None
    monthly_income_range: str
    income_source_category: str
    preferred_account_type: str
    display_currency: str
    email_notifications: bool
    onboarding_status: str
    sample_document_status: str
    customer_status_message: str | None
    billing_address_line1: str | None
    billing_address_line2: str | None
    billing_city: str | None
    billing_state_region: str | None
    billing_postal_code: str | None
    billing_country: str | None
    documents: list[OnboardingDocumentResponse]
    updated_at: datetime


OnboardingReviewStatus = Literal[
    "new_submission", "pending_review", "information_required", "under_review",
    "approved_for_demonstration", "rejected",
]


class OnboardingReviewUpdate(BaseModel):
    onboarding_status: OnboardingReviewStatus
    customer_status_message: str | None = Field(default=None, max_length=500)
    internal_review_note: str | None = Field(default=None, max_length=2000)


class AdminOnboardingCustomerResponse(BaseModel):
    user_id: str
    email: str
    first_name: str
    last_name: str
    phone: str | None
    profile: OnboardingProfileResponse
    reviewed_by_administrator_id: str | None
    reviewed_at: datetime | None
    internal_review_note: str | None
    created_at: datetime
    updated_at: datetime
