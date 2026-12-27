"""Static validation of deploy_smtp_egress.sh — run before committing."""
import re, sys

with open("deploy_scripts/deploy_smtp_egress.sh", encoding="utf-8", errors="replace") as f:
    content = f.read()
    lines = content.splitlines()

errors = []

# 1. Shebang
if not lines[0].startswith("#!/usr/bin/env bash"):
    errors.append("Line 1: missing shebang")

# 2. set -euo pipefail
if "set -euo pipefail" not in content:
    errors.append("Missing: set -euo pipefail")

# 3. No password slice output (pw[-3:] etc.)
if re.search(r"pw\[-\d+:\]", content) or re.search(r"pw\[:\d+\]", content):
    errors.append("Password slice found — partial password would be printed")

# 4. Boolean-only MAIL_PASSWORD check
if "MAIL_PASSWORD configured" not in content:
    errors.append("Missing: 'MAIL_PASSWORD configured' label")
if "bool(settings.MAIL_PASSWORD)" not in content:
    errors.append("Missing: bool(settings.MAIL_PASSWORD)")

# 5. validate_compose_networks function
if "validate_compose_networks" not in content:
    errors.append("Missing: validate_compose_networks function")

# 6. All three network assignments validated
if '"egress" not in backend_nets' not in content:
    errors.append("Missing: backend egress inclusion check")
if '"egress" in database_nets' not in content:
    errors.append("Missing: database egress exclusion check")
if '"proxy" not in frontend_nets' not in content:
    errors.append("Missing: frontend proxy check")
if '"egress" in frontend_nets' not in content:
    errors.append("Missing: frontend egress exclusion check")

# 7. Rollback trap
if "trap rollback_on_failure EXIT" not in content:
    errors.append("Missing: trap rollback_on_failure EXIT")
if "trap - EXIT" not in content:
    errors.append("Missing: trap disarm at successful end (trap - EXIT)")

# 8. BACKEND_RECREATED flag
if "BACKEND_RECREATED=true" not in content:
    errors.append("Missing: BACKEND_RECREATED=true after container recreate")
if '"$BACKEND_RECREATED" == "true"' not in content:
    errors.append("Missing: BACKEND_RECREATED guard (recreate/reported only when backend was recreated)")

# 9. fail() defined
if not re.search(r"^fail\(\)", content, re.MULTILINE):
    errors.append("Missing: fail() function definition")

# 10. Both email paths present
if "send_welcome_email_with_verification" not in content:
    errors.append("Missing: send_welcome_email_with_verification call")
if "send_password_reset_email" not in content:
    errors.append("Missing: send_password_reset_email call")

# 11. Synthetic tokens not printed
if re.search(r"print.*synthetic_token", content):
    errors.append("synthetic_token is printed — tokens must never be output")

# 12. financial_execution_enabled checked
if "financial_execution_enabled" not in content:
    errors.append("Missing: financial_execution_enabled check")

# 13. Both commits referenced and explained
if "0b469c6" not in content:
    errors.append("Missing: compose commit 0b469c6")
if "7f7bfd8" not in content:
    errors.append("Missing: script commit 7f7bfd8 (with explanation)")

# 14. PYEOF heredoc balance
pyeof_opens  = content.count("<<'PYEOF'")
pyeof_closes = len(re.findall(r"^PYEOF$", content, re.MULTILINE))
if pyeof_opens != pyeof_closes:
    errors.append(
        f"Unmatched PYEOF heredoc: {pyeof_opens} open(s), {pyeof_closes} close(s)"
    )

# 15. .env.production not written to
if re.search(r">\s+.*\.env\.production", content):
    errors.append(".env.production would be overwritten — must not be modified")

# 16. No unset before MAIL_PW_CHECK is used
unset_pos  = content.find("unset MAIL_PW_CHECK")
check_pos  = content.find("MAIL_PW_CHECK")
if unset_pos != -1 and unset_pos < check_pos:
    errors.append("unset MAIL_PW_CHECK appears before the variable is used")

# 17. database container never restarted
if re.search(r"up.*database", content) and "no-deps" not in content:
    errors.append("database service may be restarted — only backend should be recreated")

# ── New checks: rollback reliability (requirements from focused correction) ───

# Extract the rollback_on_failure function body precisely:
# from the definition line 'rollback_on_failure() {' to the next line that is
# exactly '}' at column 0.
_rb_def = re.search(r"^rollback_on_failure\(\)\s*\{", content, re.MULTILINE)
if not _rb_def:
    errors.append("Missing: rollback_on_failure() function definition")
    rollback_body = ""
else:
    _start = _rb_def.end()
    _end = content.find("\n}\n", _start)
    rollback_body = content[_start:_end if _end != -1 else len(content)]

# 18. Rollback waits for health after recreating backend
if "rb_healthy" not in rollback_body:
    errors.append("Missing: health wait loop inside rollback (rb_healthy)")

# 19. Rollback verifies financial_execution_enabled=false
if "financial_execution_enabled" not in rollback_body:
    errors.append("Missing: financial_execution_enabled check inside rollback_on_failure")

# 20. Rollback prints CRITICAL ERROR on each failure path
critical_count = rollback_body.count("CRITICAL ERROR")
if critical_count < 3:
    errors.append(f"Rollback needs at least 3 CRITICAL ERROR messages, found {critical_count}")

# 21. Original exit code is preserved (exit $original_exit, not hardcoded)
if "exit $original_exit" not in rollback_body:
    errors.append("Missing: exit $original_exit — rollback must preserve original failure code")

# 22. No database or frontend restart inside rollback function
if re.search(r"up[^\n]*\bdatabase\b", rollback_body):
    errors.append("Rollback must not restart the database")
if re.search(r"up[^\n]*\bfrontend\b", rollback_body):
    errors.append("Rollback must not restart the frontend")

# ── Focused rollback-semantics checks ────────────────────────────────────────

# 23. COMPOSE_MODIFIED flag declared and set after the compose pull
if "COMPOSE_MODIFIED=false" not in content:
    errors.append("Missing: COMPOSE_MODIFIED=false declaration")
# Locate the standalone assignment line (not comment mentions) and compare
# its line number with the curl overwrite line and its ok() confirmation line.
def _line_of(pattern):
    m = re.search(pattern, content, re.MULTILINE)
    return content[: m.start()].count("\n") + 1 if m else -1

curl_ln = _line_of(r"^curl -sL --fail")
flag_ln = _line_of(r"^COMPOSE_MODIFIED=true$")
ok_ln   = _line_of(r'^ok "docker-compose\.production\.yml fetched')
if not (0 <= curl_ln < flag_ln < ok_ln):
    errors.append(
        f"COMPOSE_MODIFIED=true assignment must sit between curl (L{curl_ln}) "
        f"and its ok() line (L{ok_ln}); found at L{flag_ln}"
    )

# 24. Rollback gate uses COMPOSE_MODIFIED, not BACKEND_RECREATED
_rb_def_pos = content.find("rollback_on_failure() {")
_rb_end = content.find("\n}\n", _rb_def_pos)
_rb_body = content[_rb_def_pos:_rb_end] if _rb_def_pos != -1 else ""
if '"$COMPOSE_MODIFIED" != "true"' not in _rb_body:
    errors.append("Rollback must trigger on COMPOSE_MODIFIED (restore even before backend recreate)")
if '"$BACKEND_RECREATED" != "true"' in _rb_body:
    errors.append("Rollback must not gate on BACKEND_RECREATED for restore")

# 25. Backend recreate inside rollback guarded by BACKEND_RECREATED
if '"$BACKEND_RECREATED" == "true"' not in _rb_body:
    errors.append("Rollback backend recreate must be guarded by BACKEND_RECREATED == true")

# 26. Lineage header includes bb61f94
if "7f7bfd8" not in content or "235c16b" not in content or "bb61f94" not in content:
    errors.append("Script lineage header must list 7f7bfd8 -> 235c16b -> bb61f94")

print(f"Script lines : {len(lines)}")
print(f"Checks run   : 26")
if errors:
    for e in errors:
        print("FAIL:", e)
    sys.exit(1)
else:
    print("All 26 static checks passed.")
