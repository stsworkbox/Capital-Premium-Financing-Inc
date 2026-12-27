#!/usr/bin/env bash
# =============================================================================
# DBDA Banking — SMTP egress network deployment
# Commit: 0b469c6
#
# What this script does (in order):
#   1.  Backs up the current compose file
#   2.  Pulls commit 0b469c6 from GitHub
#   3.  Verifies the egress network is in the new compose file
#   4.  Confirms .env.production exists and password is not a placeholder
#   5.  Confirms MAIL_ variables are loaded without printing the password
#   6.  Confirms the database is still on private-only
#   7.  Creates the egress network if it does not exist yet
#   8.  Recreates only the backend container (database and frontend untouched)
#   9.  Waits for the backend health check
#   10. Tests DNS, TCP, STARTTLS, and SMTP authentication from inside the container
#   11. Sends a controlled test email
#   12. Tests the registration verification email code path
#   13. Tests the password-reset email code path
#   14. Checks production health endpoint
#   15. Checks backend logs for errors
#   16. Prints rollback command
#
# Safety rules:
#   - set -euo pipefail: any unhandled error stops execution
#   - No password is printed at any point
#   - No customer data is modified
#   - No migrations run
#   - Database container is never restarted
#   - Financial execution remains disabled
# =============================================================================

set -euo pipefail

# ── Configuration ─────────────────────────────────────────────────────────────
PROJ=/opt/dbda-enterprises/bank
COMPOSE_FILE="$PROJ/docker-compose.production.yml"
ENV_FILE="$PROJ/backend/.env.production"
TARGET_COMMIT="0b469c6"
BACKEND_CONTAINER="bank-backend-1"

# Replace with an inbox you can check before running this script.
TEST_EMAIL="${SMTP_TEST_RECIPIENT:-}"

# ── Helpers ───────────────────────────────────────────────────────────────────
fail() { echo ""; echo "STOP: $*"; echo "No changes have been made beyond this point."; exit 1; }
ok()   { echo "  OK: $*"; }
section() { echo ""; echo "══════════════════════════════════════════════"; echo "  $*"; echo "══════════════════════════════════════════════"; }

# ── Require test recipient ────────────────────────────────────────────────────
if [[ -z "$TEST_EMAIL" ]]; then
  echo ""
  echo "ERROR: Set SMTP_TEST_RECIPIENT before running this script."
  echo ""
  echo "  export SMTP_TEST_RECIPIENT=you@yourdomain.com"
  echo "  bash deploy_scripts/deploy_smtp_egress.sh"
  echo ""
  exit 1
fi

# ─────────────────────────────────────────────────────────────────────────────
section "1. BACKUP CURRENT COMPOSE FILE"
# ─────────────────────────────────────────────────────────────────────────────
cd "$PROJ"
TS=$(date -u +%Y%m%dT%H%MZ)
BACKUP="$COMPOSE_FILE.bak.$TS"
cp "$COMPOSE_FILE" "$BACKUP"
ok "Backed up to: $BACKUP"

# ─────────────────────────────────────────────────────────────────────────────
section "2. PULL COMMIT $TARGET_COMMIT"
# ─────────────────────────────────────────────────────────────────────────────
git fetch origin
REMOTE_COMMIT=$(git rev-parse "origin/master")
LOCAL_SHORT="${REMOTE_COMMIT:0:7}"

# Download the specific file from GitHub — does not alter git checkout
curl -sL --fail \
  "https://raw.githubusercontent.com/stsworkbox/Capital-Premium-Financing-Inc/${TARGET_COMMIT}/docker-compose.production.yml" \
  -o "$COMPOSE_FILE"
ok "docker-compose.production.yml updated from commit $TARGET_COMMIT"

# ─────────────────────────────────────────────────────────────────────────────
section "3. VERIFY EGRESS NETWORK IN COMPOSE FILE"
# ─────────────────────────────────────────────────────────────────────────────
if ! grep -q "egress" "$COMPOSE_FILE"; then
  fail "egress network not found in $COMPOSE_FILE after pull — aborting"
fi
ok "egress network present in compose file"

# Confirm backend is on [private, egress]
if ! grep -A2 "backend:" "$COMPOSE_FILE" | grep -q "egress" 2>/dev/null; then
  # grep with context approach
  python3 -c "
import yaml, sys
with open('$COMPOSE_FILE') as f:
    c = yaml.safe_load(f)
nets = c.get('services',{}).get('backend',{}).get('networks',[])
if 'egress' not in nets:
    print('FAIL: backend.networks does not include egress:', nets)
    sys.exit(1)
print('backend.networks:', nets)
" || fail "backend service is not attached to egress network"
fi
ok "backend attached to [private, egress]"

# Confirm database is on [private] only
python3 -c "
import yaml, sys
with open('$COMPOSE_FILE') as f:
    c = yaml.safe_load(f)
nets = c.get('services',{}).get('database',{}).get('networks',[])
if 'egress' in nets:
    print('FAIL: database.networks includes egress — database must stay private:', nets)
    sys.exit(1)
print('database.networks:', nets)
" || fail "database service incorrectly attached to egress"
ok "database attached to [private] only — isolated"

# ─────────────────────────────────────────────────────────────────────────────
section "4. VERIFY .env.production EXISTS AND PASSWORD IS NOT A PLACEHOLDER"
# ─────────────────────────────────────────────────────────────────────────────
[[ -f "$ENV_FILE" ]] || fail ".env.production not found at $ENV_FILE"

MAIL_PW=$(grep "^MAIL_PASSWORD=" "$ENV_FILE" | cut -d= -f2- || true)
if [[ -z "$MAIL_PW" ]]; then
  fail "MAIL_PASSWORD is not set in $ENV_FILE"
fi
if echo "$MAIL_PW" | grep -qiE "^REPLACE_|^replace|^your-|^YOUR_|^smtp\.yourprovider"; then
  fail "MAIL_PASSWORD looks like a placeholder — set the real password in $ENV_FILE"
fi
ok "MAIL_PASSWORD is set and is not a placeholder (value not shown)"
unset MAIL_PW

# ─────────────────────────────────────────────────────────────────────────────
section "5. VERIFY ALL MAIL_ VARIABLES ARE LOADED (password masked)"
# ─────────────────────────────────────────────────────────────────────────────
docker compose --env-file "$ENV_FILE" \
  -f "$COMPOSE_FILE" \
  run --rm --no-deps backend \
  python3 -c "
from app.core.config import settings
import sys

issues = []
if not settings.MAIL_SERVER or 'REPLACE' in settings.MAIL_SERVER:
    issues.append('MAIL_SERVER is not configured')
if not settings.MAIL_USERNAME or 'REPLACE' in settings.MAIL_USERNAME:
    issues.append('MAIL_USERNAME is not configured')
if not settings.MAIL_FROM or 'REPLACE' in settings.MAIL_FROM:
    issues.append('MAIL_FROM is not configured')
if not settings.MAIL_PASSWORD or 'REPLACE' in settings.MAIL_PASSWORD:
    issues.append('MAIL_PASSWORD is not configured')

print('MAIL_SERVER  :', settings.MAIL_SERVER)
print('MAIL_PORT    :', settings.MAIL_PORT)
print('MAIL_USERNAME:', settings.MAIL_USERNAME)
print('MAIL_FROM    :', settings.MAIL_FROM)
print('MAIL_TLS     :', settings.MAIL_TLS)
print('MAIL_SSL     :', settings.MAIL_SSL)
pw = settings.MAIL_PASSWORD or ''
print('MAIL_PASSWORD: ***' + (pw[-3:] if len(pw) >= 3 else '(short)'))

if issues:
    for i in issues:
        print('MISSING:', i)
    sys.exit(1)
print('All MAIL variables OK')
" 2>&1 || fail "MAIL variable check failed — fix .env.production before continuing"

# ─────────────────────────────────────────────────────────────────────────────
section "6. CREATE EGRESS NETWORK IF IT DOES NOT EXIST"
# ─────────────────────────────────────────────────────────────────────────────
# Docker Compose will create it automatically on 'up', but we create it
# explicitly first so the recreate step is clean.
COMPOSE_PROJECT=$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" \
  config --format json 2>/dev/null | python3 -c "
import json,sys; d=json.load(sys.stdin); print(d.get('name','bank'))
" 2>/dev/null || echo "bank")
EGRESS_NETWORK="${COMPOSE_PROJECT}_egress"

if docker network inspect "$EGRESS_NETWORK" &>/dev/null; then
  ok "Network $EGRESS_NETWORK already exists"
else
  docker network create --driver bridge "$EGRESS_NETWORK"
  ok "Network $EGRESS_NETWORK created"
fi

# ─────────────────────────────────────────────────────────────────────────────
section "7. RECREATE BACKEND ONLY (database and frontend untouched)"
# ─────────────────────────────────────────────────────────────────────────────
echo "Current container status before recreate:"
docker ps --format 'table {{.Names}}\t{{.Status}}' | grep -E "bank-|NAMES" || true

docker compose --env-file "$ENV_FILE" \
  -f "$COMPOSE_FILE" \
  up -d --no-deps --force-recreate backend 2>&1

# ─────────────────────────────────────────────────────────────────────────────
section "8. WAIT FOR BACKEND HEALTH CHECK"
# ─────────────────────────────────────────────────────────────────────────────
echo "Waiting for backend to become healthy (up to 90 seconds)..."
for i in $(seq 1 18); do
  HEALTH=$(docker inspect --format='{{.State.Health.Status}}' "$BACKEND_CONTAINER" 2>/dev/null || echo "unknown")
  echo "  attempt $i/18: $HEALTH"
  if [[ "$HEALTH" == "healthy" ]]; then
    ok "Backend is healthy"
    break
  fi
  if [[ $i -eq 18 ]]; then
    echo ""
    echo "Backend logs (last 30 lines):"
    docker logs "$BACKEND_CONTAINER" --tail=30 2>&1 | grep -v "PASSWORD\|SECRET\|TOKEN" || true
    fail "Backend did not become healthy after 90 seconds"
  fi
  sleep 5
done

# ─────────────────────────────────────────────────────────────────────────────
section "9. TEST DNS, TCP, STARTTLS, SMTP AUTH FROM CONTAINER"
# ─────────────────────────────────────────────────────────────────────────────
docker compose --env-file "$ENV_FILE" \
  -f "$COMPOSE_FILE" \
  run --rm --no-deps backend \
  python3 -c "
import socket, smtplib, os, sys

host = os.environ['MAIL_SERVER']
port = int(os.environ['MAIL_PORT'])
user = os.environ['MAIL_USERNAME']
pw   = os.environ['MAIL_PASSWORD']
passed = []
failed = []

# DNS
try:
    ip = socket.gethostbyname(host)
    passed.append(f'DNS OK: {host} -> {ip}')
except Exception as e:
    failed.append(f'DNS FAIL: {e}')

# TCP
try:
    s = socket.create_connection((host, port), timeout=15)
    s.close()
    passed.append(f'TCP OK: connected to {host}:{port}')
except Exception as e:
    failed.append(f'TCP FAIL: {e}')

# SMTP
try:
    srv = smtplib.SMTP(host, port, timeout=30)
    srv.ehlo()
    srv.starttls()
    srv.ehlo()
    passed.append('STARTTLS OK')
    srv.login(user, pw)
    passed.append('AUTH OK')
    srv.quit()
    passed.append('SMTP TEST PASSED')
except smtplib.SMTPAuthenticationError as e:
    failed.append(f'AUTH FAIL — wrong credentials: {e.smtp_code}')
except smtplib.SMTPConnectError as e:
    failed.append(f'CONNECT FAIL: {e}')
except Exception as e:
    failed.append(f'SMTP FAIL ({type(e).__name__}): {e}')

for m in passed: print(m)
for m in failed: print(m)
if failed: sys.exit(1)
" 2>&1 || fail "SMTP connectivity test failed — see output above"

# ─────────────────────────────────────────────────────────────────────────────
section "10. SEND CONTROLLED TEST EMAIL"
# ─────────────────────────────────────────────────────────────────────────────
echo "Sending test email to: $TEST_EMAIL"

docker compose --env-file "$ENV_FILE" \
  -f "$COMPOSE_FILE" \
  run --rm --no-deps backend \
  python3 -c "
import smtplib, os, sys
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

host      = os.environ['MAIL_SERVER']
port      = int(os.environ['MAIL_PORT'])
user      = os.environ['MAIL_USERNAME']
pw        = os.environ['MAIL_PASSWORD']
sender    = os.environ['MAIL_FROM']
recipient = '$TEST_EMAIL'

msg = MIMEMultipart('alternative')
msg['Subject'] = 'DBDA Banking — SMTP Delivery Test'
msg['From']    = f'DBDA Enterprises LLC <{sender}>'
msg['To']      = recipient
msg.attach(MIMEText(
    'This is a controlled delivery test from the DBDA Banking platform.\n\n'
    'If you received this, SMTP is working correctly from the backend container.\n\n'
    '— DBDA Enterprises LLC',
    'plain', 'utf-8'
))
msg.attach(MIMEText(
    '<html><body style=\"font-family:sans-serif;\">'
    '<h2>DBDA Banking SMTP Test</h2>'
    '<p>This is a controlled delivery test from the DBDA Banking platform.</p>'
    '<p>If you received this, SMTP is working correctly from the backend container.</p>'
    '<p style=\"color:#6b7280;font-size:12px;\">DBDA Enterprises LLC — Demonstration platform.</p>'
    '</body></html>',
    'html', 'utf-8'
))

srv = smtplib.SMTP(host, port, timeout=30)
srv.ehlo(); srv.starttls(); srv.ehlo()
srv.login(user, pw)
srv.sendmail(sender, [recipient], msg.as_string())
srv.quit()
print(f'Test email accepted by SMTP server for delivery to {recipient}')
print('CHECK YOUR INBOX (and spam folder) to confirm actual receipt.')
" 2>&1 || fail "Test email send failed — see output above"

echo ""
echo "  *** Pause here and check the inbox for $TEST_EMAIL ***"
echo "  Expected: From: DBDA Enterprises LLC <bank.support@dbdaenterprisesllc.com>"
echo "  Expected: Subject: DBDA Banking — SMTP Delivery Test"
echo ""

# ─────────────────────────────────────────────────────────────────────────────
section "11. TEST REGISTRATION VERIFICATION EMAIL PATH"
# ─────────────────────────────────────────────────────────────────────────────
echo "Exercising the registration email code path (token is never printed)..."

docker compose --env-file "$ENV_FILE" \
  -f "$COMPOSE_FILE" \
  run --rm --no-deps backend \
  python3 -c "
import os, sys
os.environ.setdefault('ENVIRONMENT', 'production')

from app.utils.email import send_welcome_email_with_verification
from app.core.config import settings

# Use a synthetic token — does not create any user record.
# The token value is only passed to the email function and never printed.
test_token = 'smoketest-verification-token-' + os.urandom(8).hex()
recipient  = '$TEST_EMAIL'

try:
    send_welcome_email_with_verification(recipient, 'TestUser', test_token)
    print(f'Verification email accepted by SMTP server for {recipient}')
    print('Subject: Verify Your Email Address | DBDA Enterprises LLC')
    print('NOTE: The link in this email contains a synthetic token and will not verify any account.')
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
" 2>&1 || fail "Verification email test failed"

# ─────────────────────────────────────────────────────────────────────────────
section "12. TEST PASSWORD RESET EMAIL PATH"
# ─────────────────────────────────────────────────────────────────────────────
echo "Exercising the password reset email code path (token is never printed)..."

docker compose --env-file "$ENV_FILE" \
  -f "$COMPOSE_FILE" \
  run --rm --no-deps backend \
  python3 -c "
import os, sys
from app.utils.email import send_password_reset_email

test_token = 'smoketest-reset-token-' + os.urandom(8).hex()
recipient  = '$TEST_EMAIL'

try:
    send_password_reset_email(recipient, 'TestUser', test_token)
    print(f'Password reset email accepted by SMTP server for {recipient}')
    print('Subject: Reset Your DBDA Banking Password')
    print('NOTE: The link in this email contains a synthetic token and will not reset any password.')
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
" 2>&1 || fail "Password reset email test failed"

# ─────────────────────────────────────────────────────────────────────────────
section "13. PRODUCTION HEALTH CHECK"
# ─────────────────────────────────────────────────────────────────────────────
echo "Internal health check:"
docker exec "$BACKEND_CONTAINER" \
  python3 -c "import urllib.request,json; \
    r=urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health',timeout=5); \
    d=json.loads(r.read()); \
    print('status:', d.get('status','?')); \
    print('banking_mode:', d.get('banking_mode','?')); \
    print('financial_execution_enabled:', d.get('financial_execution_enabled','?'))" 2>&1

echo ""
echo "Public health check:"
curl -sf --max-time 15 "https://bank.dbdaenterprisesllc.com/api/v1/health" \
  | python3 -m json.tool 2>&1 || echo "Public health check failed — check Nginx Proxy Manager"

echo ""
echo "Confirming financial_execution_enabled is false:"
FEE=$(curl -sf --max-time 15 "https://bank.dbdaenterprisesllc.com/api/v1/health" \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('financial_execution_enabled'))" \
  2>/dev/null || echo "unknown")
if [[ "$FEE" == "False" ]] || [[ "$FEE" == "false" ]]; then
  ok "financial_execution_enabled is false"
else
  echo "WARNING: financial_execution_enabled = $FEE — investigate before proceeding"
fi

# ─────────────────────────────────────────────────────────────────────────────
section "14. BACKEND LOG CHECK"
# ─────────────────────────────────────────────────────────────────────────────
echo "Recent backend log lines (secrets filtered):"
docker logs "$BACKEND_CONTAINER" --tail=30 2>&1 \
  | grep -v "PASSWORD\|SECRET\|TOKEN\|DATABASE_URL\|POSTGRES_" \
  | tail -30

# ─────────────────────────────────────────────────────────────────────────────
section "15. CONTAINER STATUS"
# ─────────────────────────────────────────────────────────────────────────────
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.RunningFor}}'

# ─────────────────────────────────────────────────────────────────────────────
section "ROLLBACK PROCEDURE (if needed)"
# ─────────────────────────────────────────────────────────────────────────────
echo ""
echo "To roll back this change:"
echo ""
echo "  cp $BACKUP $COMPOSE_FILE"
echo "  docker compose --env-file $ENV_FILE -f $COMPOSE_FILE \\"
echo "    up -d --no-deps --force-recreate backend"
echo ""
echo "This restores the original compose file and recreates the backend."
echo "The database, volumes, and customer data are unaffected by either direction."
echo ""

# ─────────────────────────────────────────────────────────────────────────────
section "DEPLOYMENT COMPLETE"
# ─────────────────────────────────────────────────────────────────────────────
echo ""
echo "Commit deployed : $TARGET_COMMIT"
echo "Compose backup  : $BACKUP"
echo "Test emails sent to: $TEST_EMAIL"
echo ""
echo "CONFIRM:"
echo "  1. Check $TEST_EMAIL inbox for three emails:"
echo "     a. DBDA Banking — SMTP Delivery Test"
echo "     b. Verify Your Email Address | DBDA Enterprises LLC"
echo "     c. Reset Your DBDA Banking Password"
echo "  2. All three should be From: DBDA Enterprises LLC <bank.support@dbdaenterprisesllc.com>"
echo "  3. Check spam folder if not in inbox."
echo ""
echo "If all three arrive, email is confirmed working end-to-end."
echo "If any are missing, run: docker logs $BACKEND_CONTAINER 2>&1 | grep -i 'mail\|smtp\|email'"
