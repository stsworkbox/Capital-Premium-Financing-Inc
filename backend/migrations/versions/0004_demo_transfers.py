"""Add atomic, internal demonstration transfers.

Revision ID: 0004_demo_transfers
Revises: 0003_customer_engagement

This migration is additive: it creates transfer records and links future
ledger entries to them. It does not change users, accounts, balances, or any
existing ledger entries.
"""
from alembic import op
import sqlalchemy as sa


revision = "0004_demo_transfers"
down_revision = "0003_customer_engagement"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    # PostgreSQL uses a native enum for the existing ledger type. SQLite uses a
    # VARCHAR representation, so it needs no DDL alteration. Values are added
    # before the application can write transfer entries.
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TYPE ledgerentrytype ADD VALUE IF NOT EXISTS 'transfer_debit'")
        op.execute("ALTER TYPE ledgerentrytype ADD VALUE IF NOT EXISTS 'transfer_credit'")

    op.create_table(
        "demo_transfers",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("sender_account_id", sa.String(36), sa.ForeignKey("demo_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("recipient_account_id", sa.String(36), sa.ForeignKey("demo_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("reference", sa.String(32), nullable=False),
        sa.Column("idempotency_key", sa.String(64), nullable=False),
        sa.Column("amount", sa.Numeric(18, 2), nullable=False),
        sa.Column("description", sa.String(500), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="ck_demo_transfers_amount_positive"),
        sa.CheckConstraint("sender_account_id <> recipient_account_id", name="ck_demo_transfers_distinct_accounts"),
        sa.UniqueConstraint("reference"),
        sa.UniqueConstraint("idempotency_key"),
    )
    op.create_index("ix_demo_transfers_sender_account_id", "demo_transfers", ["sender_account_id"])
    op.create_index("ix_demo_transfers_recipient_account_id", "demo_transfers", ["recipient_account_id"])
    op.create_index("ix_demo_transfers_reference", "demo_transfers", ["reference"])

    op.add_column("demo_ledger_entries", sa.Column("transfer_id", sa.String(36), nullable=True))
    if bind.dialect.name != "sqlite":
        op.create_foreign_key(
            "fk_demo_ledger_entries_transfer_id", "demo_ledger_entries", "demo_transfers",
            ["transfer_id"], ["id"], ondelete="RESTRICT",
        )
    op.create_index("ix_demo_ledger_entries_transfer_id", "demo_ledger_entries", ["transfer_id"])


def downgrade() -> None:
    bind = op.get_bind()
    op.drop_index("ix_demo_ledger_entries_transfer_id", table_name="demo_ledger_entries")
    if bind.dialect.name != "sqlite":
        op.drop_constraint("fk_demo_ledger_entries_transfer_id", "demo_ledger_entries", type_="foreignkey")
    op.drop_column("demo_ledger_entries", "transfer_id")
    op.drop_table("demo_transfers")
    # PostgreSQL enum labels cannot be removed safely in place. The two unused
    # labels are harmless after downgrade and retaining them avoids a destructive
    # enum/table rewrite on a production ledger.
