---
name: project-memory
agent: global
trigger: "When initialising a new project (orch init) OR when the blackboard.md grows beyond 100 entries"
pattern: "Partition project knowledge into typed files: blackboard.md (facts), decisions.md (A/B choices), key_facts.md (critical constants)"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Project Memory Setup

## When to Use
Use at `orch init` time to establish a structured memory system. Also run when `blackboard.md` becomes unwieldy (>100 entries) and needs partitioning.

Aligns with the COALA declarative memory layer and maps directly to Graphiti MCP's episode/entity model.

## Step-by-Step Pattern

### 1. Create/verify the three memory files

#### `.orchestra/blackboard.md` — Atomic project facts
```markdown
# Blackboard — <Project Name>

> Append-only. Format: `- [AGENT] [TIMESTAMP] Fact text`
> RAG-searchable via TF-IDF (MVP) → LanceDB (Phase 3)

## Facts
- [CLI Agent] [2026-02-22T04:53:00Z] Entry point: src/index.ts
```

#### `.orchestra/decisions.md` — All A/B decisions (mirrors delta.md for agents)
```markdown
# Decisions Log

> Immutable once entered. Reference as `decisions.md §D-XX`.

| ID | Question | Decision | Rationale |
|---|---|---|---|
| D-01 | TypeScript vs Python | TypeScript | See delta.md §D-01 |
```

#### `.orchestra/key_facts.md` — Critical constants agents must never hallucinate
```markdown
# Key Facts — Do Not Deviate

- Config file: `.orchestra/config.json`
- Test runner: `pnpm vitest run`
- Linter: `pnpm biome check src/`
- File lock: always use `src/utils/file-lock.ts`
- API key env vars: ANTHROPIC_API_KEY | OPENAI_API_KEY | GEMINI_API_KEY
```

### 2. Register with Graphiti MCP (if running)
If Graphiti MCP is active, post key_facts as episodes:
```bash
# Each fact becomes an episode with group_id = project name
graphiti add-episode --group-id orchestra-cli --content "$(cat .orchestra/key_facts.md)"
```

### 3. Add a memory-read step to every agent's session start
Each agent should read `key_facts.md` before starting any task. Add to relevant CLAUDE.md:
```
## Session Start
1. Read `.orchestra/key_facts.md`
2. Read `.orchestra/blackboard.md` (search for relevant facts)
3. Read `.orchestra/sync/handoffs.md` for your pending task
```

## Rules
- `blackboard.md` is **append-only** — never delete or edit past entries
- `decisions.md` entries are **immutable** — open a new entry if revisiting
- `key_facts.md` should contain **≤ 20 entries** — keep it scannable
- If Graphiti MCP is available, all three files should be synced as episodes
