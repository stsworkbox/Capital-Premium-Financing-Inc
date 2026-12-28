"""Structural shell syntax check for deploy_smtp_egress.sh.

No bash binary exists on this Windows host, so this performs a lexer-style
structural validation with a real quote/backslash state machine:

  - heredoc open/close marker matching (content skipped entirely)
  - double/single quote state tracked ACROSS lines, honoring backslash escapes
    (so multi-line `python3 -c "..."` blocks and `echo "... \\"` continuations
    are handled correctly instead of being flagged line-by-line)
  - brace balance outside quotes and comments
  - if/then/fi, for/while/do/done, case/esac keyword pairing outside quotes
  - function definitions present and well-formed
  - rollback_on_failure: every exit uses $original_exit and no password material
"""
import re
import sys

PATH = "deploy_scripts/deploy_smtp_egress.sh"
src = open(PATH, encoding="utf-8", errors="replace").read()
lines = src.splitlines()
errors = []

# ── Pass 1: heredoc extraction ────────────────────────────────────────────────
heredoc_re = re.compile(r"<<-?\s*(['\"])([A-Z]+)\1")
in_heredoc = None
heredoc_bad = False
code_lines = []          # (line_number, text) for shell lines only

for idx, raw in enumerate(lines, start=1):
    if in_heredoc is not None:
        if raw.strip() == in_heredoc:
            in_heredoc = None
        continue
    m = heredoc_re.search(raw)
    if m:
        in_heredoc = m.group(2)
        # keep the opening line for quote/brace scanning
        code_lines.append((idx, raw))
        continue
    code_lines.append((idx, raw))

if in_heredoc is not None:
    errors.append(f"Unterminated heredoc: missing closing marker '{in_heredoc}'")

# ── Pass 2: quote state machine across lines ─────────────────────────────────
in_dquote = False
in_squote = False
brace_depth = 0
shell_tokens = []         # accumulated unquoted shell text for keyword pairing

for idx, raw in code_lines:
    # Strip full-line comments when not inside any quote.
    if not in_dquote and not in_squote and raw.lstrip().startswith("#"):
        continue

    i = 0
    unquoted_chars = []

    while i < len(raw):
        ch = raw[i]

        if in_dquote:
            if ch == "\\":
                i += 2                     # skip escaped char inside dquote
                continue
            if ch == '"':
                in_dquote = False
            # Quoted content (python -c bodies, echo message text) is NOT
            # appended to the token stream — keyword pairing and brace balance
            # must see unquoted shell syntax only.
            i += 1
            continue

        if in_squote:
            if ch == "'":
                in_squote = False
            i += 1
            continue

        # Not inside any quote.
        if ch == "\\":
            i += 2                         # escaped char (line continuation ok)
            continue
        if ch == "#":
            break                          # comment begins; rest of line ignored
        if ch == '"':
            in_dquote = True
            i += 1
            continue
        if ch == "'":
            in_squote = True
            i += 1
            continue
        unquoted_chars.append(ch)
        i += 1

    # Brace balance only on unquoted, non-comment shell text.
    text = "".join(unquoted_chars)
    brace_depth += text.count("{") - text.count("}")
    shell_tokens.append((idx, text))

if in_dquote:
    errors.append("File ends inside an unterminated double-quoted string")
if in_squote:
    errors.append("File ends inside an unterminated single-quoted string")
if brace_depth != 0:
    errors.append(f"Brace imbalance across file: net {brace_depth} (expected 0)")

# ── Pass 3: keyword pairing — strict per-shell-line token histogram ──────────
# Only lines that survived quote/heredoc stripping are counted here, so python
# block content cannot leak into the counts.
KW_RE = re.compile(r"\b(if|elif|then|else|fi|for|while|do|done|case|esac)\b")
kw_lines = {kw: [] for kw in
            ("if", "elif", "then", "else", "fi", "for", "while",
             "do", "done", "case", "esac")}
for idx, text in shell_tokens:
    stripped = text.strip()
    for m in KW_RE.finditer(stripped):
        kw_lines[m.group(1)].append((idx, stripped[:70]))

if_n    = len(kw_lines["if"])
elif_n  = len(kw_lines["elif"])
then_n  = len(kw_lines["then"])
fi_n    = len(kw_lines["fi"])
for_n   = len(kw_lines["for"])
while_n = len(kw_lines["while"])
do_n    = len(kw_lines["do"])
done_n  = len(kw_lines["done"])
case_n  = len(kw_lines["case"])
esac_n  = len(kw_lines["esac"])
loops   = for_n + while_n

if if_n != fi_n:
    errors.append(f"if/fi mismatch: {if_n} if vs {fi_n} fi")
    for lid, txt in kw_lines["if"]:
        errors.append(f"    if  L{lid}: {txt}")
    for lid, txt in kw_lines["fi"]:
        errors.append(f"    fi  L{lid}: {txt}")
# each if and each elif requires one then; else is optional.
if if_n + elif_n != then_n:
    errors.append(f"if+elif/then mismatch: {if_n}+{elif_n} vs {then_n} then")
    for lid, txt in kw_lines["then"]:
        errors.append(f"    then L{lid}: {txt}")
if loops != done_n:
    errors.append(f"loop/done mismatch: {loops} loop starts vs {done_n} done")
    for lid, txt in kw_lines["for"] + kw_lines["while"]:
        errors.append(f"    loop L{lid}: {txt}")
    for lid, txt in kw_lines["done"]:
        errors.append(f"    done L{lid}: {txt}")
if do_n != done_n:
    errors.append(f"do/done mismatch: {do_n} do vs {done_n} done")
if case_n != esac_n:
    errors.append(f"case/esac mismatch: {case_n} case vs {esac_n} esac")

# ── Pass 4: function definitions ──────────────────────────────────────────────
for fname in ("fail", "ok", "section", "validate_compose_networks", "rollback_on_failure"):
    if not re.search(rf"^{fname}\(\)\s*\{{", src, re.MULTILINE):
        errors.append(f"Function '{fname}' definition missing or malformed")

# ── Pass 5: rollback_on_failure body requirements ─────────────────────────────
m = re.search(r"^rollback_on_failure\(\)\s*\{", src, re.MULTILINE)
if not m:
    errors.append("rollback_on_failure() definition not found")
else:
    end = src.find("\n}\n", m.end())
    rb = src[m.end(): end if end != -1 else len(src)]

    exit_stmts = re.findall(r"(?m)^\s*exit\s+(\S+)", rb)
    bad_exits = [e for e in exit_stmts if e != "$original_exit"]
    if bad_exits:
        errors.append(f"rollback uses non-original exit codes: {bad_exits}")
    if not exit_stmts:
        errors.append("rollback contains no exit statements")

    if re.search(r"MAIL_PASSWORD=|pw\[|settings\.MAIL_PASSWORD", rb):
        errors.append("rollback body references password material")

    if rb.count("CRITICAL ERROR") < 3:
        errors.append("rollback needs >= 3 CRITICAL ERROR messages")
    if "rb_healthy" not in rb:
        errors.append("rollback missing health wait loop (rb_healthy)")
    if "financial_execution_enabled" not in rb:
        errors.append("rollback missing financial_execution_enabled check")
    if re.search(r"up[^\n]*\bdatabase\b", rb):
        errors.append("rollback must not restart the database")
    if re.search(r"up[^\n]*\bfrontend\b", rb):
        errors.append("rollback must not restart the frontend")
    if re.search(r"docker\s+network\s+create",
                 "\n".join(l for l in src.splitlines() if not l.lstrip().startswith("#"))):
        errors.append("manual 'docker network create' present in code — Compose must own the egress network")
    if 'BACKEND_UP_ATTEMPTED" == "true' not in rb:
        errors.append("rollback guard missing BACKEND_UP_ATTEMPTED branch")
    if "docker container inspect" not in src:
        errors.append("backend container existence check missing before setting recreated flag")
    if "TMP_COMPOSE=" not in src or 'mv -f "$TMP_COMPOSE" "$COMPOSE_FILE"' not in src:
        errors.append("compose pull is not atomic (temp-file + mv missing)")
    if re.search(r'-o\s+"\$COMPOSE_FILE"', src):
        errors.append("curl writes directly to the production compose file — must use TMP_COMPOSE")

print(f"Lines            : {len(lines)}")
print(f"if/then/fi       : {if_n}/{then_n}/{fi_n}")
print(f"loops/done       : {loops}/{done_n}")
print(f"case/esac        : {case_n}/{esac_n}")
print(f"brace depth      : {brace_depth}")
if errors:
    for e in errors:
        print("SYNTAX FAIL:", e)
    sys.exit(1)
print("Structural shell syntax check PASSED.")
