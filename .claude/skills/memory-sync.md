---
name: memory-sync
agent: Content Writer Agent
trigger: "At the start of every new session OR after any agent completes a task — to ensure sync files are current and consistent"
pattern: "Read all sync files → detect stale entries → consolidate [RAW] blocks → update status table → archive completed handoffs"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Memory Sync

## When to Use
Run this skill:
- **At session start** — to catch up on what other agents did in the previous session
- **After any agent marks a task Done** — to update the source of truth
- **Before any new handoff is created** — to avoid duplicate or conflicting entries

This is the COALA "in-session recall" maintenance routine.

## Step-by-Step Pattern

### 1. Read all four sync files
```
.orchestra/sync/status.md
.orchestra/sync/handoffs.md
.orchestra/sync/validation.md
.orchestra/sync/progress.md
```

### 2. Process `status.md`
- Find any `[RAW]` entries → reformat into the standard table row
- Update status values: ✅ Done | 🔄 In Progress | ❌ Blocked | ⏸️ Paused
- Remove duplicate agent rows (keep the most recent)
- Add a timestamp header: `## Agent Status — <ISO timestamp>`

### 3. Process `handoffs.md`
- Find handoffs marked as complete → move them to the `## Archive` section at the bottom
- Format any `[RAW]` handoff entries into the standard schema:
  ```
  ### From: <Agent> → <Agent>
  **Task:** ...
  **Briefing:** ...
  **Files changed:** ...
  **Blockers:** ...
  ```

### 4. Process `validation.md`
- Keep three sections: `### ✅ Validated`, `### ❌ Failed`, `### ⏳ Pending`
- Move items between sections based on current status
- Each entry: `- <what> — [<Agent>, <date>]`

### 5. Process `progress.md`
- Verify percentage = (completed tasks / total tasks across all phases)
- Update any newly-completed phase rows in the Phase Overview table

### 6. Write a sync summary to blackboard
```
- [Content Writer Agent] [<timestamp>] Memory sync complete. Active handoffs: N. Blocked agents: N.
```

## Rules
- Never delete content — only move, reformat, or archive
- Never modify content written by the Progress Agent in `progress.md` (reformat only)
- Always use ISO 8601 for all timestamps
- Acquire file lock before writing any sync file
