#!/usr/bin/env bash
# Phase 5 — Post-deployment verification for the 0010/0011 release.
# All checks are read-only. No customer data is created or modified.
set -euo pipefail

BASE="https://bank.dbdaenterprisesllc.com"

echo "=== 1. CONTAINER HEALTH ==="
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.RunningFor}}'

echo ""
echo "=== 2. ALEMBIC REVISION (must be 0011_transaction_auth_codes) ==="
docker exec bank-backend-1 python -m alembic current 2>&1

echo ""
echo "=== 3. BACKEND HEALTH ENDPOINT (internal) ==="
docker exec bank-backend-1 curl -sf http://127.0.0.1:8000/api/v1/health 2>&1

echo ""
echo "=== 4. PUBLIC HEALTH ENDPOINT ==="
curl -sf --max-time 15 "$BASE/api/v1/health" 2>&1
echo ""

echo ""
echo "=== 5. FINANCIAL EXECUTION MUST BE FALSE ==="
FIN=$(curl -sf --max-time 15 "$BASE/api/v1/health" 2>&1 | \
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('financial_execution_enabled','NOT FOUND'))" 2>/dev/null || echo "parse_error")
echo "financial_execution_enabled: $FIN"
if [ "$FIN" != "False" ] && [ "$FIN" != "false" ]; then
  echo "WARNING: financial_execution_enabled is not false — investigate"
fi

echo ""
echo "=== 6. BANKING MODE MUST BE demonstration ==="
curl -sf --max-time 15 "$BASE/api/v1/health" 2>&1 | grep -o '"banking_mode":"demonstration"' || \
  echo "WARNING: banking_mode=demonstration not found in health response"

echo ""
echo "=== 7. NEW ENDPOINTS EXIST (expect 401 — requires authentication) ==="
FP=$(curl -so /dev/null -w "%{http_code}" --max-time 10 "$BASE/api/v1/demo/fee-preview?account_id=test&amount=100")
echo "GET /demo/fee-preview (unauth): $FP — expected 401 or 422"

AC=$(curl -so /dev/null -w "%{http_code}" --max-time 10 \
  -X POST -H "Content-Type: application/json" \
  -d '{"transfer_id":"00000000-0000-0000-0000-000000000000"}' \
  "$BASE/api/v1/demo/transfers/auth-code/request")
echo "POST /demo/transfers/auth-code/request (unauth): $AC — expected 401"

AV=$(curl -so /dev/null -w "%{http_code}" --max-time 10 \
  -X POST -H "Content-Type: application/json" \
  -d '{"transfer_id":"00000000-0000-0000-0000-000000000000","code":"TESTCODE"}' \
  "$BASE/api/v1/demo/transfers/auth-code/verify")
echo "POST /demo/transfers/auth-code/verify (unauth): $AV — expected 401"

AF=$(curl -so /dev/null -w "%{http_code}" --max-time 10 \
  "$BASE/api/v1/demo/admin/accounts/00000000-0000-0000-0000-000000000000/fees")
echo "GET /demo/admin/accounts/.../fees (unauth): $AF — expected 401"

echo ""
echo "=== 8. REAL MONEY ROUTES STILL BLOCKED (expect 503) ==="
PAY=$(curl -so - -w "\nHTTP:%{http_code}" --max-time 10 \
  -X POST -H "Content-Type: application/json" \
  -d '{"amount":"1.00"}' "$BASE/api/v1/payments")
echo "POST /payments: $PAY"

WD=$(curl -so - -w "\nHTTP:%{http_code}" --max-time 10 \
  -X POST -H "Content-Type: application/json" \
  -d '{"amount":"1.00","destination":"test"}' "$BASE/api/v1/withdrawals")
echo "POST /withdrawals: $WD"

echo ""
echo "=== 9. FEE CONFIGURATIONS ARE EMPTY (no auto-applied fees) ==="
FEE_COUNT=$(docker exec bank-database-1 sh -c '
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT COUNT(*) FROM fee_configurations;"
' 2>/dev/null | tr -d ' ')
echo "fee_configurations rows: $FEE_COUNT — must be 0 (fees disabled until admin configures them)"
if [ "$FEE_COUNT" != "0" ]; then
  echo "WARNING: unexpected fee_configurations rows — no fee should exist without admin action"
fi

echo ""
echo "=== 10. AUTH CODE TABLE IS EMPTY ==="
AUTH_COUNT=$(docker exec bank-database-1 sh -c '
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT COUNT(*) FROM transaction_auth_codes;"
' 2>/dev/null | tr -d ' ')
echo "transaction_auth_codes rows: $AUTH_COUNT — expected 0"

echo ""
echo "=== 11. EXISTING CUSTOMER DATA PRESERVED ==="
docker exec bank-database-1 sh -c '
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'users:'"'"'            || COUNT(*) FROM users;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'demo_accounts:'"'"'    || COUNT(*) FROM demo_accounts;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'ledger_entries:'"'"'   || COUNT(*) FROM demo_ledger_entries;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'transfers:'"'"'        || COUNT(*) FROM demo_transfers;" &&
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT '"'"'alembic:'"'"'           || version_num FROM alembic_version;"
' 2>&1

echo ""
echo "=== 12. LEDGER RECONCILIATION CHECK ==="
docker exec bank-database-1 sh -c '
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "
    SELECT
      a.account_identifier,
      a.available_balance AS stored_balance,
      COALESCE(SUM(l.available_delta), 0.00) AS ledger_sum,
      a.available_balance - COALESCE(SUM(l.available_delta), 0.00) AS drift
    FROM demo_accounts a
    LEFT JOIN demo_ledger_entries l ON l.account_id = a.id
    GROUP BY a.id, a.account_identifier, a.available_balance
    ORDER BY a.account_identifier;
  "
' 2>&1
echo "(drift column must be 0.00 for every row)"

echo ""
echo "=== 13. BACKEND LOGS (last 20 lines, secrets excluded) ==="
docker logs bank-backend-1 --tail=20 2>&1 | \
  grep -v "PASSWORD\|SECRET\|TOKEN\|DATABASE_URL\|POSTGRES_" | tail -20

echo ""
echo "=== 14. OTHER DBDA APPLICATIONS UNAFFECTED ==="
for site in \
  "https://dbdaenterprisesllc.com" \
  "https://loan.dbdaenterprisesllc.com" \
  "https://airdrop.dbdaenterprisesllc.com" \
  "https://investment.dbdaenterprisesllc.com"; do
  STATUS=$(curl -so /dev/null -w "%{http_code}" --max-time 10 "$site" 2>/dev/null || echo "timeout")
  echo "  $site → HTTP $STATUS"
done

echo ""
echo "=== PHASE5 DONE ==="
echo ""
echo "If all checks pass, run the existing smoke_test.sh for the full"
echo "unauthenticated endpoint sweep."
