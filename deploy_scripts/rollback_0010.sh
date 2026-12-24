#!/usr/bin/env bash
# Rollback procedure — 0010/0011 release only.
#
# When to use:
#   - Backend or frontend is not healthy after phase4.
#   - Use BEFORE any new fee_configurations or transaction_auth_codes rows
#     have been created by an administrator. After those rows exist, a
#     database downgrade is destructive; restore from the phase2 dump instead.
#
# What this does:
#   - Restarts backend and frontend from the pre-0010 rollback image tags.
#   - Does NOT downgrade the database (0010/0011 are additive; the new tables
#     are empty and cause no harm to the previous application version).
#   - Does NOT touch PostgreSQL, volumes, Nginx Proxy Manager, or DNS.
#
# If you need a full database rollback:
#   - Stop the backend container.
#   - Restore from the phase2 backup dump into the banking_postgres volume
#     using pg_restore with explicit operator authorization.
#   - Restart with the pre-0010 image tags.
#
set -euo pipefail

PROJ=/opt/dbda-enterprises/bank
cd "$PROJ"

echo "=== ROLLBACK: checking pre-0010 rollback image tags ==="
docker images --format '{{.Repository}}:{{.Tag}}' | grep "pre-0010" || \
  echo "WARNING: no pre-0010 tags found — check phase3 output for the tag name"

echo ""
echo "=== Enter the exact pre-0010 backend tag from phase3 output ==="
echo "    Example: bank-backend:pre-0010-20270124T1200Z"
read -r ROLLBACK_BACKEND_TAG

echo "=== Enter the exact pre-0010 frontend tag from phase3 output ==="
echo "    Example: bank-frontend:pre-0010-20270124T1200Z"
read -r ROLLBACK_FRONTEND_TAG

echo ""
echo "=== RETAGGING ROLLBACK IMAGES AS latest ==="
docker tag "$ROLLBACK_BACKEND_TAG"  bank-backend:latest  && echo "backend retagged OK"
docker tag "$ROLLBACK_FRONTEND_TAG" bank-frontend:latest && echo "frontend retagged OK"

echo ""
echo "=== RESTARTING APP CONTAINERS WITH ROLLBACK IMAGES ==="
docker compose --env-file backend/.env.production \
  -f docker-compose.production.yml \
  up -d --no-deps --force-recreate backend frontend 2>&1

echo ""
echo "=== WAITING FOR BACKEND HEALTH ==="
for i in $(seq 1 12); do
  HEALTH=$(docker inspect --format='{{.State.Health.Status}}' bank-backend-1 2>/dev/null || echo "unknown")
  echo "  attempt $i: backend health = $HEALTH"
  if [ "$HEALTH" = "healthy" ]; then break; fi
  sleep 5
done

echo ""
echo "=== CONTAINER STATUS ==="
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.RunningFor}}'

echo ""
echo "=== HEALTH CHECK ==="
docker exec bank-backend-1 curl -sf http://127.0.0.1:8000/api/v1/health 2>&1

echo ""
echo "=== ROLLBACK COMPLETE ==="
echo "The 0010/0011 tables remain in the database but are unused by the"
echo "restored application version. No data has been lost."
