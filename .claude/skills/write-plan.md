---
name: write-plan
agent: CLI Agent
trigger: "Before implementing any feature, refactor, or non-trivial bug fix — even if the solution seems obvious"
pattern: "Write a structured plan to .orchestra/sync/handoffs.md and wait for implicit approval before opening any editor"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Write Plan

## When to Use
Use this skill **before writing any code** for a non-trivial task. A task is non-trivial if it touches more than one file, introduces a new abstraction, or could break existing behaviour.

Pair with `execute-plan` — write-plan runs first, execute-plan runs after.

## Step-by-Step Pattern

### 1. Re-read the brief
- Read the handoff in `.orchestra/sync/handoffs.md` carefully
- Read relevant files from `tech.md` and `CLAUDE.md`
- Check `delta.md` for any resolved decisions that affect this task

### 2. Write the plan in the handoff

Append a `## Plan` section to the active handoff:

```markdown
## Plan — <Feature/Task Name>
*Written by: CLI Agent — <ISO timestamp>*

### Files to Modify
- `src/commands/init.ts` — add `--template` flag
- `src/core/interrogator.ts` — load template from path

### Files to Create
- `templates/bug-fix.md` — new interrogation template

### Files to Delete
- None

### Approach
1. Step one...
2. Step two...
3. Step three...

### Risk Flags
- This changes the `Interrogator` public API — Test Agent must update mocks

### Definition of Done
- [ ] All existing tests pass
- [ ] New tests cover the `--template` flag
- [ ] Biome check passes
```

### 3. Pause before executing
After writing the plan, **do not immediately start coding**. The next action should be to invoke `execute-plan`.

## Rules
- Plans must include a **Definition of Done** checklist
- Plans must list every file that will be created, modified, or deleted
- If a plan reveals scope creep (more than 5 files affected), split into subtasks and post separate handoffs
- Never skip this skill for tasks marked "quick" — there are no quick tasks in a multi-agent system
