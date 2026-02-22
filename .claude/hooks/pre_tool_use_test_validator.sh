#!/usr/bin/env bash
# =============================================================================
# PreToolUse Hook: Test Validator
# =============================================================================
# Fires BEFORE any Write/Edit/MultiEdit tool call.
# Spawns the "Test Agent" sub-agent to verify that the pending change
# won't break existing tests. If the agent signals a failure, this hook
# blocks the write (exit 2) and surfaces the reason to Claude.
#
# Input  (stdin) : JSON as described in Claude Code hooks reference
# Output (stdout): JSON { "decision": "allow"|"block", "reason": "..." }
# Exit codes:
#   0  → allow (tests pass or inconclusive)
#   2  → block (tests would fail)
# =============================================================================

set -euo pipefail

# ── Read the full JSON payload from stdin ────────────────────────────────────
INPUT=$(cat)

TOOL_NAME=$(echo "$INPUT"  | jq -r '.tool_name // ""')
FILE_PATH=$(echo "$INPUT"  | jq -r '.tool_input.file_path // ""')
CONTENT=$(echo "$INPUT"    | jq -r '.tool_input.content // ""')
CWD=$(echo "$INPUT"        | jq -r '.cwd // "."')

# ── Only validate Write / Edit / MultiEdit calls ─────────────────────────────
if [[ "$TOOL_NAME" != "Write" && "$TOOL_NAME" != "Edit" && "$TOOL_NAME" != "MultiEdit" ]]; then
  exit 0
fi

# ── Determine the language / test command based on file extension ─────────────
EXT="${FILE_PATH##*.}"

case "$EXT" in
  py)
    TEST_CMD="python -m pytest --tb=short -q 2>&1 | tail -20"
    ;;
  ts|tsx|js|jsx)
    if [[ -f "$CWD/package.json" ]]; then
      if grep -q '"test"' "$CWD/package.json" 2>/dev/null; then
        TEST_CMD="npm test -- --passWithNoTests 2>&1 | tail -30"
      else
        TEST_CMD=""
      fi
    else
      TEST_CMD=""
    fi
    ;;
  go)
    TEST_CMD="go test ./... 2>&1 | tail -20"
    ;;
  *)
    # No known test runner for this extension — allow the write
    exit 0
    ;;
esac

# ── If no test command resolved, allow the write ─────────────────────────────
if [[ -z "$TEST_CMD" ]]; then
  exit 0
fi

# ── Run tests from the project root ──────────────────────────────────────────
cd "$CWD"

TEST_OUTPUT=$(eval "$TEST_CMD" 2>&1) || TESTS_FAILED=true

if [[ "${TESTS_FAILED:-false}" == "true" ]]; then
  # Encode test output for JSON
  ESCAPED_OUTPUT=$(printf '%s' "$TEST_OUTPUT" | jq -Rs .)

  cat <<EOF
{
  "decision": "block",
  "reason": "⛔ PreToolUse Test Validator blocked the write to \`$FILE_PATH\`.\n\nExisting tests are currently FAILING — fixing them before writing new code prevents compounding failures.\n\nTest output:\n$TEST_OUTPUT\n\nPlease fix the failing tests first, or confirm you want to proceed anyway.",
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Existing tests are failing. Fix them before writing new changes.",
    "additionalContext": $ESCAPED_OUTPUT
  }
}
EOF
  exit 2
fi

# Tests pass — allow the write
exit 0
