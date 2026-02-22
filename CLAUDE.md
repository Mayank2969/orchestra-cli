# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## ⚡ Operating Principle: Sub-Agent First

> **The main session is expensive. Use it as a router only.**

Before doing ANY work yourself, ask: *"Could a sub-agent do this?"* If yes — spawn it.

| Situation | Action |
|---|---|
| Reading / analysing files | Spawn `claude-code-expert` or `code-auditor` |
| Updating memory / blackboard | Spawn `memory-specialist` |
| Formatting sync/ files | Spawn `scribe-scratchpad-cleaner` |
| Generating diagrams | Spawn `visual-architect` |
| Simple 1-step edits | Do it in main session |
| Multi-file implementation | Always spawn CLI Agent sub-agent |

**How to spawn:**
```
Use the Task tool to launch the <agent-name> agent.
Pass the briefing as the task description.
Read results from sync/handoffs.md after completion.
```

Main session responsibilities:
1. Parse user intent
2. Route to the correct sub-agent
3. Merge results back
4. Update Graphiti memory after each significant milestone

---

## Project Overview

Orchestra-CLI is a local orchestration layer for Claude Code that enables parallel/sequential execution of specialized sub-agents with shared memory management. It implements the COALA (Cognitive Architectures for LLM Agents) framework.

**Core Concept:** Move from linear chat-based development to a multi-agent system with:
- Task decomposition into DAGs (Directed Acyclic Graphs)
- Intelligent model routing (Sonnet for complex logic, Haiku/Flash for boilerplate)
- **Hybrid memory:** Graphiti knowledge graph (long-term) + `blackboard.md` (session) + `sync/` (in-flight)
- Self-learning skill extraction from repeated patterns

---

## Architecture

### Memory Layers (Graphiti + Local)

Orchestra uses a **three-tier memory system** aligned with COALA:

```
Tier 1 — Graphiti Knowledge Graph (long-term, persistent)
  ↳ Temporal knowledge graph backed by FalkorDB
  ↳ MCP endpoint: http://localhost:8000/mcp/
  ↳ LLM backbone: gemini-2.0-flash (via GOOGLE_API_KEY)
  ↳ Group ID: orchestra-cli
  ↳ Tools: add_episode, search_facts, search_nodes, get_entity
  ↳ Start: cd ~/graphiti/mcp_server/docker && docker compose up -d

Tier 2 — Blackboard (.orchestra/blackboard.md) (session declarative)
  ↳ Append-only structured facts
  ↳ TF-IDF search for current session context
  ↳ Synced to Graphiti via memory-specialist agent after milestones

Tier 3 — Sync Scratchpad (.orchestra/sync/) (in-flight agent state)
  ↳ status.md, handoffs.md, validation.md, progress.md
  ↳ Volatile: cleared between major phases
```

**Memory write rules:**
- **During a task** → write to `blackboard.md` and `sync/`
- **After milestone/feature complete** → spawn `memory-specialist` to sync to Graphiti
- **`add_episode`** — call directly for any important decision or fact that must survive across sessions
- **`search_facts`** — call at session start to recall relevant prior context

### The Blackboard File System

All state and memory is stored locally in `.orchestra/`:

```
.orchestra/
├── state.json       # Current Task DAG and agent statuses
├── blackboard.md    # Shared project facts (declarative memory — session)
├── decisions.md     # A/B decisions log (mirrors delta.md for agents)
├── key_facts.md     # Critical constants (≤20 lines, read by every agent)
├── skills/          # Learned prompt templates (procedural memory)
├── logs/            # Raw output from individual Claude Code sessions
└── sync/            # Agent scratchpad
    ├── status.md
    ├── validation.md
    ├── handoffs.md
    └── progress.md
```

### Key Components

1. **Intent Architect (Orchestrator)**:
   - Runs discovery phase to understand objectives, constraints, stack
   - Decomposes high-level prompts into sub-tasks
   - Routes tasks to appropriate LLM tiers based on complexity
   - **Model-agnostic**: configured via `.orchestra/config.json` (`orch_model.provider`)

2. **OrchestratorAdapter** (Singleton — see `delta.md §D-02`):
   - Abstract interface for all LLM backends
   - Implementations: `anthropic`, `openai`, `gemini`, `ollama`
   - Single instance injected via DI — never instantiated by commands directly
   - See `src/adapters/base.ts` for the interface

3. **Session Manager**:
   - Uses Claude Code's native agent spawning — does NOT re-implement process management
   - Manages context passing between agents via `sync/handoffs.md`
   - Enforces file-lock safety to prevent concurrent edit conflicts

4. **Graphiti MCP Server** (running, port 8000):
   - Temporal knowledge graph for cross-session memory persistence
   - Always call `search_facts` at session start before doing any work
   - Always call `add_episode` after significant decisions or milestones

---

## Agent Registry

### `.claude/agents/` — Claude Code Sub-Agents (Native Task Tool)

These agents are spawned using the **Task tool** from within Claude Code sessions:

| Agent | File | Model | When to Spawn |
|---|---|---|---|
| **claude-code-expert** | `claude-code-expert.md` | sonnet | Claude Code API, hooks, commands, MCP integration questions |
| **code-auditor** | `code-auditor.md` | sonnet | Security review, code quality, architecture audits |
| **memory-specialist** | `memory-specialist.md` | sonnet | After milestones — sync blackboard.md to Graphiti, COALA formatting |
| **scribe-scratchpad-cleaner** | `scribe-scratchpad-cleaner.md` | — | Format/archive sync/ files, consolidate [RAW] handoff entries |
| **visual-architect** | `visual-architect.md` | — | Generate Mermaid architecture/flow diagrams |

### `agent_prompt.md` — Orchestrated Specialist Agents (8 built-in)

These agents are defined in `agent_prompt.md` and spawned via the DAG engine:

| # | Agent | Responsibility |
|---|---|---|
| 1 | **Test Agent** | TDD — writes failing tests before CLI Agent implements |
| 2 | **Mermaid Diagram Agent** | Architecture/flow diagrams via `visual-architect` sub-agent |
| 3 | **Claude Code Agent** | Claude Code API/integration authority |
| 4 | **Letta Agent** | Memory/persistence patterns, runs `tapestry` skill |
| 5 | **Content Writer Agent** | Formats all sync/ files, runs `memory-sync` skill |
| 6 | **Skills Agent** | Detects patterns ≥3×, proposes skills, runs `/learn` |
| 7 | **CLI Agent** | Owns `src/` implementation, uses `write-plan` + `execute-plan` |
| 8 | **Progress Agent** | Maintains `progress.md` |

### `.claude/skills/` — Global Skills (Auto-discovered)

10 active skills available to all agents:

| Skill | Purpose |
|---|---|
| `skill-creator` | Meta-skill: template for creating new skills |
| `systematic-debugging` | Read→Trace→Hypothesize→Fix before any code change |
| `write-plan` | Mandatory plan before coding |
| `execute-plan` | Checklist execution of a written plan |
| `memory-sync` | Maintain status.md, handoffs.md, validation.md |
| `project-memory` | Set up blackboard + decisions + key_facts |
| `tapestry` | Interlink docs → knowledge graph via Graphiti |
| `dispatching-parallel-agents` | Spawn + coordinate parallel sub-agents safely |
| `test-driven-development` | TDD with Vitest (Red → Green → Refactor) |
| `mermaid-diagram-skill` | Generate → validate → render → embed diagrams |

### `.claude/commands/` — Slash Commands

| Command | What it does |
|---|---|
| `/orchestrate` | Runs the Interrogation Phase (Intent Architect → PRD + tech.md + CLAUDE.md) |
| `/learn` | Manually triggers Skills Agent to propose new automations |

---

## Key Documents

| Document | Purpose |
|---|---|
| [`PRD.md`](./PRD.md) | Product requirements |
| [`tech.md`](./tech.md) | Full technical design — start here for implementation |
| [`delta.md`](./delta.md) | All A/B decisions resolved — never re-open a decided question |
| [`progress.md`](./progress.md) | Implementation checklist and phase status |
| [`agent_prompt.md`](./agent_prompt.md) | System prompts for all 8 specialist agents |

---

## Sync Folder Protocol

All agent-to-agent communication goes through `.orchestra/sync/`. Agents NEVER communicate directly.

- **`status.md`** — Agent task status table (maintained by Content Writer Agent / `scribe-scratchpad-cleaner`)
- **`validation.md`** — Validation log with ✅/❌/⏳ sections
- **`handoffs.md`** — Active handoff queue between agents
- **`progress.md`** — Phase completion tracking (maintained by Progress Agent)

**Write protocol:** Agents append `[RAW]` entries; Content Writer Agent formats them. All writes use file-lock (`src/utils/file-lock.ts`).

---

## Development Constraints

### Sub-Agent First (reiterated)
Do not implement multi-step tasks in the main session. Spawn a sub-agent using the Task tool. Keep main session context lean.

### Anti-Chatbot Guardrail
- Orchestra-CLI is NOT a chatbot
- `src/core/chatbot-guard.ts` fires before any input reaches the LLM
- Default: `warn` mode — redirects to Discovery Phase (see `delta.md §D-11`)

### Concurrency & File Safety
- **Critical**: All file writes must use `src/utils/file-lock.ts`
- Assign different file scopes to different agents to minimize contention
- DAG engine detects cycles before execution starts

### Memory Read Rules (session start checklist)
1. Call `search_facts` (Graphiti) for relevant prior context
2. Read `.orchestra/key_facts.md` — never deviate from these constants
3. Read `.orchestra/sync/handoffs.md` for pending tasks from last session
4. Read `.orchestra/blackboard.md` (RAG search, not full load)

### Model Selection Strategy
- **Sonnet**: Complex logic, refactoring, architectural decisions
- **Haiku/Flash**: Boilerplate code, unit tests, documentation, simple CRUD
- Orchestrator itself uses a lightweight model (routing latency < 2s requirement)

### Mandatory Gate
`orch run` is **blocked** unless all three of these exist and are non-empty:
- `PRD.md`
- `tech.md`
- `CLAUDE.md`

---

## Implementation Phases (from PRD)

**Phase 1 (MVP)**: CLI scaffold, `orch init`, Discovery Phase, OrchestratorAdapter, anti-chatbot guard  
**Phase 2**: Blackboard memory, RAG search, cross-agent summarization, sync folder protocol  
**Phase 3**: DAG engine, smart model routing, LanceDB upgrade, `orch status` visualizer  
**Phase 4**: Skills Agent observer, auto-skill generation and promotion

---

## Technology Stack

- **Runtime**: Node.js 20+ (LTS)
- **Language**: TypeScript 5.x (strict mode) — see `delta.md §D-01`
- **Package Manager**: pnpm
- **CLI framework**: Commander + Inquirer
- **Testing**: Vitest — see `delta.md §D-08`
- **Linting/Formatting**: Biome — see `delta.md §D-10`
- **Build**: tsup
- **Memory (long-term)**: Graphiti MCP + FalkorDB (Docker)
- **Memory (session)**: TF-IDF over `blackboard.md` → LanceDB in Phase 3 (see `delta.md §D-05`)

---

## Local-First Philosophy

All state must be stored locally in `.orchestra/`. Graphiti runs locally via Docker (FalkorDB). Never rely on external databases or cloud storage. This ensures:
- User privacy and data ownership
- Offline functionality (Graphiti works fully offline once Docker is up)
- Transparency (users can inspect all files and Graphiti browser at http://localhost:3000)
- Easy debugging (peek into session logs and FalkorDB browser anytime)
