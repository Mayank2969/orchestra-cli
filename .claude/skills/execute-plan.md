---
name: execute-plan
agent: CLI Agent
trigger: "After write-plan has been completed and a Plan section exists in the active handoff"
pattern: "Execute each plan step sequentially, checking off items, then hand off to Test Agent"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Execute Plan

## When to Use
Use this skill **only after `write-plan` has been run** and a `## Plan` section exists in `.orchestra/sync/handoffs.md`. This skill is the controlled execution phase.

## Step-by-Step Pattern

### 1. Read the plan
- Open `.orchestra/sync/handoffs.md`
- Find the `## Plan` section for the current task
- Read every step before touching any file

### 2. Execute step by step
- Follow steps in the exact order written
- Check off each item as you complete it (`- [x]`)
- Do NOT deviate from the plan — if you discover the plan is wrong, stop and update the plan first

### 3. Self-check after each file change
After each file write or edit:
- Does it compile? (`pnpm tsc --noEmit`)
- Does Biome pass? (`pnpm biome check src/`)

### 4. On unexpected discovery
If you encounter something the plan didn't anticipate:
- STOP coding
- Append a `## Plan Amendment` note to the handoff
- Resume only after the amendment is written

### 5. Complete the Definition of Done
- Run: `pnpm vitest run`
- Run: `pnpm biome check src/`
- Verify every DoD checkbox can be marked `[x]`

### 6. Hand off to Test Agent
Append to `.orchestra/sync/handoffs.md`:
```markdown
### From: CLI Agent → Test Agent
**Task:** Validate <feature name>
**Files changed:** <list from plan>
**DoD:** All checkboxes passed
**Blockers:** None
```

## Rules
- Never execute steps out of order
- Never add scope during execution — new ideas go into a new plan
- Always run the full test suite before declaring done, not just the affected tests
- Use `file-lock.ts` for every file write — no direct `fs.writeFile` calls
