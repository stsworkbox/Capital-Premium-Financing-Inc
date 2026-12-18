"""Add account_type to demo_accounts; support checking, savings, or both per customer.

Revision ID: 0008_demo_account_type
Revises: 0007_onboarding_admin_review

Safety notes
------------
* Production inspection (2026-12-17) confirmed all existing demo_accounts rows
  have zero balance and zero financial records. The backfill UPDATE is safe.
* Existing preferred_account_type mappings:
    NULL or 'everyday' -> 'checking'
    'savings'          -> 'savings'
* The user_id-only unique constraint is replaced with UNIQUE(user_id, account_type)
  so each customer may hold one checking and one savings account.
* account_identifier global uniqueness is unchanged.

Constraint naming — why the two dialects differ
------------------------------------------------
Migration 0002 creates the unique constraint as:

    sa.UniqueConstraint("user_id")          # no name= argument

SQLAlchemy emits this as bare ``UNIQUE (user_id)`` with no CONSTRAINT clause.
On **PostgreSQL** the database engine automatically assigns the name using its
default rule: ``{table}_{column}_key``, which produces:

    demo_accounts_user_id_key

There is no Alembic/SQLAlchemy naming_convention configured in base.py, so no
``uq_...`` prefix is generated. Any migration step that tries to drop
``uq_demo_accounts_user_id`` will raise ProgrammingError on PostgreSQL.

Migration 0002 also creates a *separate* explicit B-tree index:

    op.create_index("ix_demo_accounts_user_id", "demo_accounts", ["user_id"])

Dropping the unique CONSTRAINT on PostgreSQL does NOT drop this index; it must
be dropped explicitly with ``op.drop_index``.

On **SQLite** the same unnamed ``UniqueConstraint("user_id")`` becomes an
anonymous system auto-index (``sqlite_autoindex_demo_accounts_N``).  SQLite
does not support dropping individual unnamed constraints, so this migration uses
a full manual DDL table-replacement on that dialect.
"""
from alembic import op
import sqlalchemy as sa


revision = "0008_demo_account_type"
down_revision = "0007_onboarding_admin_review"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    # ── Step 1: add nullable account_type column ──────────────────────────────
    # We need account_type to exist (nullable) BEFORE the backfill.  On SQLite
    # a simple ALTER TABLE ADD COLUMN works for adding a nullable column even
    # outside of batch mode.  We use batch here only to ensure it is consistent
    # with the subsequent step, and use separate batch blocks to avoid SQLite's
    # recreate-index duplication bug.
    with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
        batch_op.add_column(sa.Column("account_type", sa.String(16), nullable=True))

    # ── Step 2: backfill from onboarding preference ───────────────────────────
    bind.execute(sa.text("""
        UPDATE demo_accounts
        SET account_type = CASE
            WHEN (
                SELECT preferred_account_type
                FROM customer_onboarding_profiles
                WHERE user_id = demo_accounts.user_id
            ) = 'savings' THEN 'savings'
            ELSE 'checking'
        END
    """))

    # ── Step 3: drop the old user_id-only unique before making NOT NULL ───────
    _sqlite_done = False
    if dialect == "postgresql":
        # PostgreSQL: migration 0002 used sa.UniqueConstraint("user_id") with no
        # name= argument.  PostgreSQL auto-names this:
        #     demo_accounts_user_id_key   (pattern: {table}_{column}_key)
        # There is no naming_convention on Base.metadata so no "uq_" prefix.
        # We also drop the separate explicit B-tree index created by migration 0002
        # (op.create_index("ix_demo_accounts_user_id", ...)); dropping the
        # unique CONSTRAINT does not remove that index automatically.
        op.drop_index("ix_demo_accounts_user_id", table_name="demo_accounts")
        with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
            batch_op.drop_constraint("demo_accounts_user_id_key", type_="unique")
    else:
        # SQLite: migration 0002 created both a named explicit index
        # (ix_demo_accounts_user_id) AND an anonymous UniqueConstraint("user_id")
        # that SQLite stores as a system auto-index.  Drop the named index first.
        bind.execute(sa.text("DROP INDEX IF EXISTS ix_demo_accounts_user_id"))
        # The anonymous unique constraint cannot be dropped directly on SQLite.
        # Instead, replace the table entirely using a manual DDL sequence so
        # the new table is built from scratch without the old single-column
        # unique constraint — rather than relying on Alembic's recreate copying
        # the existing DDL (which would copy the anonymous UNIQUE(user_id) too).
        bind.execute(sa.text("""
            CREATE TABLE demo_accounts_new (
                id VARCHAR(36) NOT NULL,
                user_id VARCHAR(36) NOT NULL,
                account_identifier VARCHAR(32) NOT NULL,
                available_balance NUMERIC(18, 2) NOT NULL DEFAULT '0.00',
                reserved_balance  NUMERIC(18, 2) NOT NULL DEFAULT '0.00',
                created_at  DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
                updated_at  DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
                account_type VARCHAR(16) NOT NULL,
                PRIMARY KEY (id),
                CONSTRAINT ck_demo_accounts_available_nonnegative
                    CHECK (available_balance >= 0),
                CONSTRAINT ck_demo_accounts_reserved_nonnegative
                    CHECK (reserved_balance >= 0),
                CONSTRAINT uq_demo_accounts_user_account_type
                    UNIQUE (user_id, account_type),
                UNIQUE (account_identifier),
                FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
            )
        """))
        bind.execute(sa.text("""
            INSERT INTO demo_accounts_new
                (id, user_id, account_identifier,
                 available_balance, reserved_balance,
                 created_at, updated_at, account_type)
            SELECT id, user_id, account_identifier,
                   available_balance, reserved_balance,
                   created_at, updated_at, account_type
            FROM demo_accounts
        """))
        bind.execute(sa.text("DROP TABLE demo_accounts"))
        bind.execute(sa.text("ALTER TABLE demo_accounts_new RENAME TO demo_accounts"))
        # Re-create the named indexes that existed before.
        bind.execute(sa.text(
            "CREATE INDEX ix_demo_accounts_account_identifier "
            "ON demo_accounts (account_identifier)"
        ))
        bind.execute(sa.text(
            "CREATE INDEX ix_demo_accounts_account_type "
            "ON demo_accounts (account_type)"
        ))
        # SQLite table replacement is complete; skip the PostgreSQL-only step 4.
        _sqlite_done = True

    if not _sqlite_done:
        # ── Step 4 (PostgreSQL only) ───────────────────────────────────────────
        # ALTER COLUMN … SET NOT NULL and ADD CONSTRAINT are native on PostgreSQL;
        # batch_alter_table without recreate="always" emits them as direct DDL
        # (no full table rewrite, no table-level lock escalation).
        with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
            batch_op.alter_column("account_type", nullable=False)
            batch_op.create_unique_constraint(
                "uq_demo_accounts_user_account_type",
                ["user_id", "account_type"],
            )
            batch_op.create_index("ix_demo_accounts_account_type", ["account_type"])

    # ── Step 5: create open_account_requests ─────────────────────────────────
    op.create_table(
        "open_account_requests",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("account_type", sa.String(16), nullable=False),
        sa.Column("reference", sa.String(32), nullable=False),
        sa.Column("idempotency_key", sa.String(64), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="pending"),
        sa.Column("rejection_reason", sa.String(500), nullable=True),
        sa.Column("reviewed_by_administrator_id", sa.String(36),
                  sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("provisioned_account_id", sa.String(36),
                  sa.ForeignKey("demo_accounts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.func.now()),
        sa.CheckConstraint("account_type IN ('checking','savings')",
                           name="ck_open_account_requests_type"),
        sa.CheckConstraint("status IN ('pending','approved','rejected')",
                           name="ck_open_account_requests_status"),
        sa.UniqueConstraint("reference", name="uq_open_account_requests_reference"),
        sa.UniqueConstraint("idempotency_key",
                            name="uq_open_account_requests_idempotency_key"),
    )
    op.create_index("ix_open_account_requests_user_id",
                    "open_account_requests", ["user_id"])
    op.create_index("ix_open_account_requests_status",
                    "open_account_requests", ["status"])


def downgrade() -> None:
    op.drop_table("open_account_requests")
    bind = op.get_bind()
    dialect = bind.dialect.name
    if dialect == "postgresql":
        # Reverse step 4: drop composite unique, index, make nullable.
        with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
            batch_op.drop_index("ix_demo_accounts_account_type")
            batch_op.drop_constraint("uq_demo_accounts_user_account_type", type_="unique")
            batch_op.alter_column("account_type", nullable=True)
        # Reverse step 3: restore the original unique constraint and index.
        # The original constraint had no name; PostgreSQL will re-assign
        # demo_accounts_user_id_key automatically.
        with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
            batch_op.create_unique_constraint(None, ["user_id"])
        op.create_index("ix_demo_accounts_user_id", "demo_accounts", ["user_id"])
        # Reverse step 1: drop the account_type column.
        with op.batch_alter_table("demo_accounts", schema=None) as batch_op:
            batch_op.drop_column("account_type")
    else:
        # SQLite: mirror the upgrade's manual DDL approach.
        # Drop the new indexes first, then replace the table with its pre-0008 shape.
        bind.execute(sa.text("DROP INDEX IF EXISTS ix_demo_accounts_account_type"))
        bind.execute(sa.text("DROP INDEX IF EXISTS ix_demo_accounts_account_identifier"))
        bind.execute(sa.text("""
            CREATE TABLE demo_accounts_downgrade (
                id VARCHAR(36) NOT NULL,
                user_id VARCHAR(36) NOT NULL,
                account_identifier VARCHAR(32) NOT NULL,
                available_balance NUMERIC(18, 2) NOT NULL DEFAULT '0.00',
                reserved_balance  NUMERIC(18, 2) NOT NULL DEFAULT '0.00',
                created_at  DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
                updated_at  DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
                PRIMARY KEY (id),
                CONSTRAINT ck_demo_accounts_available_nonnegative
                    CHECK (available_balance >= 0),
                CONSTRAINT ck_demo_accounts_reserved_nonnegative
                    CHECK (reserved_balance >= 0),
                UNIQUE (user_id),
                UNIQUE (account_identifier),
                FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
            )
        """))
        bind.execute(sa.text("""
            INSERT INTO demo_accounts_downgrade
                (id, user_id, account_identifier,
                 available_balance, reserved_balance,
                 created_at, updated_at)
            SELECT id, user_id, account_identifier,
                   available_balance, reserved_balance,
                   created_at, updated_at
            FROM demo_accounts
        """))
        bind.execute(sa.text("DROP TABLE demo_accounts"))
        bind.execute(sa.text(
            "ALTER TABLE demo_accounts_downgrade RENAME TO demo_accounts"
        ))
        bind.execute(sa.text(
            "CREATE INDEX ix_demo_accounts_user_id ON demo_accounts (user_id)"
        ))
        bind.execute(sa.text(
            "CREATE INDEX ix_demo_accounts_account_identifier "
            "ON demo_accounts (account_identifier)"
        ))
