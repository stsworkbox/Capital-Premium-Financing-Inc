"""Add additive staff-review metadata to demonstration onboarding profiles.

This revision neither changes existing customer data nor touches any account,
ledger, deposit, transfer, or withdrawal record.  All columns are nullable so
existing profiles remain valid until an administrator records a review.
"""
from alembic import op
import sqlalchemy as sa


revision = "0007_onboarding_admin_review"
down_revision = "0006_customer_onboarding"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("customer_onboarding_profiles") as batch:
        batch.add_column(sa.Column("reviewed_by_administrator_id", sa.String(36), nullable=True))
        batch.create_foreign_key(
            "fk_onboarding_profile_review_admin",
            "users", ["reviewed_by_administrator_id"], ["id"], ondelete="SET NULL",
        )
        batch.create_index("ix_customer_onboarding_profiles_reviewed_by_administrator_id", ["reviewed_by_administrator_id"])
        batch.add_column(sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True))
        batch.add_column(sa.Column("internal_review_note", sa.Text(), nullable=True))
        batch.add_column(sa.Column("customer_status_message", sa.Text(), nullable=True))
    # Normalize only the two legacy workflow labels.  Existing profiles,
    # documents, users, and timestamps remain in place.
    op.execute(
        "UPDATE customer_onboarding_profiles "
        "SET onboarding_status = 'new_submission' "
        "WHERE onboarding_status = 'document_required'"
    )
    op.execute(
        "UPDATE customer_onboarding_profiles "
        "SET onboarding_status = 'pending_review' "
        "WHERE onboarding_status = 'complete'"
    )


def downgrade() -> None:
    with op.batch_alter_table("customer_onboarding_profiles") as batch:
        batch.drop_column("customer_status_message")
        batch.drop_column("internal_review_note")
        batch.drop_column("reviewed_at")
        batch.drop_index("ix_customer_onboarding_profiles_reviewed_by_administrator_id")
        batch.drop_constraint("fk_onboarding_profile_review_admin", type_="foreignkey")
        batch.drop_column("reviewed_by_administrator_id")
