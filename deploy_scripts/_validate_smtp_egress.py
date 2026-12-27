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
if '"$BACKEND_RECREATED" != "true"' not in content:
    errors.append("Missing: BACKEND_RECREATED guard in rollback_on_failure")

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

print(f"Script lines : {len(lines)}")
print(f"Checks run   : 17")
if errors:
    for e in errors:
        print("FAIL:", e)
    sys.exit(1)
else:
    print("All 17 static checks passed.")
