"""Add billing address fields to customer_onboarding_profiles.

Revision ID: 0009_billing_address
Revises: 0008_demo_account_type

All six billing address columns are nullable so existing profiles remain valid
without any backfill. A NULL billing_address_line1 means the customer has not
yet provided a billing address; the application should treat it as 'same as
residential address' or prompt the customer to supply one.

No existing data is modified.
"""
from alembic import op
import sqlalchemy as sa

revision = "0009_billing_address"
down_revision = "0008_demo_account_type"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("customer_onboarding_profiles", schema=None) as batch_op:
        batch_op.add_column(sa.Column("billing_address_line1", sa.String(200), nullable=True))
        batch_op.add_column(sa.Column("billing_address_line2", sa.String(200), nullable=True))
        batch_op.add_column(sa.Column("billing_city", sa.String(100), nullable=True))
        batch_op.add_column(sa.Column("billing_state_region", sa.String(100), nullable=True))
        batch_op.add_column(sa.Column("billing_postal_code", sa.String(24), nullable=True))
        batch_op.add_column(sa.Column("billing_country", sa.String(100), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("customer_onboarding_profiles", schema=None) as batch_op:
        batch_op.drop_column("billing_country")
        batch_op.drop_column("billing_postal_code")
        batch_op.drop_column("billing_state_region")
        batch_op.drop_column("billing_city")
        batch_op.drop_column("billing_address_line2")
        batch_op.drop_column("billing_address_line1")
