#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Orchestra-CLI Status Line
# Native Claude Code statusLine script — stdout becomes the status bar text
# Session context is passed via stdin as JSON
# Docs: https://docs.anthropic.com/docs/en/statusline
# ─────────────────────────────────────────────────────────────────────────────

set -uo pipefail

# ── Read session JSON from stdin ──────────────────────────────────────────────
SESSION="$(cat)"

# Extract fields from session JSON (with safe fallbacks)
MODEL="$(echo "$SESSION" | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    m = d.get('model', d.get('claudeModel', 'unknown'))
    # shorten model names
    m = m.replace('claude-','').replace('-20250219','').replace('-20241022','').replace('-20240620','')
    print(m)
except: print('unknown')
" 2>/dev/null || echo "?")"

CTX_USED="$(echo "$SESSION" | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    print(d.get('contextWindowUsage', d.get('inputTokens', 0)))
except: print(0)
" 2>/dev/null || echo "0")"

CTX_MAX="$(echo "$SESSION" | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    print(d.get('contextWindowSize', d.get('maxTokens', 200000)))
except: print(200000)
" 2>/dev/null || echo "200000")"

SESSION_COST="$(echo "$SESSION" | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    c = d.get('sessionCost', d.get('cost', 0))
    print(f'\${c:.4f}')
except: print('\$?')
" 2>/dev/null || echo '$?')"

# ── Git info ──────────────────────────────────────────────────────────────────
PROJECT_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || echo "$PWD")"
GIT_BRANCH="$(git -C "$PROJECT_ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "?")"
GIT_DIRTY="$(git -C "$PROJECT_ROOT" status --porcelain 2>/dev/null | wc -l | tr -d ' ')"
GIT_AHEAD="$(git -C "$PROJECT_ROOT" rev-list @{u}..HEAD --count 2>/dev/null || echo "?")"

if [ "${GIT_DIRTY:-0}" -eq 0 ] 2>/dev/null; then
  GIT_ICON="✓"
else
  GIT_ICON="✎${GIT_DIRTY}"
fi

# ── Context percentage ────────────────────────────────────────────────────────
if [ -n "$CTX_USED" ] && [ -n "$CTX_MAX" ] && [ "$CTX_MAX" -gt 0 ] 2>/dev/null; then
  CTX_PCT=$(( CTX_USED * 100 / CTX_MAX ))
  CTX_REMAINING=$(( CTX_MAX - CTX_USED ))

  if [ "$CTX_PCT" -ge 80 ]; then
    CTX_ICON="🔴"
  elif [ "$CTX_PCT" -ge 50 ]; then
    CTX_ICON="🟡"
  else
    CTX_ICON="🟢"
  fi

  # Format remaining in K notation
  CTX_REM_K=$(( CTX_REMAINING / 1000 ))
  CTX_DISPLAY="${CTX_ICON} ${CTX_PCT}% used · ${CTX_REM_K}k left"
else
  CTX_DISPLAY="⚪ ctx: ?"
fi

# ── Top context-heavy files in project ───────────────────────────────────────
HEAVY_FILE="$(find "$PROJECT_ROOT" -maxdepth 3 \
  \( -name "*.md" -o -name "*.ts" -o -name "*.json" \) \
  -not -path "*/node_modules/*" \
  -not -path "*/.git/*" \
  2>/dev/null \
  | xargs wc -c 2>/dev/null \
  | sort -rn \
  | grep -v ' total$' \
  | head -1 \
  | awk '{print $2}' \
  | sed "s|$PROJECT_ROOT/||g" 2>/dev/null || echo "?")"

HEAVY_SIZE="$(find "$PROJECT_ROOT" -maxdepth 3 \
  \( -name "*.md" -o -name "*.ts" -o -name "*.json" \) \
  -not -path "*/node_modules/*" \
  -not -path "*/.git/*" \
  2>/dev/null \
  | xargs wc -c 2>/dev/null \
  | sort -rn \
  | grep -v ' total$' \
  | head -1 \
  | awk '{printf "%.0fk", $1/1024}' 2>/dev/null || echo "?")"

# ── Print the status line (stdout = displayed in Claude Code status bar) ──────
printf " 🎼 %-18s │ git: %s %s ↑%s │ %s │ 💰 %s │ 📄 heavy: %s(%s)" \
  "$MODEL" \
  "$GIT_BRANCH" \
  "$GIT_ICON" \
  "$GIT_AHEAD" \
  "$CTX_DISPLAY" \
  "$SESSION_COST" \
  "$HEAVY_FILE" \
  "$HEAVY_SIZE"
