#!/usr/bin/env bash
# Phase 2 — Production database backup before migrations 0010 and 0011.
# Run this FIRST, on the VPS, before any build or migration.
# Production containers must be running and healthy.
set -euo pipefail

BACKUP_DIR=/opt/dbda-enterprises/backups/bank
TS=$(date -u +%Y%m%dT%H%M%SZ)
DUMP_FILE="$BACKUP_DIR/bank_pre_0010_${TS}.dump"

mkdir -p "$BACKUP_DIR"

echo "=== CREATING BACKUP ==="
echo "Target: $DUMP_FILE"

docker exec bank-database-1 sh -c '
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc
' > "$DUMP_FILE"

DUMP_SIZE=$(stat -c%s "$DUMP_FILE")
echo "Dump file: $DUMP_FILE"
echo "Dump size: $DUMP_SIZE bytes"

if [ "$DUMP_SIZE" -lt 1024 ]; then
  echo "ERROR: backup is suspiciously small ($DUMP_SIZE bytes) — aborting"
  exit 1
fi

echo ""
echo "=== SHA-256 CHECKSUM ==="
sha256sum "$DUMP_FILE"

echo ""
echo "=== VERIFYING BACKUP (pg_restore --list) ==="
pg_restore --list "$DUMP_FILE" 2>&1 | head -40

echo ""
echo "=== CURRENT ALEMBIC REVISION (must be 0009_billing_address before proceeding) ==="
docker exec bank-backend-1 python -m alembic current 2>&1

echo ""
echo "=== CURRENT DATA COUNTS ==="
docker exec bank-database-1 sh -c '
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'users:'"'"'            || COUNT(*) FROM users;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'demo_accounts:'"'"'    || COUNT(*) FROM demo_accounts;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'ledger_entries:'"'"'   || COUNT(*) FROM demo_ledger_entries;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'transfers:'"'"'        || COUNT(*) FROM demo_transfers;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'alembic_version:'"'"'  || version_num FROM alembic_version;"
' 2>&1

echo ""
echo "=== EXISTING BACKUPS ==="
ls -lh "$BACKUP_DIR"/

echo ""
echo "=== PHASE2 DONE — record the dump path and SHA-256 before proceeding ==="
echo "DUMP_FILE=$DUMP_FILE"
