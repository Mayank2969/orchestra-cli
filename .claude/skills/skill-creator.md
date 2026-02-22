---
name: skill-creator
agent: global
trigger: "When the Skills Agent detects a pattern repeated ≥ 3 times OR when user runs /learn and confirms a proposal"
pattern: "Scaffold a new .md skill file with correct YAML frontmatter, body structure, and register it in the right scope"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Skill Creator (Meta-Skill)

## When to Use
Use this skill whenever the Skills Agent proposes a new automation and the user confirms it. This skill is the **template** every new skill file must follow before being saved.

## Step-by-Step Pattern

### 1. Determine Scope
- Pattern used by **1 agent only** → save to `.orchestra/skills/<name>.md` (local)
- Pattern used by **2+ agents** → save to `.claude/skills/<name>.md` (global)

### 2. Choose a Name
- Use `kebab-case`
- Be specific: prefer `tdd-vitest` over `testing`
- If a conflict exists, append `-v2`, `-v3`, etc.

### 3. Write the Skill File

Use this exact template:

```markdown
---
name: <kebab-case-name>
agent: <agent-name | "global">
trigger: "<natural language: when should this fire>"
pattern: "<one-line summary of the repeated sequence>"
created_at: <ISO 8601>
use_count: <observed count>
scope: local | global
suggested_by: skills-agent | manual
---

# Skill: <Human Readable Name>

## When to Use
<Prose description of the trigger condition>

## Step-by-Step Pattern
<Numbered steps describing what the agent does>

## Rules
<Any constraints, anti-patterns to avoid>

## Example
<Optional: a concrete before/after or sample output>
```

### 4. Register (if global)
Global skills live in `.claude/skills/` — no registration needed, Claude Code auto-discovers them.

### 5. Announce
Append to `.orchestra/sync/handoffs.md`:
```
[SKILL CREATED] Skills Agent → User
New skill: <name>
Scope: <local|global>
Trigger: <trigger description>
```

## Rules
- Never overwrite an existing skill — increment the version suffix
- Always include `created_at` in ISO 8601
- Do NOT create a skill without a concrete, observed trigger condition
