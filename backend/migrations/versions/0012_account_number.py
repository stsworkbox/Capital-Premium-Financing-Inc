"""Add 12-digit numeric account_number column to demo_accounts.

Revision ID: 0012_account_number
Revises: 0011_transaction_auth_codes

What this migration does
------------------------
Adds a new column  account_number  VARCHAR(12)  to demo_accounts.
  - NOT NULL, UNIQUE, indexed.
  - For NEW accounts the application populates it via _demo_account_number()
    before the row is inserted.
  - Existing rows are backfilled here: each account receives a unique 12-digit
    number derived deterministically from its existing account_identifier
    (the last 12 hex chars → integer mod 10^11 → zero-padded to 11 digits
    + 1 check digit = 12 digits total).  The derivation is deterministic so
    the same migration produces the same numbers on any replica.

What is NOT changed
-------------------
  - account_identifier is preserved exactly as-is; it continues to be used
    as the internal transfer lookup key.
  - No balances, ledger entries, or customer records are modified.
  - financial_execution_enabled remains false (no adapter exists).

SQLite compatibility
--------------------
SQLite does not support ALTER TABLE … ADD COLUMN NOT NULL without a default
when rows already exist.  We add the column as nullable, backfill, then for
PostgreSQL add a NOT NULL constraint.  SQLite's CHECK-based NOT NULL is
emulated by the application layer for new rows.
"""
import uuid as _uuid
from alembic import op
import sqlalchemy as sa


revision = "0012_account_number"
down_revision = "0011_transaction_auth_codes"
branch_labels = None
depends_on = None


def _derive_account_number(account_identifier: str) -> str:
    """Deterministically derive a 12-digit account number from account_identifier.

    1. Take the last 12 hex characters of the identifier (after 'DBDA-DEMO-').
    2. Convert to integer, mod 10^11 to get 11 digits.
    3. Append a 1-digit checksum (sum of digits mod 10).
    Result: 12-digit decimal string, unique per unique account_identifier.
    """
    hex_part = account_identifier.split("-")[-1] if "-" in account_identifier else account_identifier
    n = int(hex_part, 16) % (10 ** 11)
    body = str(n).zfill(11)
    check = str(sum(int(d) for d in body) % 10)
    return body + check


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    # ── 1. Add nullable column (works on both SQLite and PostgreSQL) ──────────
    with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("account_number", sa.String(12), nullable=True)
        )

    # ── 2. Backfill existing rows ─────────────────────────────────────────────
    meta = sa.MetaData()
    meta.reflect(bind=bind, only=["demo_accounts"])
    accounts_table = meta.tables["demo_accounts"]

    rows = bind.execute(
        sa.select(accounts_table.c.id, accounts_table.c.account_identifier)
    ).fetchall()

    # Track numbers used in this migration run to guarantee uniqueness within
    # the backfill even if two identifiers happen to collide after truncation.
    used: set[str] = set()

    for row_id, identifier in rows:
        candidate = _derive_account_number(identifier)
        # In the extremely unlikely case of a collision, increment until unique.
        while candidate in used:
            n = (int(candidate) + 1) % (10 ** 12)
            candidate = str(n).zfill(12)
        used.add(candidate)
        bind.execute(
            accounts_table.update()
            .where(accounts_table.c.id == row_id)
            .values(account_number=candidate)
        )

    # ── 3. Apply NOT NULL constraint (PostgreSQL) and add unique index ───────
    # SQLite does not support ALTER TABLE ADD CONSTRAINT outside batch mode.
    # The unique index is added inside a batch_alter_table block so it works
    # on both SQLite and PostgreSQL.
    with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
        if dialect == "postgresql":
            batch_op.alter_column("account_number", nullable=False)
        batch_op.create_unique_constraint(
            "uq_demo_accounts_account_number", ["account_number"]
        )
        batch_op.create_index(
            "ix_demo_accounts_account_number", ["account_number"]
        )


def downgrade() -> None:
    with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
        batch_op.drop_index("ix_demo_accounts_account_number")
        batch_op.drop_constraint("uq_demo_accounts_account_number", type_="unique")
        batch_op.drop_column("account_number")
