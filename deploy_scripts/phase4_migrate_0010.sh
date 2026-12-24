#!/usr/bin/env bash
# Phase 4 — Run migrations 0010 and 0011, then restart app containers.
# Run this AFTER phase3 build is confirmed.
# The database container must be healthy; migrations run inside a one-shot
# container using the newly built image so we do not alter running services
# before confirming the migration succeeded.
set -euo pipefail

PROJ=/opt/dbda-enterprises/bank
cd "$PROJ"

echo "=== PRE-MIGRATION REVISION CHECK ==="
CURRENT=$(docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  run --rm --no-deps backend python -m alembic current 2>&1)
echo "$CURRENT"

if ! echo "$CURRENT" | grep -q "0009_billing_address"; then
  echo "ERROR: database is NOT at 0009_billing_address — aborting migration"
  echo "Current output: $CURRENT"
  echo ""
  echo "If the database is at a different revision, do not proceed."
  echo "Restore from the phase2 backup dump and investigate before retrying."
  exit 1
fi
echo "Pre-migration revision confirmed: 0009_billing_address"

echo ""
echo "=== PRE-MIGRATION DATA COUNTS (record these for post-migration comparison) ==="
docker exec bank-database-1 sh -c '
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'users:'"'"'            || COUNT(*) FROM users;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'demo_accounts:'"'"'    || COUNT(*) FROM demo_accounts;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'ledger_entries:'"'"'   || COUNT(*) FROM demo_ledger_entries;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'transfers:'"'"'        || COUNT(*) FROM demo_transfers;"
' 2>&1

echo ""
echo "=== APPLYING MIGRATION 0010_transfer_fees_and_status ==="
docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  run --rm --no-deps backend python -m alembic upgrade 0010_transfer_fees_and_status 2>&1

echo ""
echo "=== CONFIRMING REVISION IS NOW 0010 ==="
docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  run --rm --no-deps backend python -m alembic current 2>&1

echo ""
echo "=== APPLYING MIGRATION 0011_transaction_auth_codes ==="
docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  run --rm --no-deps backend python -m alembic upgrade 0011_transaction_auth_codes 2>&1

echo ""
echo "=== POST-MIGRATION REVISION CHECK ==="
FINAL=$(docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  run --rm --no-deps backend python -m alembic current 2>&1)
echo "$FINAL"

if ! echo "$FINAL" | grep -q "0011_transaction_auth_codes"; then
  echo "ERROR: migration did not reach 0011_transaction_auth_codes"
  exit 1
fi
echo "Migration target confirmed: 0011_transaction_auth_codes"

echo ""
echo "=== SCHEMA VERIFICATION ==="
docker exec bank-database-1 sh -c '
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = '"'"'public'"'"'
    AND table_name IN (
      '"'"'fee_configurations'"'"',
      '"'"'transaction_fees'"'"',
      '"'"'transaction_auth_codes'"'"'
    )
    ORDER BY table_name;
  " &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name = '"'"'demo_transfers'"'"'
    AND column_name IN (
      '"'"'status'"'"', '"'"'sender_opening_balance'"'"',
      '"'"'sender_closing_balance'"'"', '"'"'total_fees_charged'"'"',
      '"'"'auth_required'"'"', '"'"'auth_verified_at'"'"'
    )
    ORDER BY column_name;
  " &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "
    SELECT '"'"'users:'"'"'            || COUNT(*) FROM users;
  " &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "
    SELECT '"'"'demo_accounts:'"'"'    || COUNT(*) FROM demo_accounts;
  " &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "
    SELECT '"'"'ledger_entries:'"'"'   || COUNT(*) FROM demo_ledger_entries;
  " &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "
    SELECT '"'"'transfers:'"'"'        || COUNT(*) FROM demo_transfers;
  " &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "
    SELECT '"'"'fee_configurations:'"'"' || COUNT(*) FROM fee_configurations;
  " &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "
    SELECT '"'"'auth_codes:'"'"'        || COUNT(*) FROM transaction_auth_codes;
  " &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "
    SELECT '"'"'alembic:'"'"'           || version_num FROM alembic_version;
  "
' 2>&1

echo ""
echo "=== RESTARTING APP CONTAINERS WITH NEW IMAGES ==="
docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  up -d --no-deps --force-recreate backend frontend 2>&1

echo ""
echo "=== WAITING FOR BACKEND HEALTH CHECK ==="
for i in $(seq 1 12); do
  HEALTH=$(docker inspect --format='{{.State.Health.Status}}' bank-backend-1 2>/dev/null || echo "unknown")
  echo "  attempt $i: backend health = $HEALTH"
  if [ "$HEALTH" = "healthy" ]; then
    break
  fi
  sleep 5
done

echo ""
echo "=== CONTAINER STATUS ==="
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.RunningFor}}'

echo ""
echo "=== PHASE4 DONE ==="
echo "Run phase5_verify_0010.sh to confirm the deployment."
