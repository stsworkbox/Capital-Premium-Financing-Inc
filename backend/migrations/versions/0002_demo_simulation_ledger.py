"""Add database-backed demonstration accounts, ledger, and withdrawal workflow.

Revision ID: 0002_demo_simulation_ledger
Revises: 0001
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0002_demo_simulation_ledger"
down_revision = "0001"
branch_labels = None
depends_on = None


# These types are explicitly created below. ``create_type=False`` is critical:
# it prevents SQLAlchemy's table DDL event from trying to create the same named
# PostgreSQL enum a second time while each table is being created.
ledger_entry_type = postgresql.ENUM(
    "admin_credit", "withdrawal_reservation", "withdrawal_release", "withdrawal_simulated_completion",
    name="ledgerentrytype", create_type=False,
)
withdrawal_status = postgresql.ENUM("on_hold", "resolved_simulated", "rejected", "cancelled", name="withdrawalstatus", create_type=False)
withdrawal_event_type = postgresql.ENUM(
    "requested", "reached_hold", "internal_note", "customer_response", "resolved_simulated", "rejected", "cancelled",
    name="withdrawaleventtype", create_type=False,
)


def upgrade() -> None:
    bind = op.get_bind()
    ledger_entry_type.create(bind, checkfirst=True)
    withdrawal_status.create(bind, checkfirst=True)
    withdrawal_event_type.create(bind, checkfirst=True)

    op.create_table(
        "demo_accounts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("account_identifier", sa.String(32), nullable=False),
        sa.Column("available_balance", sa.Numeric(18, 2), nullable=False, server_default="0.00"),
        sa.Column("reserved_balance", sa.Numeric(18, 2), nullable=False, server_default="0.00"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("available_balance >= 0", name="ck_demo_accounts_available_nonnegative"),
        sa.CheckConstraint("reserved_balance >= 0", name="ck_demo_accounts_reserved_nonnegative"),
        sa.UniqueConstraint("user_id"),
        sa.UniqueConstraint("account_identifier"),
    )
    op.create_index("ix_demo_accounts_user_id", "demo_accounts", ["user_id"])
    op.create_index("ix_demo_accounts_account_identifier", "demo_accounts", ["account_identifier"])

    op.create_table(
        "demo_withdrawal_requests",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("account_id", sa.String(36), sa.ForeignKey("demo_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("requester_id", sa.String(36), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("reference", sa.String(32), nullable=False),
        sa.Column("idempotency_key", sa.String(64), nullable=False),
        sa.Column("amount", sa.Numeric(18, 2), nullable=False),
        sa.Column("destination_label", sa.String(160), nullable=False),
        sa.Column("status", withdrawal_status, nullable=False, server_default="on_hold"),
        sa.Column("progress_percent", sa.Integer(), nullable=False, server_default="47"),
        sa.Column("customer_support_response", sa.Text(), nullable=True),
        sa.Column("resolved_by_administrator_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="ck_demo_withdrawals_amount_positive"),
        sa.CheckConstraint("progress_percent >= 0 AND progress_percent <= 100", name="ck_demo_withdrawals_progress_range"),
        sa.UniqueConstraint("reference"),
        sa.UniqueConstraint("idempotency_key"),
    )
    op.create_index("ix_demo_withdrawal_requests_account_id", "demo_withdrawal_requests", ["account_id"])
    op.create_index("ix_demo_withdrawal_requests_requester_id", "demo_withdrawal_requests", ["requester_id"])
    op.create_index("ix_demo_withdrawal_requests_reference", "demo_withdrawal_requests", ["reference"])
    op.create_index("ix_demo_withdrawal_requests_status", "demo_withdrawal_requests", ["status"])

    op.create_table(
        "demo_ledger_entries",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("account_id", sa.String(36), sa.ForeignKey("demo_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("reference", sa.String(32), nullable=False),
        sa.Column("entry_type", ledger_entry_type, nullable=False),
        sa.Column("amount", sa.Numeric(18, 2), nullable=False),
        sa.Column("available_delta", sa.Numeric(18, 2), nullable=False),
        sa.Column("reserved_delta", sa.Numeric(18, 2), nullable=False),
        sa.Column("description", sa.String(500), nullable=False),
        sa.Column("created_by_user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("withdrawal_request_id", sa.String(36), sa.ForeignKey("demo_withdrawal_requests.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="ck_demo_ledger_amount_positive"),
        sa.UniqueConstraint("reference"),
    )
    op.create_index("ix_demo_ledger_entries_account_id", "demo_ledger_entries", ["account_id"])
    op.create_index("ix_demo_ledger_entries_reference", "demo_ledger_entries", ["reference"])
    op.create_index("ix_demo_ledger_entries_withdrawal_request_id", "demo_ledger_entries", ["withdrawal_request_id"])

    op.create_table(
        "demo_credits",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("account_id", sa.String(36), sa.ForeignKey("demo_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("ledger_entry_id", sa.String(36), sa.ForeignKey("demo_ledger_entries.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("administrator_id", sa.String(36), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("reference", sa.String(32), nullable=False),
        sa.Column("idempotency_key", sa.String(64), nullable=False),
        sa.Column("amount", sa.Numeric(18, 2), nullable=False),
        sa.Column("description", sa.String(500), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="ck_demo_credits_amount_positive"),
        sa.UniqueConstraint("ledger_entry_id"),
        sa.UniqueConstraint("reference"),
        sa.UniqueConstraint("idempotency_key"),
    )
    op.create_index("ix_demo_credits_account_id", "demo_credits", ["account_id"])
    op.create_index("ix_demo_credits_administrator_id", "demo_credits", ["administrator_id"])
    op.create_index("ix_demo_credits_reference", "demo_credits", ["reference"])

    op.create_table(
        "demo_withdrawal_events",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("withdrawal_request_id", sa.String(36), sa.ForeignKey("demo_withdrawal_requests.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("event_type", withdrawal_event_type, nullable=False),
        sa.Column("actor_user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("progress_percent", sa.Integer(), nullable=True),
        sa.Column("internal_note", sa.Text(), nullable=True),
        sa.Column("customer_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_demo_withdrawal_events_withdrawal_request_id", "demo_withdrawal_events", ["withdrawal_request_id"])

    op.create_table(
        "admin_audit_logs",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("administrator_id", sa.String(36), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("action", sa.String(80), nullable=False),
        sa.Column("target_type", sa.String(80), nullable=False),
        sa.Column("target_id", sa.String(36), nullable=False),
        sa.Column("context", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_admin_audit_logs_administrator_id", "admin_audit_logs", ["administrator_id"])
    op.create_index("ix_admin_audit_logs_action", "admin_audit_logs", ["action"])
    op.create_index("ix_admin_audit_logs_target_id", "admin_audit_logs", ["target_id"])


def downgrade() -> None:
    op.drop_table("admin_audit_logs")
    op.drop_table("demo_withdrawal_events")
    op.drop_table("demo_credits")
    op.drop_table("demo_ledger_entries")
    op.drop_table("demo_withdrawal_requests")
    op.drop_table("demo_accounts")
    bind = op.get_bind()
    withdrawal_event_type.drop(bind, checkfirst=True)
    withdrawal_status.drop(bind, checkfirst=True)
    ledger_entry_type.drop(bind, checkfirst=True)
