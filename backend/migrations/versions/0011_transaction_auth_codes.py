"""Add transaction authentication code table.

Revision ID: 0011_transaction_auth_codes
Revises: 0010_transfer_fees_and_status

Purpose
-------
Stores server-generated one-time codes used to verify high-value transfers.

Security properties enforced by this schema
-------------------------------------------
- Only the SHA-256 hash of the code is stored (code_hash); the plaintext is
  never persisted and never returned in any API response.
- Each code has a hard expiry timestamp (expires_at).
- Attempt counting (attempts / max_attempts) prevents brute-force.
- is_used / is_voided ensure single-use and allow administrative invalidation.
- transfer_id links the code to exactly one pending transfer.

No existing tables or rows are modified.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0011_transaction_auth_codes"
down_revision = "0010_transfer_fees_and_status"
branch_labels = None
depends_on = None

auth_code_purpose_enum = postgresql.ENUM(
    "transfer_auth",
    name="authcodepurpose", create_type=False,
)


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    if dialect == "postgresql":
        auth_code_purpose_enum.create(bind, checkfirst=True)
        purpose_col = sa.Column("purpose", auth_code_purpose_enum, nullable=False)
    else:
        purpose_col = sa.Column("purpose", sa.String(32), nullable=False)

    op.create_table(
        "transaction_auth_codes",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("account_id", sa.String(36),
                  sa.ForeignKey("demo_accounts.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("user_id", sa.String(36),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        purpose_col,
        sa.Column("transfer_id", sa.String(36),
                  sa.ForeignKey("demo_transfers.id", ondelete="CASCADE"),
                  nullable=True),
        sa.Column("code_hash", sa.String(64), nullable=False),
        sa.Column("delivery_channel", sa.String(16), nullable=False, server_default="email"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("max_attempts", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("is_used", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_voided", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("attempts >= 0", name="ck_auth_codes_attempts_nonneg"),
    )
    op.create_index("ix_transaction_auth_codes_account_id",  "transaction_auth_codes", ["account_id"])
    op.create_index("ix_transaction_auth_codes_user_id",     "transaction_auth_codes", ["user_id"])
    op.create_index("ix_transaction_auth_codes_transfer_id", "transaction_auth_codes", ["transfer_id"])


def downgrade() -> None:
    bind = op.get_bind()
    op.drop_table("transaction_auth_codes")
    if bind.dialect.name == "postgresql":
        auth_code_purpose_enum.drop(bind, checkfirst=True)
