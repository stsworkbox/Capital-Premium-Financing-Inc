"""Add customer non-monetary credit requests with administrator approval.

Revision ID: 0005_demo_deposit_requests
Revises: 0004_demo_transfers

This additive migration creates a request record only. It does not modify
existing accounts, balances, transfers, credits, users, or ledger entries.
"""
from alembic import op
import sqlalchemy as sa


revision = "0005_demo_deposit_requests"
down_revision = "0004_demo_transfers"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "demo_deposit_requests",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("account_id", sa.String(36), sa.ForeignKey("demo_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("requester_id", sa.String(36), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("reference", sa.String(32), nullable=False),
        sa.Column("idempotency_key", sa.String(64), nullable=False),
        sa.Column("amount", sa.Numeric(18, 2), nullable=False),
        sa.Column("description", sa.String(500), nullable=True),
        sa.Column("status", sa.String(16), nullable=False, server_default="pending"),
        sa.Column("reviewed_by_administrator_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("rejection_reason", sa.String(500), nullable=True),
        sa.Column("credit_id", sa.String(36), sa.ForeignKey("demo_credits.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="ck_demo_deposit_requests_amount_positive"),
        sa.CheckConstraint("status IN ('pending', 'approved', 'rejected')", name="ck_demo_deposit_requests_status"),
        sa.UniqueConstraint("reference"), sa.UniqueConstraint("idempotency_key"), sa.UniqueConstraint("credit_id"),
    )
    op.create_index("ix_demo_deposit_requests_account_id", "demo_deposit_requests", ["account_id"])
    op.create_index("ix_demo_deposit_requests_requester_id", "demo_deposit_requests", ["requester_id"])
    op.create_index("ix_demo_deposit_requests_reference", "demo_deposit_requests", ["reference"])
    op.create_index("ix_demo_deposit_requests_status", "demo_deposit_requests", ["status"])


def downgrade() -> None:
    op.drop_table("demo_deposit_requests")
