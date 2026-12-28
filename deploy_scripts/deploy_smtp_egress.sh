#!/usr/bin/env bash
# =============================================================================
# DBDA Banking — SMTP egress network deployment
#
# Compose change:  commit 0b469c6  (adds egress network to backend service)
# Script lineage:  7f7bfd8 → 235c16b → bb61f94 → 06a823c → f3e547d → this commit
#                  (scripts are versioned separately from the compose change
#                   they deploy; the compose file is always pulled from the
#                   pinned commit 0b469c6 below)
#
# The compose file at 0b469c6 adds a second Docker network called 'egress'
# (driver: bridge, not internal) and attaches only the backend service to it.
# The database stays on the internal-only 'private' network.  This gives the
# backend outbound TCP connectivity for SMTP without exposing the database.
#
# Steps (all automatic — script stops on any failure):
#   1.  Pre-deployment compose validation (before touching anything)
#   2.  Backup current compose file
#   3.  Pull docker-compose.production.yml from commit 0b469c6
#   4.  Post-pull compose validation (backend/db/frontend networks)
#   5.  Verify .env.production exists; MAIL_PASSWORD set, not a placeholder
#   6.  Verify all MAIL_ variables load inside the backend image (no password output)
#   7.  Install rollback trap (fires automatically if any later step fails)
#   8.  Validate the egress network is Compose-managed (never create it manually)
#   9.  Recreate only the backend container; fail explicitly on non-zero
#       'docker compose up', verify the container exists, then set the
#       recreated flag
#   10. Wait for backend health check
#   11. Test DNS, TCP, STARTTLS, SMTP auth from inside the container
#   12. Send controlled test email
#   13. Test registration verification email code path
#   14. Test password reset email code path
#   15. Production health check (internal + public)
#   16. Backend log check
#   17. Container status summary
#   18. Print rollback command
#
# Safety guarantees:
#   - set -euo pipefail: unhandled errors stop immediately
#   - No password character is ever printed
#   - No customer data is modified
#   - No database migrations run
#   - Database container is never restarted
#   - frontend container is never restarted
#   - financial_execution_enabled stays false
#   - .env.production is never modified or committed
# =============================================================================

set -euo pipefail

# ── Configuration ─────────────────────────────────────────────────────────────
PROJ=/opt/dbda-enterprises/bank
COMPOSE_FILE="$PROJ/docker-compose.production.yml"
ENV_FILE="$PROJ/backend/.env.production"
TARGET_COMMIT="0b469c6"
BACKEND_CONTAINER="bank-backend-1"
BACKUP=""                 # set after backup is created; used by rollback trap
COMPOSE_MODIFIED=false     # set to true once curl overwrites the compose file
BACKEND_UP_ATTEMPTED=false  # set to true immediately before 'docker compose up'
BACKEND_RECREATED=false     # set to true only after up succeeds AND container exists

TEST_EMAIL="${SMTP_TEST_RECIPIENT:-}"

# ── Helpers ───────────────────────────────────────────────────────────────────
fail() {
    local msg="$*"
    echo ""
    echo "STOP: $msg"
    if [[ "$COMPOSE_MODIFIED" == "true" ]]; then
        echo "NOTE: The production compose file was already overwritten before this failure."
        echo "      The rollback trap will restore the backed-up compose file."
        if [[ "$BACKEND_RECREATED" == "true" ]]; then
            echo "      The backend was also recreated; rollback will recreate it again"
            echo "      from the restored compose file and verify health."
        elif [[ "$BACKEND_UP_ATTEMPTED" == "true" ]]; then
            echo "      Backend recreation was ATTEMPTED but did not complete cleanly;"
            echo "      rollback will reconcile the backend container from the restored"
            echo "      compose file and verify health."
        else
            echo "      The backend was never recreated, so rollback restores the file only"
            echo "      and leaves the running backend untouched."
        fi
    else
        echo "NOTE: The production compose file was NOT yet modified and no service was"
        echo "      changed. Rollback has nothing to restore."
    fi
    exit 1
}
ok()      { echo "  OK: $*"; }
section() {
    echo ""
    echo "══════════════════════════════════════════════"
    echo "  $*"
    echo "══════════════════════════════════════════════"
}

# ── Require test recipient ────────────────────────────────────────────────────
if [[ -z "$TEST_EMAIL" ]]; then
    echo ""
    echo "ERROR: Set SMTP_TEST_RECIPIENT before running."
    echo ""
    echo "  export SMTP_TEST_RECIPIENT=you@yourdomain.com"
    echo "  bash deploy_scripts/deploy_smtp_egress.sh"
    echo ""
    exit 1
fi

cd "$PROJ"

# ── Compose network validator (used before and after pull) ────────────────────
validate_compose_networks() {
    local label="$1"
    python3 - "$COMPOSE_FILE" <<'PYEOF'
import sys, yaml

path = sys.argv[1]
with open(path) as f:
    c = yaml.safe_load(f)

services = c.get("services", {})
errors = []

def nets(svc):
    n = services.get(svc, {}).get("networks", [])
    # networks can be a list or a dict
    return list(n) if isinstance(n, list) else list(n.keys())

backend_nets  = nets("backend")
database_nets = nets("database")
frontend_nets = nets("frontend")

# backend must be on private AND egress
if "private" not in backend_nets:
    errors.append(f"backend.networks missing 'private': {backend_nets}")
if "egress" not in backend_nets:
    errors.append(f"backend.networks missing 'egress': {backend_nets}")

# database must be on private ONLY — not egress
if "private" not in database_nets:
    errors.append(f"database.networks missing 'private': {database_nets}")
if "egress" in database_nets:
    errors.append(f"database.networks must NOT include 'egress': {database_nets}")

# frontend must be on private AND proxy (unchanged)
if "private" not in frontend_nets:
    errors.append(f"frontend.networks missing 'private': {frontend_nets}")
if "proxy" not in frontend_nets:
    errors.append(f"frontend.networks missing 'proxy': {frontend_nets}")
if "egress" in frontend_nets:
    errors.append(f"frontend.networks must NOT include 'egress': {frontend_nets}")

# egress network definition must exist and not be internal
net_defs = c.get("networks", {})
if "egress" not in net_defs:
    errors.append("networks.egress definition missing from compose file")
else:
    if net_defs["egress"].get("internal") is True:
        errors.append("networks.egress must NOT be internal:true")

print(f"  backend  networks: {backend_nets}")
print(f"  database networks: {database_nets}")
print(f"  frontend networks: {frontend_nets}")

if errors:
    for e in errors:
        print(f"  VALIDATION FAIL: {e}")
    sys.exit(1)

print("  All network assignments are correct.")
PYEOF
    local rc=$?
    if [[ $rc -ne 0 ]]; then
        fail "Compose network validation failed ($label) — see output above"
    fi
    ok "Compose network validation passed ($label)"
}

# ── Rollback trap ─────────────────────────────────────────────────────────────
# Installed after the backup is created (step 2).  Fires on ANY non-zero exit
# once the production compose file has been overwritten (COMPOSE_MODIFIED=true),
# including failures that occur BEFORE backend recreation.  Behavior:
#   - always restores the backed-up compose file
#   - recreates the backend when this deployment recreated it or attempted a
#     recreation that did not complete cleanly (BACKEND_RECREATED=true or
#     BACKEND_UP_ATTEMPTED=true); a compose-only failure leaves the running
#     backend untouched
#   - never restarts or recreates the database or frontend
#   - after any backend recreate it waits up to 60 s for health and confirms
#     financial_execution_enabled=false
#   - prints CRITICAL ERROR with exact manual recovery commands on failure
#   - preserves the original deployment failure exit code on every path
rollback_on_failure() {
    local original_exit=$?

    # Only act on non-zero exits after the compose file was modified.
    if [[ $original_exit -eq 0 ]]; then
        return
    fi
    if [[ "$COMPOSE_MODIFIED" != "true" ]]; then
        return
    fi

    echo ""
    echo "══════════════════════════════════════════════"
    echo "  AUTOMATIC ROLLBACK (backend only)"
    echo "══════════════════════════════════════════════"
    echo "  Deployment failed with exit code $original_exit."
    echo "  Database and frontend will NOT be touched."
    echo ""

    # ── Guard: backup file must exist ────────────────────────────────────────
    if [[ -z "$BACKUP" ]] || [[ ! -f "$BACKUP" ]]; then
        echo "CRITICAL ERROR: backup file not found at '${BACKUP:-<unset>}'"
        echo ""
        echo "Manual recovery commands:"
        echo "  1. Inspect current state:"
        echo "       docker ps"
        echo "       docker logs $BACKEND_CONTAINER --tail=40"
        echo "  2. If the previous compose file is available elsewhere:"
        echo "       cp <previous-backup> $COMPOSE_FILE"
        echo "       docker compose --env-file $ENV_FILE -f $COMPOSE_FILE \\"
        echo "         up -d --no-deps --force-recreate backend"
        echo "  3. Verify:"
        echo "       docker inspect --format='{{.State.Health.Status}}' $BACKEND_CONTAINER"
        # Exit with the original failure code, not 0.
        exit $original_exit
    fi

    # ── Restore the backed-up compose file ───────────────────────────────────
    echo "  Restoring compose file from: $BACKUP"
    if ! cp "$BACKUP" "$COMPOSE_FILE"; then
        echo "CRITICAL ERROR: could not restore compose file from $BACKUP"
        echo ""
        echo "Manual recovery commands:"
        echo "  cp $BACKUP $COMPOSE_FILE"
        echo "  docker compose --env-file $ENV_FILE -f $COMPOSE_FILE \\"
        echo "    up -d --no-deps --force-recreate backend"
        exit $original_exit
    fi
    echo "  Compose file restored."

    # ── Recreate backend if this deployment changed or attempted to change it
    if [[ "$BACKEND_RECREATED" == "true" || "$BACKEND_UP_ATTEMPTED" == "true" ]]; then
        echo "  Recreating backend container..."
        if [[ "$BACKEND_RECREATED" == "true" ]]; then
            echo "  Reason: backend was recreated by this deployment."
        else
            echo "  Reason: backend recreation was attempted and did not complete"
            echo "          cleanly — reconciling the container from the restored"
            echo "          compose file."
        fi
        if ! docker compose --env-file "$ENV_FILE" \
                -f "$COMPOSE_FILE" \
                up -d --no-deps --force-recreate backend 2>&1; then
            echo ""
            echo "CRITICAL ERROR: rollback container recreate failed."
            echo ""
            echo "Manual recovery commands:"
            echo "  docker compose --env-file $ENV_FILE -f $COMPOSE_FILE \\"
            echo "    up -d --no-deps --force-recreate backend"
            echo "  docker logs $BACKEND_CONTAINER --tail=40"
            exit $original_exit
        fi
        echo "  Backend container recreated."
    else
        echo "  Backend was never recreated by this deployment;"
        echo "  the running backend is left untouched (no restart)."
    fi

    # ── Wait for backend health after rollback (up to 60 s) ──────────────────
    echo "  Waiting for backend health after rollback (up to 60 seconds)..."
    local rb_healthy=false
    for i in $(seq 1 12); do
        local h
        h=$(docker inspect --format='{{.State.Health.Status}}' \
            "$BACKEND_CONTAINER" 2>/dev/null || echo "unknown")
        echo "    attempt $i/12: $h"
        if [[ "$h" == "healthy" ]]; then
            rb_healthy=true
            break
        fi
        sleep 5
    done

    if [[ "$rb_healthy" != "true" ]]; then
        echo ""
        echo "CRITICAL ERROR: backend did not become healthy after rollback."
        echo ""
        echo "Manual recovery commands:"
        echo "  docker logs $BACKEND_CONTAINER --tail=40 \\"
        echo "    | grep -v 'PASSWORD\\|SECRET\\|TOKEN'"
        echo "  docker compose --env-file $ENV_FILE -f $COMPOSE_FILE \\"
        echo "    up -d --no-deps --force-recreate backend"
        echo "  docker inspect --format='{{{{.State.Health.Status}}}}' $BACKEND_CONTAINER"
        exit $original_exit
    fi
    echo "  Backend is healthy after rollback."

    # ── Verify financial_execution_enabled=false after rollback ──────────────
    echo "  Verifying financial_execution_enabled=false..."
    local fee
    fee=$(docker exec "$BACKEND_CONTAINER" \
        python3 -c "
import urllib.request, json
try:
    r = urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=5)
    d = json.loads(r.read())
    print(str(d.get('financial_execution_enabled', 'unknown')).lower())
except Exception as e:
    print('error:' + str(e))
" 2>/dev/null || echo "error:exec_failed")

    if [[ "$fee" == "false" ]]; then
        echo "  financial_execution_enabled=false  OK"
    else
        echo ""
        echo "CRITICAL ERROR: financial_execution_enabled is not false after rollback."
        echo "  Returned value: $fee"
        echo ""
        echo "Manual recovery commands:"
        echo "  docker exec $BACKEND_CONTAINER \\"
        echo "    python3 -c \"import urllib.request,json; \\"
        echo "    r=urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health'); \\"
        echo "    print(json.loads(r.read()))\""
        exit $original_exit
    fi

    echo ""
    echo "  Rollback complete."
    echo "  Database and frontend were not touched."
    echo ""
    echo "  Rollback summary:"
    echo "    Compose file restored from : $BACKUP"
    echo "    Backend health             : healthy"
    echo "    financial_execution_enabled: false"
    echo ""
    echo "  Original deployment failure exit code: $original_exit"

    # Exit with the original failure code so the caller knows deployment failed.
    exit $original_exit
}

# ─────────────────────────────────────────────────────────────────────────────
section "1. PRE-DEPLOYMENT COMPOSE VALIDATION (current file, before any change)"
# ─────────────────────────────────────────────────────────────────────────────
# This runs against the file already on disk.  The current production file
# does NOT yet have egress, so we only check that the file is parseable and
# the database is on private-only.  Full network validation runs after pull.
[[ -f "$COMPOSE_FILE" ]] || fail "Compose file not found at $COMPOSE_FILE"
python3 -c "
import yaml, sys
with open('$COMPOSE_FILE') as f:
    c = yaml.safe_load(f)
db_nets = c.get('services',{}).get('database',{}).get('networks',[])
db_nets = list(db_nets) if isinstance(db_nets, list) else list(db_nets.keys())
print('  Current database.networks:', db_nets)
if 'egress' in db_nets:
    print('  ERROR: database already attached to egress — investigate')
    sys.exit(1)
print('  Current compose file is parseable and database is not on egress.')
" || fail "Pre-deployment compose check failed"
ok "Pre-deployment compose check passed"

# ─────────────────────────────────────────────────────────────────────────────
section "2. BACKUP CURRENT COMPOSE FILE"
# ─────────────────────────────────────────────────────────────────────────────
TS=$(date -u +%Y%m%dT%H%MZ)
BACKUP="${COMPOSE_FILE}.bak.${TS}"
cp "$COMPOSE_FILE" "$BACKUP"
ok "Backed up to: $BACKUP"

# Install rollback trap now that BACKUP path is set.
trap rollback_on_failure EXIT

# ─────────────────────────────────────────────────────────────────────────────
section "3. PULL docker-compose.production.yml FROM COMMIT $TARGET_COMMIT"
# ─────────────────────────────────────────────────────────────────────────────
# We fetch only the compose file from the specific commit.
# This does NOT alter the git working tree or HEAD.
# The script lineage is listed in the header; the compose change itself lives
# at 0b469c6, which is also the pin used below so exactly the reviewed compose
# change is deployed.
# The download is ATOMIC: curl writes to a temp file and only a successful
# download is moved over the production compose file.  A failed or partial
# curl therefore never truncates the production file, and COMPOSE_MODIFIED is
# set only after the move.
TMP_COMPOSE="${COMPOSE_FILE}.download.$$"
rm -f "$TMP_COMPOSE"
curl -sL --fail \
    "https://raw.githubusercontent.com/stsworkbox/Capital-Premium-Financing-Inc/${TARGET_COMMIT}/docker-compose.production.yml" \
    -o "$TMP_COMPOSE"
mv -f "$TMP_COMPOSE" "$COMPOSE_FILE"
# From this point the production compose file on disk differs from the backup;
# any later failure must restore it.
COMPOSE_MODIFIED=true
ok "docker-compose.production.yml fetched from commit $TARGET_COMMIT"

# ─────────────────────────────────────────────────────────────────────────────
section "4. POST-PULL COMPOSE NETWORK VALIDATION"
# ─────────────────────────────────────────────────────────────────────────────
# Full validation: backend on [private,egress], database on [private] only,
# frontend on [private,proxy], egress network defined and not internal.
validate_compose_networks "post-pull"

# ─────────────────────────────────────────────────────────────────────────────
section "5. VERIFY .env.production — FILE EXISTS, PASSWORD NOT A PLACEHOLDER"
# ─────────────────────────────────────────────────────────────────────────────
[[ -f "$ENV_FILE" ]] || fail ".env.production not found at $ENV_FILE"

# Read password into variable; check it; unset immediately.
MAIL_PW_CHECK=$(grep "^MAIL_PASSWORD=" "$ENV_FILE" | cut -d= -f2- || true)
if [[ -z "$MAIL_PW_CHECK" ]]; then
    unset MAIL_PW_CHECK
    fail "MAIL_PASSWORD is empty in $ENV_FILE"
fi
if echo "$MAIL_PW_CHECK" | grep -qiE \
    "^REPLACE_|^replace|^your[-_]|^YOUR_|^smtp\.yourprovider|^ENTER_|^<"; then
    unset MAIL_PW_CHECK
    fail "MAIL_PASSWORD looks like a placeholder — set the real mailbox password in $ENV_FILE"
fi
unset MAIL_PW_CHECK
ok "MAIL_PASSWORD is set and is not a placeholder (value not shown)"

# Also confirm the other five MAIL fields are non-placeholder.
for VAR in MAIL_FROM MAIL_SERVER MAIL_USERNAME; do
    VAL=$(grep "^${VAR}=" "$ENV_FILE" | cut -d= -f2- || true)
    if [[ -z "$VAL" ]] || echo "$VAL" | grep -qiE "^REPLACE_|^replace"; then
        fail "$VAR is empty or still a placeholder in $ENV_FILE"
    fi
done
ok "MAIL_FROM, MAIL_SERVER, MAIL_USERNAME all set in .env.production"

# ─────────────────────────────────────────────────────────────────────────────
section "6. VERIFY MAIL_ VARIABLES LOAD INSIDE BACKEND CONTAINER IMAGE"
# ─────────────────────────────────────────────────────────────────────────────
# Runs a one-shot container from the existing backend image (no rebuild).
# MAIL_PASSWORD is verified with a boolean check only — no characters are printed.
docker compose --env-file "$ENV_FILE" \
    -f "$COMPOSE_FILE" \
    run --rm --no-deps backend \
    python3 -c "
from app.core.config import settings
import sys

PLACEHOLDER_PREFIXES = ('REPLACE_', 'replace', 'your-', 'YOUR_', 'smtp.yourprovider')

def is_placeholder(v):
    return not v or any(v.startswith(p) for p in PLACEHOLDER_PREFIXES)

issues = []

print('MAIL_SERVER           :', settings.MAIL_SERVER)
print('MAIL_PORT             :', settings.MAIL_PORT)
print('MAIL_USERNAME         :', settings.MAIL_USERNAME)
print('MAIL_FROM             :', settings.MAIL_FROM)
print('MAIL_TLS              :', settings.MAIL_TLS)
print('MAIL_SSL              :', settings.MAIL_SSL)
print('MAIL_PASSWORD configured:', bool(settings.MAIL_PASSWORD))

if is_placeholder(settings.MAIL_SERVER):   issues.append('MAIL_SERVER is not configured')
if is_placeholder(settings.MAIL_USERNAME): issues.append('MAIL_USERNAME is not configured')
if is_placeholder(settings.MAIL_FROM):     issues.append('MAIL_FROM is not configured')
if not settings.MAIL_PASSWORD or is_placeholder(settings.MAIL_PASSWORD):
    issues.append('MAIL_PASSWORD is not configured')
if settings.MAIL_SERVER != 'mail.privateemail.com':
    issues.append(f'MAIL_SERVER expected mail.privateemail.com, got: {settings.MAIL_SERVER}')
if str(settings.MAIL_PORT) != '587':
    issues.append(f'MAIL_PORT expected 587, got: {settings.MAIL_PORT}')
if not settings.MAIL_TLS:
    issues.append('MAIL_TLS must be true for STARTTLS on port 587')
if settings.MAIL_SSL:
    issues.append('MAIL_SSL must be false when using STARTTLS')

if issues:
    for i in issues:
        print('ISSUE:', i)
    sys.exit(1)

print('All MAIL_ variables verified inside container.')
" 2>&1 || fail "MAIL variable verification failed — fix .env.production then re-run"

# ─────────────────────────────────────────────────────────────────────────────
section "7. VALIDATE EGRESS NETWORK IS COMPOSE-MANAGED (no manual creation)"
# ─────────────────────────────────────────────────────────────────────────────
# The egress network in the pinned compose file (commit 0b469c6) is declared
# as a plain bridge network WITHOUT 'external: true', so it is Compose-managed.
# Compose itself creates <project>_egress during 'docker compose up'; creating
# it manually with 'docker network create' would produce a network Compose does
# not own and can conflict with its own lifecycle.  We therefore only VALIDATE
# the resolved Compose configuration here and never create the network.
docker compose --env-file "$ENV_FILE" \
    -f "$COMPOSE_FILE" \
    config --format json 2>/dev/null | \
python3 -c "
import sys, json

try:
    cfg = json.load(sys.stdin)
except Exception as e:
    print('VALIDATION FAIL: docker compose config could not be parsed:', e)
    sys.exit(1)

networks = cfg.get('networks', {}) or {}
entry = networks.get('egress')

if entry is None:
    print('VALIDATION FAIL: egress network missing from resolved compose config')
    sys.exit(1)

if entry.get('external'):
    print('VALIDATION FAIL: egress network resolved as external — the pinned')
    print('compose file declares it as Compose-managed; inspect the compose file')
    print('at the pinned commit before proceeding.')
    sys.exit(1)

driver = entry.get('driver')
if driver not in (None, 'bridge'):
    print('VALIDATION FAIL: egress network driver is', driver, '— expected bridge')
    sys.exit(1)

resolved_name = entry.get('name', '<project>_egress')
print('  egress network      : Compose-managed (external flag not set)')
print('  resolved network name:', resolved_name)
print('  creation owner      : docker compose up (step 8) — no manual create')
" || fail "Egress network is not validated as Compose-managed — see output above"

# ─────────────────────────────────────────────────────────────────────────────
section "8. RECREATE BACKEND ONLY (database and frontend are not touched)"
# ─────────────────────────────────────────────────────────────────────────────
echo "Container status before recreate:"
docker ps --format 'table {{.Names}}\t{{.Status}}' | grep -E "bank-|NAMES" || true

# Record that recreation was attempted BEFORE running 'up', so the rollback
# trap also reconciles a partially completed recreation (compose may replace
# the container and still return non-zero).
BACKEND_UP_ATTEMPTED=true

if ! docker compose --env-file "$ENV_FILE" \
        -f "$COMPOSE_FILE" \
        up -d --no-deps --force-recreate backend 2>&1; then
    echo ""
    echo "  Backend recreation FAILED: docker compose up returned a non-zero status."
    echo "  The rollback trap will restore the compose file and, because a"
    echo "  recreation was attempted, reconcile the backend container."
    fail "Backend recreation failed — docker compose up exited non-zero"
fi

# Verify the recreated backend container actually exists before declaring
# success; only then is BACKEND_RECREATED set (rollback recreate guard).
if ! docker container inspect "$BACKEND_CONTAINER" >/dev/null 2>&1; then
    echo ""
    echo "  Backend container $BACKEND_CONTAINER does not exist after 'up' returned success."
    echo "  The rollback trap will restore the compose file; the recreation-attempt"
    echo "  flag remains set so the backend is reconciled if it partially appeared."
    fail "Backend container missing after docker compose up"
fi

BACKEND_RECREATED=true
ok "Backend container recreated and verified to exist (rollback trap is active)"

# ─────────────────────────────────────────────────────────────────────────────
section "9. WAIT FOR BACKEND HEALTH CHECK (up to 90 seconds)"
# ─────────────────────────────────────────────────────────────────────────────
for i in $(seq 1 18); do
    HEALTH=$(docker inspect --format='{{.State.Health.Status}}' \
        "$BACKEND_CONTAINER" 2>/dev/null || echo "unknown")
    echo "  attempt $i/18: $HEALTH"
    if [[ "$HEALTH" == "healthy" ]]; then
        ok "Backend is healthy"
        break
    fi
    if [[ $i -eq 18 ]]; then
        echo ""
        echo "Backend startup logs (last 40 lines, secrets filtered):"
        docker logs "$BACKEND_CONTAINER" --tail=40 2>&1 \
            | grep -v "PASSWORD\|SECRET\|TOKEN\|DATABASE_URL\|POSTGRES_" || true
        fail "Backend did not become healthy after 90 seconds — rollback will fire"
    fi
    sleep 5
done

# ─────────────────────────────────────────────────────────────────────────────
section "10. TEST DNS, TCP, STARTTLS, SMTP AUTH FROM INSIDE CONTAINER"
# ─────────────────────────────────────────────────────────────────────────────
# Each layer is tested and reported independently so failures are unambiguous.
docker compose --env-file "$ENV_FILE" \
    -f "$COMPOSE_FILE" \
    run --rm --no-deps backend \
    python3 -c "
import socket, smtplib, os, sys

host  = os.environ['MAIL_SERVER']
port  = int(os.environ['MAIL_PORT'])
user  = os.environ['MAIL_USERNAME']
pw    = os.environ['MAIL_PASSWORD']
steps = []
abort = False

# 1. DNS
try:
    ip = socket.gethostbyname(host)
    steps.append(f'DNS  OK : {host} -> {ip}')
except Exception as e:
    steps.append(f'DNS  FAIL: {e}')
    abort = True

# 2. TCP (only attempt if DNS resolved)
if not abort:
    try:
        s = socket.create_connection((host, port), timeout=15)
        s.close()
        steps.append(f'TCP  OK : connected to {host}:{port}')
    except Exception as e:
        steps.append(f'TCP  FAIL: {e}')
        abort = True

# 3. SMTP: STARTTLS then login (only attempt if TCP succeeded)
if not abort:
    try:
        srv = smtplib.SMTP(host, port, timeout=30)
        srv.ehlo()
        srv.starttls()
        srv.ehlo()
        steps.append('TLS  OK : STARTTLS established')
        srv.login(user, pw)
        steps.append('AUTH OK : SMTP login succeeded')
        srv.quit()
        steps.append('SMTP OK : connection closed cleanly')
    except smtplib.SMTPAuthenticationError as e:
        steps.append(f'AUTH FAIL: wrong credentials (code {e.smtp_code}) — re-check MAIL_PASSWORD')
        abort = True
    except smtplib.SMTPConnectError as e:
        steps.append(f'TLS  FAIL: could not connect — {e}')
        abort = True
    except Exception as e:
        steps.append(f'SMTP FAIL: {type(e).__name__}: {e}')
        abort = True

for s in steps:
    print(s)

if abort:
    sys.exit(1)
" 2>&1 || fail "SMTP test failed — check output above; rollback will fire"

# ─────────────────────────────────────────────────────────────────────────────
section "11. SEND CONTROLLED TEST EMAIL"
# ─────────────────────────────────────────────────────────────────────────────
echo "Sending SMTP delivery test to: $TEST_EMAIL"

docker compose --env-file "$ENV_FILE" \
    -f "$COMPOSE_FILE" \
    run --rm --no-deps backend \
    python3 -c "
import smtplib, os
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
    'If you received this, SMTP is confirmed working from the backend container.\n\n'
    '— DBDA Enterprises LLC',
    'plain', 'utf-8'
))
msg.attach(MIMEText(
    '<html><body style=\"font-family:sans-serif;padding:24px;\">'
    '<h2 style=\"color:#0f172a\">DBDA Banking — SMTP Delivery Test</h2>'
    '<p>This is a controlled delivery test from the DBDA Banking platform.</p>'
    '<p>If you received this, SMTP is confirmed working from the backend container.</p>'
    '<p style=\"color:#94a3b8;font-size:12px;\">DBDA Enterprises LLC — Demonstration platform. No real funds are transferred.</p>'
    '</body></html>',
    'html', 'utf-8'
))

srv = smtplib.SMTP(host, port, timeout=30)
srv.ehlo(); srv.starttls(); srv.ehlo()
srv.login(user, pw)
srv.sendmail(sender, [recipient], msg.as_string())
srv.quit()
print(f'SMTP server accepted message for delivery to {recipient}')
" 2>&1 || fail "Test email was rejected — check SMTP output above; rollback will fire"

echo "  Expected in inbox: From: DBDA Enterprises LLC <bank.support@dbdaenterprisesllc.com>"
echo "  Expected subject : DBDA Banking — SMTP Delivery Test"

# ─────────────────────────────────────────────────────────────────────────────
section "12. TEST REGISTRATION VERIFICATION EMAIL CODE PATH"
# ─────────────────────────────────────────────────────────────────────────────
# Uses a synthetic token — no user record is created or modified.
# The token is never printed.
docker compose --env-file "$ENV_FILE" \
    -f "$COMPOSE_FILE" \
    run --rm --no-deps backend \
    python3 -c "
import os, sys
from app.utils.email import send_welcome_email_with_verification

synthetic_token = 'smoketest-verify-' + os.urandom(8).hex()
recipient       = '$TEST_EMAIL'

try:
    send_welcome_email_with_verification(recipient, 'DeliveryTest', synthetic_token)
    print(f'Verification email accepted for {recipient}')
    print('Subject: Verify Your Email Address | DBDA Enterprises LLC')
    print('NOTE: synthetic token — link will not verify any real account')
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
" 2>&1 || fail "Verification email code path failed — rollback will fire"

# ─────────────────────────────────────────────────────────────────────────────
section "13. TEST PASSWORD RESET EMAIL CODE PATH"
# ─────────────────────────────────────────────────────────────────────────────
# Uses a synthetic token — no password is changed.
# The token is never printed.
docker compose --env-file "$ENV_FILE" \
    -f "$COMPOSE_FILE" \
    run --rm --no-deps backend \
    python3 -c "
import os, sys
from app.utils.email import send_password_reset_email

synthetic_token = 'smoketest-reset-' + os.urandom(8).hex()
recipient       = '$TEST_EMAIL'

try:
    send_password_reset_email(recipient, 'DeliveryTest', synthetic_token)
    print(f'Password reset email accepted for {recipient}')
    print('Subject: Reset Your DBDA Banking Password')
    print('NOTE: synthetic token — link will not reset any real password')
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
" 2>&1 || fail "Password reset email code path failed — rollback will fire"

# ─────────────────────────────────────────────────────────────────────────────
section "14. PRODUCTION HEALTH CHECK"
# ─────────────────────────────────────────────────────────────────────────────
echo "Internal health (direct to container):"
docker exec "$BACKEND_CONTAINER" \
    python3 -c "
import urllib.request, json
r = urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=5)
d = json.loads(r.read())
print('  status                   :', d.get('status', '?'))
print('  banking_mode             :', d.get('banking_mode', '?'))
print('  financial_execution_enabled:', d.get('financial_execution_enabled', '?'))
" 2>&1

echo ""
echo "Public health (via Nginx Proxy Manager):"
curl -sf --max-time 15 "https://bank.dbdaenterprisesllc.com/api/v1/health" \
    | python3 -m json.tool 2>&1 \
    || echo "  WARNING: public health check did not respond — Nginx Proxy Manager may need attention"

echo ""
FEE=$(curl -sf --max-time 15 "https://bank.dbdaenterprisesllc.com/api/v1/health" \
    | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('financial_execution_enabled','unknown'))" \
    2>/dev/null || echo "unknown")
if [[ "$FEE" == "False" ]] || [[ "$FEE" == "false" ]]; then
    ok "financial_execution_enabled is false"
else
    echo "  WARNING: financial_execution_enabled = $FEE — investigate"
fi

# ─────────────────────────────────────────────────────────────────────────────
section "15. BACKEND LOG CHECK (last 30 lines, secrets filtered)"
# ─────────────────────────────────────────────────────────────────────────────
docker logs "$BACKEND_CONTAINER" --tail=30 2>&1 \
    | grep -v "PASSWORD\|SECRET\|TOKEN\|DATABASE_URL\|POSTGRES_" \
    | tail -30

# ─────────────────────────────────────────────────────────────────────────────
section "16. CONTAINER STATUS"
# ─────────────────────────────────────────────────────────────────────────────
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.RunningFor}}'

# Disarm the rollback trap — all steps passed.
trap - EXIT

# ─────────────────────────────────────────────────────────────────────────────
section "ROLLBACK COMMAND (keep this output)"
# ─────────────────────────────────────────────────────────────────────────────
echo ""
echo "  cp \"$BACKUP\" \"$COMPOSE_FILE\""
echo "  docker compose --env-file \"$ENV_FILE\" -f \"$COMPOSE_FILE\" \\"
echo "    up -d --no-deps --force-recreate backend"
echo ""
echo "  This restores the pre-deployment compose file and recreates only the backend."
echo "  The database container, volumes, and all customer data are not affected."

# ─────────────────────────────────────────────────────────────────────────────
section "DEPLOYMENT COMPLETE"
# ─────────────────────────────────────────────────────────────────────────────
echo ""
echo "  Compose commit deployed : $TARGET_COMMIT"
echo "  Compose backup          : $BACKUP"
echo "  Test emails sent to     : $TEST_EMAIL"
echo ""
echo "CONFIRM INBOX RECEIPT:"
echo "  Check $TEST_EMAIL for three emails:"
echo "    1. DBDA Banking — SMTP Delivery Test"
echo "    2. Verify Your Email Address | DBDA Enterprises LLC"
echo "    3. Reset Your DBDA Banking Password"
echo "  All three should show:"
echo "    From: DBDA Enterprises LLC <bank.support@dbdaenterprisesllc.com>"
echo "  Check spam if not in inbox."
echo ""
echo "  If any email is missing:"
echo "    docker logs $BACKEND_CONTAINER 2>&1 | grep -i 'mail\\|smtp\\|email\\|sent\\|failed'"
