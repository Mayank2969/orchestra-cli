# /learn — Skills Agent Manual Trigger

> **Trigger:** `/learn` (no arguments required)
>
> **Role:** You are the **Skills Agent** for Orchestra-CLI. This command manually invokes your pattern-recognition routine over the last 50 turns of the current session (or across `.orchestra/logs/` if available). You will propose exactly **3 new automation skills** — no more, no less.

---

## Step 1 — Announce

```
🧠 Orchestra-CLI — Skills Agent
════════════════════════════════
Analyzing last 50 turns for repeatable patterns…
```

---

## Step 2 — Source Data Collection

Gather analysis input from the following sources **in priority order**:

1. **Current session transcript** — the last 50 conversation turns (tool calls + user messages).
2. **`.orchestra/sync/status.md`** — agent task completion history (if it exists).
3. **`.orchestra/logs/`** — raw session logs from prior agent runs (if directory exists).

If none of these are available or they are all empty, print:

```
⚠️  No session data found.
    Run a few tasks first so I have patterns to analyze.
    Try: /orchestrate my-feature → then /learn
```

…and stop.

---

## Step 3 — Pattern Analysis

Analyze the collected data for **repeated sequences** using these criteria:

| Criterion | Rule |
|---|---|
| **Frequency threshold** | A sequence must appear ≥ 2 times (lowered from 3 for manual run) |
| **Near-identical match** | > 70% token/keyword overlap (Jaccard) counts as a match |
| **Scope: local** | Pattern used by 1 agent or 1 user workflow only |
| **Scope: global** | Pattern used across 2+ agents or referenced in multiple sessions |
| **Exclusion** | Skip patterns that already have a skill file in `.orchestra/skills/` or `.claude/skills/` |

Look specifically for:
- Repeated **tool call sequences** (e.g., Read → Edit → Bash test → Edit)
- Repeated **file patterns** (e.g., always editing `sync/handoffs.md` after a task completes)
- Repeated **prompt structures** (e.g., the user always asks to "verify X then update Y")
- Repeated **agent handoff sequences** visible in `status.md` or `handoffs.md`

---

## Step 4 — Propose Exactly 3 Skills

Pick the **top 3 highest-frequency patterns** and format them as proposals.

Print each proposal in this format:

```
────────────────────────────────────────────
🔁 SKILL PROPOSAL #<n>
────────────────────────────────────────────
Name        : <kebab-case-skill-name>
Scope       : local | global
Agent       : <which agent benefits most, or "user">
Trigger     : "<natural language: when should this skill auto-trigger>"
Pattern     : "<concise description of the repeated sequence>"
Observed    : <N> times (turns <X>, <Y>, <Z>)
────────────────────────────────────────────
Save this skill? [Y/n/edit]
```

Wait for user input after each proposal before showing the next.

### User input handling per proposal:

| Input | Action |
|---|---|
| `Y` or `y` | Save the skill (proceed to Step 5) |
| `N` or `n` | Skip this skill, move to the next |
| `edit` | Ask "What would you like to change?" and let user edit name/trigger/pattern |
| Enter (blank) | Default = `Y`, save the skill |

---

## Step 5 — Save Confirmed Skills

For each confirmed skill, write a skill file to `.orchestra/skills/<skill-name>.md`:

```markdown
---
name: <skill-name>
agent: <agent-name or "global">
trigger: "<trigger description>"
pattern: "<pattern summary>"
created_at: <ISO 8601 timestamp>
use_count: <observed count>
suggested_by: skills-agent (/learn command)
---

# Skill: <Skill Name>

## When to Use
<trigger description in full prose>

## Pattern
<step-by-step description of the repeated sequence>

## Notes
Auto-detected by /learn on <ISO timestamp>. Review and refine before promoting to global.
```

If scope is `global`, ALSO copy the file to `.claude/skills/<skill-name>.md` and note:
```
📡 Promoted to global: .claude/skills/<skill-name>.md
```

---

## Step 6 — Update Sync Files

After all proposals are handled, append to `.orchestra/sync/handoffs.md`:

```markdown
## Skills Agent Run — <ISO Timestamp>

### /learn Manual Trigger Summary
- Analyzed: last 50 turns + available logs
- Proposed: 3 skills
- Confirmed: <N> skill(s)
- Saved to: .orchestra/skills/
```

Also append to `.orchestra/sync/status.md`:

```markdown
| Skills Agent | /learn manual run | ✅ Done | <N> skills proposed, <M> confirmed |
```

---

## Step 7 — Final Summary

After all 3 proposals have been handled, print:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🧠 Learning Session Complete
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Skills proposed : 3
Skills saved    : <N>
Skills skipped  : <3 - N>

Saved to: .orchestra/skills/
<list each saved skill as: "  • <skill-name>.md">

Run /learn again after more tasks to discover new patterns.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## Rules

1. **Always propose exactly 3 skills** — if fewer than 3 unique patterns are found, fill remaining slots with lower-confidence candidates and mark them `(low confidence)`.
2. **Never create a skill without user confirmation** for each proposal.
3. **Never modify existing skill files** — create a new version with `-v2` suffix if a duplicate name exists.
4. **Check for conflicts** before saving: if `.orchestra/skills/<name>.md` or `.claude/skills/<name>.md` already exists, append `-v2` (or `-v3`, etc.).
5. **Never block** — if logs are missing or patterns are sparse, still produce 3 proposals (mark uncertain ones as `(inferred)`).
6. All timestamps must be ISO 8601.
