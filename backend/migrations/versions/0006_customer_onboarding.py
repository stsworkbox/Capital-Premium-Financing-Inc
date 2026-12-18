"""Add isolated non-financial customer onboarding records.

This is additive: no existing user, account, ledger, or deposit-request data is
modified. Sample documents are metadata plus private storage keys; they are not
public URLs and no identity numbers are stored.
"""
from alembic import op
import sqlalchemy as sa

revision = "0006_customer_onboarding"
down_revision = "0005_demo_deposit_requests"
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.create_table("customer_onboarding_profiles",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("middle_name", sa.String(100)), sa.Column("date_of_birth", sa.String(10), nullable=False),
        sa.Column("residence_country", sa.String(100), nullable=False), sa.Column("nationality", sa.String(100)),
        sa.Column("address_line1", sa.String(200), nullable=False), sa.Column("city", sa.String(100), nullable=False),
        sa.Column("state_region", sa.String(100), nullable=False), sa.Column("postal_code", sa.String(24), nullable=False), sa.Column("address_country", sa.String(100), nullable=False),
        sa.Column("employment_status", sa.String(64), nullable=False), sa.Column("occupation", sa.String(100), nullable=False), sa.Column("employer_name", sa.String(150)), sa.Column("monthly_income_range", sa.String(64), nullable=False), sa.Column("income_source_category", sa.String(100), nullable=False),
        sa.Column("preferred_account_type", sa.String(64), nullable=False, server_default="everyday"), sa.Column("display_currency", sa.String(3), nullable=False, server_default="USD"), sa.Column("email_notifications", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("onboarding_status", sa.String(32), nullable=False, server_default="document_required"), sa.Column("sample_document_status", sa.String(32), nullable=False, server_default="not_submitted"),
        sa.Column("terms_accepted_at", sa.DateTime(timezone=True), nullable=False), sa.Column("privacy_accepted_at", sa.DateTime(timezone=True), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()), sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_customer_onboarding_profiles_user_id", "customer_onboarding_profiles", ["user_id"])
    op.create_table("onboarding_sample_documents",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("profile_id", sa.String(36), sa.ForeignKey("customer_onboarding_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("document_type", sa.String(64), nullable=False), sa.Column("storage_key", sa.String(128), nullable=False, unique=True), sa.Column("original_name", sa.String(255), nullable=False), sa.Column("content_type", sa.String(80), nullable=False), sa.Column("size_bytes", sa.Integer(), nullable=False), sa.Column("status", sa.String(32), nullable=False, server_default="sample_received"), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_onboarding_sample_documents_user_id", "onboarding_sample_documents", ["user_id"])
    op.create_index("ix_onboarding_sample_documents_profile_id", "onboarding_sample_documents", ["profile_id"])
    op.create_table("onboarding_audit_events",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("action", sa.String(80), nullable=False), sa.Column("context", sa.JSON(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_onboarding_audit_events_user_id", "onboarding_audit_events", ["user_id"])

def downgrade() -> None:
    op.drop_table("onboarding_audit_events")
    op.drop_table("onboarding_sample_documents")
    op.drop_table("customer_onboarding_profiles")
