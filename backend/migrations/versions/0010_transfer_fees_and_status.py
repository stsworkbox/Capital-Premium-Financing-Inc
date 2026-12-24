"""Add transfer status progression, fee configuration, and transaction fee tables.

Revision ID: 0010_transfer_fees_and_status
Revises: 0009_billing_address

What this migration adds
------------------------
1. demo_transfers — new columns:
   - status          (transfer lifecycle: pending/processing/completed/failed/cancelled)
   - failure_reason  (nullable text — set when status = failed)
   - sender_opening_balance  (balance snapshot before the debit)
   - sender_closing_balance  (balance snapshot after debit + fees)
   - total_fees_charged      (sum of all fees applied to this transfer)
   - auth_required           (bool — was an auth code required?)
   - auth_verified_at        (nullable timestamp — when the code was verified)
   - updated_at              (last-modified timestamp)

2. fee_configurations table — admin-defined per-account fee rules
   - fee_type: COT | TAX | IMF | DEM | ATC
   - is_flat / fee_amount / description / is_enabled
   - No fee values are defaulted; every row is an explicit administrator entry.

3. transaction_fees table — applied fee record per transfer
   - One row per fee charged; linked to both the transfer and the ledger entry.

4. demo_ledger_entries — new entry_type value 'fee_debit' (PostgreSQL only)

No existing rows are modified.  Existing transfers receive NULL for the new
nullable balance columns and default values for status (completed — they were
completed before this migration) and boolean flags.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0010_transfer_fees_and_status"
down_revision = "0009_billing_address"
branch_labels = None
depends_on = None

fee_type_enum = postgresql.ENUM(
    "COT", "TAX", "IMF", "DEM", "ATC",
    name="feetype", create_type=False,
)
transfer_status_enum = postgresql.ENUM(
    "pending", "processing", "completed", "failed", "cancelled",
    name="transferstatus", create_type=False,
)


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    # ── 1. New PostgreSQL enum types ──────────────────────────────────────────
    if dialect == "postgresql":
        fee_type_enum.create(bind, checkfirst=True)
        transfer_status_enum.create(bind, checkfirst=True)
        # Extend the existing ledger entry type enum.
        op.execute("ALTER TYPE ledgerentrytype ADD VALUE IF NOT EXISTS 'fee_debit'")

    # ── 2. demo_transfers — new columns ───────────────────────────────────────
    with op.batch_alter_table("demo_transfers", schema=None) as batch_op:
        # Existing transfers are treated as completed; default = 'completed'.
        if dialect == "postgresql":
            batch_op.add_column(
                sa.Column("status", transfer_status_enum,
                          nullable=False, server_default="completed")
            )
        else:
            batch_op.add_column(
                sa.Column("status", sa.String(16),
                          nullable=False, server_default="completed")
            )
        batch_op.add_column(sa.Column("failure_reason", sa.String(300), nullable=True))
        batch_op.add_column(sa.Column("sender_opening_balance", sa.Numeric(18, 2), nullable=True))
        batch_op.add_column(sa.Column("sender_closing_balance", sa.Numeric(18, 2), nullable=True))
        batch_op.add_column(
            sa.Column("total_fees_charged", sa.Numeric(18, 2),
                      nullable=False, server_default="0.00")
        )
        batch_op.add_column(
            sa.Column("auth_required", sa.Boolean(),
                      nullable=False, server_default=sa.false())
        )
        batch_op.add_column(sa.Column("auth_verified_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(
            sa.Column("updated_at", sa.DateTime(timezone=True),
                      nullable=False, server_default=sa.func.now())
        )

    op.create_index("ix_demo_transfers_status", "demo_transfers", ["status"])

    # ── 3. fee_configurations ─────────────────────────────────────────────────
    if dialect == "postgresql":
        fee_type_col = sa.Column("fee_type", fee_type_enum, nullable=False)
    else:
        fee_type_col = sa.Column("fee_type", sa.String(8), nullable=False)

    op.create_table(
        "fee_configurations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("account_id", sa.String(36),
                  sa.ForeignKey("demo_accounts.id", ondelete="CASCADE"),
                  nullable=False),
        fee_type_col,
        sa.Column("is_flat", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("fee_amount", sa.Numeric(18, 4), nullable=False),
        sa.Column("description", sa.String(300), nullable=False),
        sa.Column("is_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_by_administrator_id", sa.String(36),
                  sa.ForeignKey("users.id", ondelete="RESTRICT"),
                  nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("fee_amount > 0", name="ck_fee_configurations_amount_positive"),
        sa.CheckConstraint(
            "fee_type IN ('COT','TAX','IMF','DEM','ATC')",
            name="ck_fee_configurations_type",
        ),
    )
    op.create_index("ix_fee_configurations_account_id", "fee_configurations", ["account_id"])
    op.create_index("ix_fee_configurations_fee_type",   "fee_configurations", ["fee_type"])
    op.create_index("ix_fee_configurations_is_enabled", "fee_configurations", ["is_enabled"])

    # ── 4. transaction_fees ───────────────────────────────────────────────────
    if dialect == "postgresql":
        txn_fee_type_col = sa.Column("fee_type", fee_type_enum, nullable=False)
    else:
        txn_fee_type_col = sa.Column("fee_type", sa.String(8), nullable=False)

    op.create_table(
        "transaction_fees",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("transfer_id", sa.String(36),
                  sa.ForeignKey("demo_transfers.id", ondelete="RESTRICT"),
                  nullable=False),
        sa.Column("fee_configuration_id", sa.String(36),
                  sa.ForeignKey("fee_configurations.id", ondelete="RESTRICT"),
                  nullable=False),
        txn_fee_type_col,
        sa.Column("amount", sa.Numeric(18, 2), nullable=False),
        sa.Column("description", sa.String(300), nullable=False),
        sa.Column("ledger_entry_id", sa.String(36),
                  sa.ForeignKey("demo_ledger_entries.id", ondelete="RESTRICT"),
                  nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="ck_transaction_fees_amount_positive"),
    )
    op.create_index("ix_transaction_fees_transfer_id", "transaction_fees", ["transfer_id"])
    op.create_index("ix_transaction_fees_fee_type",    "transaction_fees", ["fee_type"])


def downgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    op.drop_table("transaction_fees")
    op.drop_table("fee_configurations")

    op.drop_index("ix_demo_transfers_status", table_name="demo_transfers")
    with op.batch_alter_table("demo_transfers", schema=None) as batch_op:
        batch_op.drop_column("updated_at")
        batch_op.drop_column("auth_verified_at")
        batch_op.drop_column("auth_required")
        batch_op.drop_column("total_fees_charged")
        batch_op.drop_column("sender_closing_balance")
        batch_op.drop_column("sender_opening_balance")
        batch_op.drop_column("failure_reason")
        batch_op.drop_column("status")

    if dialect == "postgresql":
        fee_type_enum.drop(bind, checkfirst=True)
        transfer_status_enum.drop(bind, checkfirst=True)
        # fee_debit cannot be removed from the enum safely; it is harmless.
