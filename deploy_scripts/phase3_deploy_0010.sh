#!/usr/bin/env bash
# Phase 3 — Sync commit 05c7a4b to VPS and rebuild backend + frontend images.
# Does NOT run migrations or restart the production database.
# Run this AFTER phase2 backup is confirmed.
set -euo pipefail

TARGET_COMMIT="05c7a4b"
PROJ=/opt/dbda-enterprises/bank

cd "$PROJ"

echo "=== PRESERVING CURRENT IMAGE DIGESTS AS ROLLBACK TAGS ==="
BACKEND_DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' bank-backend-1 2>/dev/null || \
  docker inspect --format='{{.Image}}' bank-backend-1 2>/dev/null || echo "unknown")
FRONTEND_DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' bank-frontend-1 2>/dev/null || \
  docker inspect --format='{{.Image}}' bank-frontend-1 2>/dev/null || echo "unknown")
echo "Current backend image: $BACKEND_DIGEST"
echo "Current frontend image: $FRONTEND_DIGEST"

CURRENT_BACKEND_ID=$(docker inspect --format='{{.Image}}' bank-backend-1 2>/dev/null || echo "")
CURRENT_FRONTEND_ID=$(docker inspect --format='{{.Image}}' bank-frontend-1 2>/dev/null || echo "")
if [ -n "$CURRENT_BACKEND_ID" ]; then
  docker tag "$CURRENT_BACKEND_ID" "bank-backend:pre-0010-$(date -u +%Y%m%dT%H%MZ)" && \
    echo "Rollback backend tag created."
fi
if [ -n "$CURRENT_FRONTEND_ID" ]; then
  docker tag "$CURRENT_FRONTEND_ID" "bank-frontend:pre-0010-$(date -u +%Y%m%dT%H%MZ)" && \
    echo "Rollback frontend tag created."
fi

echo ""
echo "=== CURRENT PRODUCTION LAYOUT ==="
ls -la .

echo ""
echo "=== CURRENT MIGRATION FILES (before sync) ==="
ls -1 backend/migrations/versions/

echo ""
echo "=== DOWNLOADING RELEASE ARCHIVE FOR COMMIT $TARGET_COMMIT ==="
TMPDIR_RELEASE=$(mktemp -d)
ARCHIVE="$TMPDIR_RELEASE/release.tar.gz"

curl -sL --fail \
  "https://github.com/stsworkbox/Capital-Premium-Financing-Inc/archive/${TARGET_COMMIT}.tar.gz" \
  -o "$ARCHIVE"

ARCHIVE_SIZE=$(stat -c%s "$ARCHIVE")
echo "Archive downloaded: $ARCHIVE_SIZE bytes"
if [ "$ARCHIVE_SIZE" -lt 50000 ]; then
  echo "ERROR: archive too small ($ARCHIVE_SIZE bytes) — aborting"
  rm -rf "$TMPDIR_RELEASE"
  exit 1
fi

echo ""
echo "=== EXTRACTING ==="
mkdir -p "$TMPDIR_RELEASE/src"
tar -xzf "$ARCHIVE" -C "$TMPDIR_RELEASE/src" --strip-components=1

EXTRACTED="$TMPDIR_RELEASE/src"
echo "Extraction root contents:"
ls -1 "$EXTRACTED"

echo ""
echo "=== VERIFYING REQUIRED FILES IN ARCHIVE ==="
for f in \
  "backend/migrations/versions/0010_transfer_fees_and_status.py" \
  "backend/migrations/versions/0011_transaction_auth_codes.py" \
  "backend/app/services/transfer_auth_service.py" \
  "backend/app/models/demo_banking.py" \
  "backend/app/services/demo_banking_service.py" \
  "backend/app/schemas/demo_banking.py" \
  "backend/app/api/v1/endpoints/demo.py" \
  "backend/app/middleware/banking_safety.py" \
  "backend/app/utils/email.py" \
  "backend/tests/test_sandbox_transactions.py" \
  "frontend/src/services/demoBankingService.ts" \
  "frontend/src/pages/portal/TransfersPage.tsx" \
  "frontend/src/pages/portal/DashboardPage.tsx"; do
  if [ ! -f "$EXTRACTED/$f" ]; then
    echo "ERROR: required file missing from archive: $f — aborting"
    rm -rf "$TMPDIR_RELEASE"
    exit 1
  fi
  echo "  OK: $f"
done

echo ""
echo "=== SYNCING BACKEND SOURCE (preserving .env.production, uploads, db) ==="
rsync -a --delete \
  --exclude='.env.production' \
  --exclude='capital_premium.db' \
  --exclude='uploads/' \
  --exclude='__pycache__/' \
  --exclude='*.pyc' \
  "$EXTRACTED/backend/" \
  "$PROJ/backend/"

echo ""
echo "=== SYNCING FRONTEND SOURCE ==="
rsync -a --delete \
  --exclude='dist/' \
  --exclude='node_modules/' \
  "$EXTRACTED/frontend/" \
  "$PROJ/frontend/"

echo ""
echo "=== COPYING COMPOSE FILE ==="
cp "$EXTRACTED/docker-compose.production.yml" "$PROJ/docker-compose.production.yml"

echo ""
echo "=== POST-SYNC MIGRATION FILES ==="
ls -1 "$PROJ/backend/migrations/versions/"

echo ""
echo "=== VERIFYING .env.production WAS NOT OVERWRITTEN ==="
if grep -q "REPLACE_PASSWORD\|replace-with\|yourpassword\|dev-secret-key" \
    "$PROJ/backend/.env.production" 2>/dev/null; then
  echo "ERROR: .env.production looks like a template — aborting"
  exit 1
fi
echo ".env.production looks like a real production file: OK"
stat -c '%s %y' "$PROJ/backend/.env.production"

echo ""
echo "=== BUILDING BACKEND IMAGE ==="
docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  build --no-cache backend 2>&1 | tail -10

echo ""
echo "=== BUILDING FRONTEND IMAGE ==="
docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  build --no-cache frontend 2>&1 | tail -10

rm -rf "$TMPDIR_RELEASE"
echo ""
echo "=== PHASE3 DONE ==="
echo "Images are built. Run phase4_migrate_0010.sh next to apply migrations"
echo "before restarting the application containers."
