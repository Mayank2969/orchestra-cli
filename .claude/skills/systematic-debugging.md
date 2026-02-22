---
name: systematic-debugging
agent: Test Agent
trigger: "When a test fails, a bug is reported, or an agent output is incorrect — before any fix is written"
pattern: "Read → Reproduce → Trace → Hypothesize → Fix → Verify. Never jump straight to a fix."
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Systematic Debugging

## When to Use
Invoke this skill **before writing any fix**. Any time the Test Agent or CLI Agent encounters a failing test, an unexpected output, or an error — this sequence must run first.

## Step-by-Step Pattern

### 1. READ — Understand the failure
- Read the full error message and stack trace
- Read the source file(s) mentioned in the trace
- Read the test file to understand the expected behaviour
- Check `.orchestra/blackboard.md` for any relevant facts

### 2. REPRODUCE — Confirm you can trigger it
- Run the failing test in isolation: `pnpm vitest run <test-file>`
- Confirm the failure is consistent (not flaky)
- Note the exact inputs that trigger it

### 3. TRACE — Follow the call chain
- Identify the entry point (which function/command was called)
- Trace the call chain to the point of failure
- Note every file and function involved

### 4. HYPOTHESIZE — Form candidate causes
Write 2–3 hypotheses **before touching any code**, e.g.:
```
H1: The adapter returns undefined when no API key is set
H2: The file-lock is not released after an exception
H3: The config parser silently drops unknown keys
```

### 5. FIX — Implement the minimal fix
- Fix the **root cause**, not the symptom
- Change as few lines as possible
- Add a regression test for the exact failure case

### 6. VERIFY — Confirm the fix
- Re-run the full test suite: `pnpm vitest run`
- Run Biome check: `pnpm biome check src/`
- Confirm zero new failures introduced

### 7. DOCUMENT — Post findings
Append to `.orchestra/blackboard.md`:
```
- [Test Agent] [<timestamp>] Fixed: <one-line description of root cause and fix>
```

## Rules
- **Never skip steps 1–4** — no fix without a hypothesis
- **Never fix symptoms** — always trace to root cause
- If the root cause is in another agent's file scope, post a handoff to that agent instead of modifying the file yourself
- Avoid `console.log` debugging — use the structured logger (`src/utils/logger.ts`)
