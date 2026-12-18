"""initial schema

Revision ID: 0001
Revises:
Create Date: 2026-07-28 00:00:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id",                    sa.String(36),  primary_key=True),
        sa.Column("email",                 sa.String(255), nullable=False),
        sa.Column("password_hash",         sa.String(255), nullable=False),
        sa.Column("first_name",            sa.String(100), nullable=False),
        sa.Column("last_name",             sa.String(100), nullable=False),
        sa.Column("phone",                 sa.String(30),  nullable=True),
        sa.Column("role",                  sa.String(20),  nullable=False, server_default="customer"),
        sa.Column("email_verified",        sa.Boolean(),   nullable=False, server_default=sa.false()),
        sa.Column("is_active",             sa.Boolean(),   nullable=False, server_default=sa.true()),
        sa.Column("is_superuser",          sa.Boolean(),   nullable=False, server_default=sa.false()),
        sa.Column("refresh_token",         sa.Text(),      nullable=True),
        sa.Column("password_reset_token",  sa.Text(),      nullable=True),
        sa.Column("email_verification_token", sa.String(255), nullable=True),
        sa.Column("created_at",            sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at",            sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_users_id",    "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "loan_applications",
        sa.Column("id",           sa.String(36),  primary_key=True),
        sa.Column("reference",    sa.String(30),  nullable=False),
        sa.Column("user_id",      sa.String(36),  sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status",       sa.String(30),  nullable=False, server_default="draft"),
        sa.Column("loan_category",sa.String(50),  nullable=True),
        # Personal
        sa.Column("first_name",   sa.String(100), nullable=True),
        sa.Column("last_name",    sa.String(100), nullable=True),
        sa.Column("middle_name",  sa.String(100), nullable=True),
        sa.Column("date_of_birth",sa.String(20),  nullable=True),
        sa.Column("gender",       sa.String(50),  nullable=True),
        sa.Column("marital_status",sa.String(50), nullable=True),
        sa.Column("nationality",  sa.String(100), nullable=True),
        sa.Column("ssn_hash",     sa.String(255), nullable=True),
        # Address
        sa.Column("address_line1",sa.String(255), nullable=True),
        sa.Column("address_line2",sa.String(255), nullable=True),
        sa.Column("city",         sa.String(100), nullable=True),
        sa.Column("state",        sa.String(100), nullable=True),
        sa.Column("zip_code",     sa.String(20),  nullable=True),
        sa.Column("length_of_stay",sa.String(50), nullable=True),
        sa.Column("home_ownership",sa.String(50), nullable=True),
        # Employment
        sa.Column("employer_name",    sa.String(200), nullable=True),
        sa.Column("occupation",       sa.String(200), nullable=True),
        sa.Column("employment_type",  sa.String(50),  nullable=True),
        sa.Column("employment_length",sa.String(50),  nullable=True),
        sa.Column("employer_address", sa.String(255), nullable=True),
        sa.Column("employer_phone",   sa.String(30),  nullable=True),
        # Income
        sa.Column("monthly_gross_income",  sa.String(30), nullable=True),
        sa.Column("secondary_income",      sa.String(30), nullable=True),
        sa.Column("annual_income",         sa.String(30), nullable=True),
        sa.Column("income_source",         sa.String(50), nullable=True),
        sa.Column("pay_frequency",         sa.String(50), nullable=True),
        sa.Column("pay_schedule",          sa.String(50), nullable=True),
        sa.Column("next_pay_date",         sa.String(20), nullable=True),
        sa.Column("income_direct_deposit", sa.Boolean(),  nullable=True),
        # Loan details
        sa.Column("loan_amount",           sa.String(30),  nullable=True),
        sa.Column("loan_purpose",          sa.String(100), nullable=True),
        sa.Column("repayment_term",        sa.String(10),  nullable=True),
        sa.Column("preferred_payment_date",sa.String(10),  nullable=True),
        sa.Column("applied_before",        sa.Boolean(),   nullable=True),
        sa.Column("additional_notes",      sa.Text(),      nullable=True),
        # Banking
        sa.Column("bank_name",               sa.String(200), nullable=True),
        sa.Column("account_holder",          sa.String(200), nullable=True),
        sa.Column("account_number_last4",    sa.String(4),   nullable=True),
        sa.Column("account_type",            sa.String(50),  nullable=True),
        sa.Column("routing_number_hash",     sa.String(255), nullable=True),
        sa.Column("banking_direct_deposit",  sa.Boolean(),   nullable=True),
        sa.Column("banking_since",           sa.String(20),  nullable=True),
        sa.Column("preferred_payment_method",sa.String(50),  nullable=True),
        # JSON blobs
        sa.Column("references_data",    sa.JSON(), nullable=True),
        # Identity
        sa.Column("id_type",          sa.String(50),  nullable=True),
        sa.Column("id_number_hash",   sa.String(255), nullable=True),
        sa.Column("id_issue_date",    sa.String(20),  nullable=True),
        sa.Column("id_expiry_date",   sa.String(20),  nullable=True),
        sa.Column("id_country_issue", sa.String(100), nullable=True),
        sa.Column("consents",         sa.JSON(),      nullable=True),
        sa.Column("esig_name",        sa.String(200), nullable=True),
        sa.Column("esig_date",        sa.String(20),  nullable=True),
        # Documents & agreements
        sa.Column("documents_metadata", sa.JSON(),      nullable=True),
        sa.Column("agreements",          sa.JSON(),      nullable=True),
        sa.Column("final_esig_name",     sa.String(200), nullable=True),
        sa.Column("final_esig_date",     sa.String(20),  nullable=True),
        # Workflow
        sa.Column("submitted_at",  sa.DateTime(timezone=True), nullable=True),
        sa.Column("reviewed_at",   sa.DateTime(timezone=True), nullable=True),
        sa.Column("decided_at",    sa.DateTime(timezone=True), nullable=True),
        sa.Column("funded_at",     sa.DateTime(timezone=True), nullable=True),
        sa.Column("admin_notes",   sa.Text(), nullable=True),
        sa.Column("decline_reason",sa.Text(), nullable=True),
        # Timestamps
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_loan_applications_id",        "loan_applications", ["id"])
    op.create_index("ix_loan_applications_reference", "loan_applications", ["reference"], unique=True)
    op.create_index("ix_loan_applications_user_id",   "loan_applications", ["user_id"])
    op.create_index("ix_loan_applications_status",    "loan_applications", ["status"])


def downgrade() -> None:
    op.drop_table("loan_applications")
    op.drop_table("users")
