# tech.md — Orchestra-CLI Technical Design Document

**Version:** 1.0  
**Status:** Living Document  
**Owner:** Orchestra-CLI Core Team  
**Last Updated:** 2026-02-22

> ⚙️ This document is implementation-ready. Every A/B decision is resolved in [`delta.md`](./delta.md). An intern following this doc should never need to make a architectural judgment call.

---

## 1. Technology Stack

### 1.1 CLI Runtime: TypeScript (Node.js)

**Decision: TypeScript.** See `delta.md §D-01` for full rationale.

> **D-01 summary:** Distribution via `npm install -g orchestra-cli` suits the developer audience. Claude Code is TypeScript — staying in the same ecosystem makes hook/skill integration natural. Phase 4 ML work can be offloaded to a Python sidecar via `child_process` without requiring the CLI itself to be Python.

- Runtime: **Node.js 20+ (LTS)**
- Language: **TypeScript 5.x** (strict mode enabled)
- Package Manager: **pnpm** (faster installs, better monorepo support)
- Entry Point: `src/index.ts` → compiled to `dist/index.js`
- Global CLI install: `npm install -g orchestra-cli`

### 1.2 Core Dependencies

| Package | Purpose |
|---|---|
| `commander` | CLI argument/subcommand parsing |
| `inquirer` | Interactive interrogation prompts |
| `chalk` | Terminal color/styling |
| `ora` | Spinner/progress indicators |
| `zod` | Runtime schema validation for config & memory |
| `gray-matter` | Parse YAML frontmatter in `.md` files |
| `fast-glob` | File system scanning for skill discovery |
| `p-limit` | Concurrency limiter for parallel agent runs |
| `conf` | User-level config persistence (`~/.config/orchestra`) |
| `@anthropic-ai/sdk` | Anthropic Claude adapter |
| `openai` | OpenAI / OpenAI-compatible adapter |
| `@google/generative-ai` | Google Gemini adapter |

### 1.3 Dev Dependencies

| Package | Purpose | Decision |
|---|---|---|
| `vitest` | Unit & integration testing | `delta.md §D-08` — chosen over Jest for native TS/ESM support and 10–30× hot-reload speed |
| `tsx` | Dev runner (no compile step in dev) | — |
| `tsup` | Production bundler | — |
| `@biomejs/biome` | Linting + formatting (replaces ESLint + Prettier) | `delta.md §D-10` — single tool, zero config, 10–100× faster than ESLint + Prettier |

---

## 2. Repository Structure

```
orchestra-cli/
├── src/
│   ├── index.ts                     # CLI entry (commander root)
│   ├── commands/                    # One file per CLI command
│   │   ├── init.ts                  # `orch init` – project setup wizard
│   │   ├── run.ts                   # `orch run` – execute a task
│   │   ├── peek.ts                  # `orch peek` – inspect agent session logs
│   │   └── skill.ts                 # `orch skill` – manage skills library
│   ├── core/
│   │   ├── orchestrator.ts          # Main Orchestrator class
│   │   ├── interrogator.ts          # Discovery Phase / template engine
│   │   ├── dag.ts                   # DAG builder & walker
│   │   ├── blackboard.ts            # Read/write .orchestra/blackboard.md
│   │   ├── chatbot-guard.ts         # Anti-chatbot pattern detection
│   │   └── config.ts                # Load/validate .orchestra/config.json
│   ├── adapters/                    # OrchestratorAdapter implementations
│   │   ├── base.ts                  # Abstract OrchestratorAdapter interface
│   │   ├── anthropic.ts             # Anthropic Claude adapter
│   │   ├── openai.ts                # OpenAI / OpenAI-compatible adapter
│   │   ├── gemini.ts                # Google Gemini adapter
│   │   └── ollama.ts                # Ollama (local) adapter
│   ├── agents/                      # Built-in specialist agents
│   │   ├── base-agent.ts            # Abstract Agent class
│   │   ├── test-agent.ts            # Test Agent
│   │   ├── mermaid-agent.ts         # Mermaid Diagram Agent
│   │   ├── claude-code-agent.ts     # Claude Code Context Agent
│   │   ├── letta-agent.ts           # Letta Memory Context Agent
│   │   ├── content-writer-agent.ts  # Content Writer Agent
│   │   ├── skills-agent.ts          # Skills Extraction Agent
│   │   ├── cli-agent.ts             # CLI Change Agent
│   │   └── progress-agent.ts        # Progress Updater Agent
│   ├── memory/
│   │   ├── rag.ts                   # RAG search over .orchestra/ md files
│   │   └── summarizer.ts            # Agent output summarization
│   ├── sync/                        # Agent scratchpad management
│   │   ├── scratchpad.ts            # Read/write sync/ folder files
│   │   └── handoff.ts               # Handoff protocol helpers
│   ├── skills/
│   │   ├── loader.ts                # Load skills from .orchestra/skills/
│   │   └── extractor.ts             # Pattern recognition & skill gen
│   └── utils/
│       ├── file-lock.ts             # File locking for concurrent writes
│       ├── logger.ts                # Structured terminal logger
│       └── template.ts              # Template renderer (Mustache-style)
├── templates/                       # Built-in interrogation templates
│   ├── default.md                   # General-purpose project template
│   ├── feature.md                   # Feature development template
│   ├── bug-fix.md                   # Bug investigation template
│   └── refactor.md                  # Refactoring template
├── .orchestra/                      # Runtime state (per project, gitignored)
│   ├── config.json                  # Project-level config
│   ├── state.json                   # Current Task DAG + agent statuses
│   ├── blackboard.md                # Shared facts (long-term memory)
│   ├── skills/                      # Learned prompt templates
│   ├── logs/                        # Per-agent raw session logs
│   └── sync/                        # Agent scratchpad (see §6)
│       ├── status.md
│       ├── validation.md
│       ├── handoffs.md
│       └── progress.md
├── tests/
├── package.json
├── tsconfig.json
├── biome.json
└── README.md
```

---

## 3. CLI Commands

```
orch init              Initialize orchestra in the current project
orch run [task]        Run a task (triggers interrogation if no task given)
orch peek [agent-id]   Inspect session logs for a specific agent
orch skill list        List all available skills
orch skill add <file>  Register a new skill manually
orch status            Show current DAG state and agent statuses
orch config set <k> <v> Set a config value in .orchestra/config.json
```

### 3.1 `orch init` Flow

1. Check if `.orchestra/` exists → if yes, ask to reset or abort.
2. Ask user which **Claude Code configuration** settings to update (see §3.2).
3. Ask user to select an **interrogation template** (`default`, `feature`, `bug-fix`, `refactor`, or custom).
4. Run the **Discovery Phase** (interrogation) using the selected template.
5. Generate three mandatory files:
   - `PRD.md` — Product/Task Requirements Document
   - `tech.md` — Technical design notes
   - `CLAUDE.md` — Claude Code behavioral instructions for this project
6. Block all `orch run` commands until all three files exist and are non-empty.
7. Create `.orchestra/` folder with initial `config.json`, `state.json`, `blackboard.md`, and `sync/` files.

### 3.2 Claude Code Configuration Hints

During `orch init`, the Orchestrator asks:

> *"To help agents run as independently as possible, would you like me to suggest updates to your Claude Code settings?"*

It then checks and optionally sets:
- `allowedTools` — which tools Claude Code instances may use autonomously
- `autoApprovalSettings` — file read/write permissions
- `hooks` — pre/post task hooks for skill extraction
- `maxTokens` — per-session token budget

These map directly to Claude Code's `settings.json` or project-level `.claude/settings.json`.

---

## 4. OrchestratorAdapter — Model-Agnostic Layer

### 4.1 Interface Definition

```typescript
// src/adapters/base.ts
export interface OrchestratorAdapter {
  complete(prompt: string, options?: CompletionOptions): Promise<string>;
  stream(prompt: string, options?: CompletionOptions): AsyncIterable<string>;
  modelId: string;
  provider: string;
}

export interface CompletionOptions {
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
}
```

### 4.2 Config Schema

```json
// .orchestra/config.json
{
  "orch_model": {
    "provider": "anthropic",
    "model": "claude-3-5-haiku-20241022",
    "api_key_env": "ANTHROPIC_API_KEY"
  },
  "chatbot_guard": "warn",
  "max_parallel_agents": 3,
  "template": "default"
}
```

### 4.3 Provider Resolution — Singleton Pattern (`delta.md §D-02`)

On startup, `config.ts`:
1. Reads `orch_model.provider` from config
2. Dynamically imports the matching adapter: `adapters/{provider}.ts`
3. Reads the API key from `process.env[orch_model.api_key_env]`
4. Returns a **single, shared `OrchestratorAdapter` instance** — injected into all commands via DI

> **D-02 decision: Singleton adapter.** Startup costs (config read, env resolution, SDK init) happen once. The adapter is stateless after construction — sharing it is safe. Each command receives the adapter via dependency injection; commands must NOT instantiate adapters directly.

**Supported providers (MVP):** `anthropic`, `openai`, `gemini`, `ollama`  
**OpenAI-compatible:** Any `openai` adapter with custom `base_url` in config.

---

## 5. Interrogation Phase & Document Generation

### 5.1 Template System

Templates live in `templates/` as markdown files with YAML frontmatter:

```markdown
---
name: Feature Development
description: For building a new feature end-to-end
questions:
  - id: objective
    prompt: "What is the feature? Describe it in one sentence."
    required: true
  - id: constraints
    prompt: "What are the constraints? (time, tech stack, breaking changes?)"
    required: true
  - id: stack
    prompt: "What is the relevant tech stack?"
    required: true
  - id: acceptance
    prompt: "How will you know this is done? (acceptance criteria)"
    required: true
  - id: out_of_scope
    prompt: "What is explicitly out of scope?"
    required: false
---
```

### 5.2 Template Selection (`delta.md §D-09`)

Users select a template at `orch init` time. Built-ins:

| Template | Use case |
|---|---|
| `default` | General-purpose |
| `feature` | New feature development |
| `bug-fix` | Debugging / regression |
| `refactor` | Code restructuring without behaviour change |
| `<custom-path>` | User-supplied `.md` template |

> **D-09 decision: User-selectable templates.** Forcing a generic template for every bug fix creates friction. Templates only govern the *questions asked*; document generation is always LLM-driven (see §5.3).

### 5.3 Document Generation — LLM-Generated (`delta.md §D-06`)

After interrogation, the **Orch model** synthesises the answers into three documents using structured system prompts. The interrogation template drives the *questions*, not the output format.

> **D-06 decision: LLM-generated (not template-filled).** Template filling produces generic, low-value specs. The Orch model synthesises answers into project-specific documents — this is a core value proposition. `interrogator.ts` passes the collected answers + a generation system prompt to the adapter; the adapter returns the document content.

| File | Content |
|---|---|
| `PRD.md` | Requirements, acceptance criteria, constraints, scope |
| `tech.md` | Architecture, stack decisions, implementation phases |
| `CLAUDE.md` | Claude Code behavioural rules for this specific project/task |

**Gate:** `orch run` checks for all three files. If missing or empty → error:

```
✗ Missing required documents: tech.md
  Run `orch init` to complete the interrogation phase first.
```

---

## 6. Agent System

### 6.1 Design Principle (`delta.md §D-04`)

Orchestra-CLI does **not** re-implement Claude's native agent capabilities. Instead it:
- Uses Claude Code's **native agent/sub-agent capability** — no custom process spawning
- Defines **specialist agents** as CLAUDE.md-configured Claude Code instances
- Passes task context from the Orchestrator via briefing files written to `sync/`

> **D-04 decision: Claude Code native agents.** Re-implementing process spawning, stdin/stdout routing, and session management is out of scope — Claude Code already does this. Orchestra's job is orchestration (DAG, routing, memory), not process management.

### 6.2 Built-in Specialist Agents (from `agent_prompt.md`)

**Why these exist:** Each agent has a narrow, non-overlapping file scope. Specialist agents prevent the "god prompt" problem where one large session tries to do everything and loses coherence. They also enable true parallelism — the DAG engine can run non-dependent agents simultaneously.

| # | Agent | Trigger | Responsibility |
|---|---|---|---|
| 1 | **Test Agent** | After any feature implementation | Write and run tests for any code produced by other agents |
| 2 | **Mermaid Diagram Agent** | On architecture/flow change | Generate `.mmd` diagrams for flow, sequence, and architecture |
| 3 | **Claude Code Agent** | On any Claude API/tool reference | Provide authoritative Claude Code context (hooks, skills, commands, settings) |
| 4 | **Letta Agent** | On any memory/persistence query | Provide all Letta memory management patterns and context |
| 5 | **Content Writer Agent** | After any agent completes work | Write structured progress to `sync/status.md`, `sync/validation.md`, `sync/handoffs.md` |
| 6 | **Skills Agent** | Observer (background) | Detect repetitive patterns (≥3 occurrences) and generate skills |
| 7 | **CLI Agent** | On any CLI-layer change | Own all `src/commands/` and `src/core/` changes |
| 8 | **Progress Agent** | After any milestone | Update `sync/progress.md` with current completion state |

### 6.3 Agent Base Class

**Why this exists:** The base class enforces the shared contract: every agent reads from blackboard, writes to sync/, and uses file-lock. Without this, agents would each re-implement file I/O differently, causing races and inconsistent formats.

```typescript
// src/agents/base-agent.ts
export abstract class OrchestraAgent {
  abstract name: string;
  abstract systemPrompt: string;
  abstract handleTask(task: AgentTask): Promise<AgentResult>;

  protected async writeScratchpad(file: ScratchpadFile, content: string): Promise<void>;
  protected async readBlackboard(): Promise<string>;
  protected async postFact(fact: string): Promise<void>;
}
```

### 6.4 Claude Code Sub-Agents (`.claude/agents/`) — Task Tool

**Why these exist:** The 8 specialist agents above are orchestrated via the DAG engine — they're designed for structured, planned task flows. The `.claude/agents/` sub-agents are different: they're **on-demand cognitive tools** the main Claude Code session spawns via the Task tool for ad-hoc work. They keep the main session's context window lean by offloading file-heavy operations.

**What was added:** 5 sub-agents targeting the most common main-session tasks:

| Agent | Model | Why it was added | Key capability |
|---|---|---|---|
| `claude-code-expert` | sonnet | Claude Code APIs change frequently; one agent stays current on hooks/MCP/commands | Authoritative Claude Code reference |
| `code-auditor` | sonnet | Security and quality reviews should not interrupt implementation flow | Async review without blocking CLI Agent |
| `memory-specialist` | sonnet | Main session should never do memory bookkeeping — too costly in tokens | Syncs `blackboard.md` → Graphiti Tier 1 |
| `scribe-scratchpad-cleaner` | — | `sync/` files accumulate `[RAW]` entries that degrade file quality over time | Formats, consolidates, archives sync/ files |
| `visual-architect` | — | Diagram generation is CPU-intensive (Mermaid rendering) and distracting in main flow | Generate + render + embed `.mmd` diagrams |

### 6.5 Sub-Agent First Operating Rule

**Why this rule exists:** The main Claude Code session has a fixed context window. Every line of code read, every file analysed, and every LLM call made in the main session consumes this window. In a complex project like Orchestra-CLI, an agent that does everything in the main session will:
1. Hit context limits mid-task
2. Lose coherence between tasks
3. Miss the point of the multi-agent architecture it's building

**Rule:** The main session is a **router**, not an implementer.

```
main session responsibilities:
  ✅ Parse user intent
  ✅ Spawn sub-agent for the task
  ✅ Read the sub-agent result from sync/handoffs.md
  ✅ call add_episode (Graphiti) with the outcome
  ✅ Route to the next sub-agent if needed
  ❌ Do NOT implement multi-file features
  ❌ Do NOT do memory bookkeeping
  ❌ Do NOT generate diagrams
  ❌ Do NOT format sync/ files
```

---

## 7. Agent Scratchpad — Sync Folder Protocol

The `.orchestra/sync/` folder is the **shared scratchpad** for agent-to-agent communication. No agent communicates directly; all handoffs go through these files.

### 7.1 File Schemas

#### `sync/status.md`
```markdown
## Agent Status — [ISO Timestamp]

| Agent | Task | Status | Notes |
|---|---|---|---|
| CLI Agent | Implement `orch init` command | ✅ Done | See logs/cli-agent-001.log |
| Test Agent | Test `orch init` | 🔄 In Progress | — |
```

#### `sync/validation.md`
```markdown
## Validation Log — [ISO Timestamp]

### ✅ Validated
- `orch init` correctly creates `.orchestra/` folder — [Test Agent, 2026-02-22]

### ❌ Failed
- None

### ⏳ Pending Validation
- `orch run` DAG execution
```

#### `sync/handoffs.md`
```markdown
## Handoffs — [ISO Timestamp]

### From: CLI Agent → Test Agent
**Task:** Validate the `orch init` command implementation  
**Briefing:** Init command created at `src/commands/init.ts`. Tests expected in `tests/commands/init.test.ts`.  
**Files changed:** `src/commands/init.ts`, `src/core/config.ts`  
**Blockers:** None
```

#### `sync/progress.md`
```markdown
## Progress — [ISO Timestamp]

### Phase 1 — MVP
- [x] CLI entry point scaffolded
- [x] `orch init` command
- [ ] `orch run` command
- [ ] Agent spawning via Claude Code

### Overall: 23% complete
```

### 7.2 Write Protocol (`delta.md §D-03`)

> **D-03 decision: File-based scratchpad, no direct agent-to-agent calls.** Direct IPC couples agents tightly and makes debugging hard. File-based handoffs are inspectable, durable across crashes, and align with the local-first philosophy. The sync folder acts as a persistent message bus.

- Only the **Content Writer Agent** (Agent 5) writes to `status.md`, `validation.md`, `handoffs.md`.
- Only the **Progress Agent** (Agent 8) writes to `progress.md`.
- All other agents **append a `[RAW]` request** to `handoffs.md` using the handoff schema, then the Content Writer formats and consolidates.
- **File lock** (`file-lock.ts`) must be acquired before any sync/ write to prevent corruption.

---

## 8. Anti-Chatbot Guardrail (`delta.md §D-11`)

> **D-11 decision: Default mode = `warn`.** A hard `strict` block as the default creates a hostile first experience for new users. `warn` educates while still allowing the user to proceed. Power users can set `strict` in config; `off` is available for automation pipelines.

See PRD §2.4 for full requirements. Implementation:

```typescript
// src/core/chatbot-guard.ts
export function detectChatbotPattern(input: string, sessionHistory: string[]): GuardResult {
  const wordCount = input.trim().split(/\s+/).length;
  const hasActionVerb = ACTION_VERBS.some(v => input.toLowerCase().includes(v));
  const hasTechTerm = TECH_TERMS.some(t => input.toLowerCase().includes(t));
  const isQuestion = input.trimEnd().endsWith('?');
  const hasConversationalKeyword = CONVERSATIONAL_KEYWORDS.some(k => input.toLowerCase().includes(k));
  const noAgentSpawnedRecently = sessionHistory.length >= 2 && !sessionHistory.some(h => h.includes('AGENT_SPAWNED'));

  const isChatbot =
    (wordCount < 20 && !hasActionVerb && !hasTechTerm) ||
    (isQuestion && hasConversationalKeyword) ||
    noAgentSpawnedRecently;

  return { isChatbot, confidence: computeConfidence(...) };
}
```

**Default config:** `chatbot_guard: "warn"` — warns the user and redirects; does NOT hard-block.

**Warning output (warn mode):**
```
⚠️  Orchestra-CLI is an agentic task orchestrator, not a chatbot.

Please describe a concrete task using the Discovery Phase format:
  → Objective: What do you want to build/fix?
  → Constraints: Time, stack, breaking changes?
  → Acceptance: How will you know it's done?

Run `orch run` with a structured task description to proceed.
```

**Modes:**

| Mode | Behaviour |
|---|---|
| `warn` *(default)* | Print warning + redirect; user can still type their next input |
| `strict` | Print warning + **block** — input is discarded, prompt re-shown |
| `off` | Guard disabled entirely (automation pipelines) |

---

## 9. Memory System — Three-Tier Architecture

```
Tier 1 — Graphiti Knowledge Graph (long-term, cross-session)
  Engine  : FalkorDB (Redis-compatible graph DB)
  Server  : Docker — zepai/knowledge-graph-mcp:latest
  MCP URL : http://localhost:8000/mcp/
  LLM     : gemini-2.0-flash via GOOGLE_API_KEY
  Embedder: text-embedding-004 (768 dims)
  Start   : cd ~/graphiti/mcp_server/docker && docker compose up -d

Tier 2 — Blackboard (.orchestra/blackboard.md) (session declarative)
  Format  : append-only markdown bullets
  Search  : TF-IDF (MVP) → LanceDB (Phase 3)
  Sync    : memory-specialist agent writes to Tier 1 after milestones

Tier 3 — Sync Scratchpad (.orchestra/sync/) (in-flight agent state)
  Files   : status.md, handoffs.md, validation.md, progress.md
  Owner   : Content Writer Agent + scribe-scratchpad-cleaner
```

### 9.1 Graphiti MCP Integration

Graphiti provides temporal knowledge graph memory that persists **across Claude Code sessions**. This is the primary source of truth for project facts, decisions, and past milestones.

**Tools available in Claude Code sessions:**

| Tool | When to call |
|---|---|
| `search_facts(query, group_id)` | **Session start** — recall relevant prior context |
| `add_episode(content, group_id)` | After any significant decision, milestone, or discovery |
| `search_nodes(query)` | Find entities — agents, modules, files |
| `get_entity(name)` | Get full entity detail |
| `delete_episode(id)` | Remove stale/incorrect memory |
| `clear_graph(group_id)` | Nuclear reset (use sparingly) |

**Session start protocol:**
```typescript
// Always run at the beginning of any new Claude Code session
const priorContext = await graphiti.search_facts({
  query: "orchestra-cli recent decisions and current state",
  group_id: "orchestra-cli"
});
```

**After milestone protocol:**
```typescript
// After completing any feature or making an architectural decision
await graphiti.add_episode({
  content: "Implemented orch init command. Uses Inquirer for prompts, writes .orchestra/config.json. All tests pass.",
  group_id: "orchestra-cli",
  source_description: "CLI Agent — orch init implementation"
});
```

**Configuration (`.env` at `~/graphiti/mcp_server/.env`):**
```bash
GOOGLE_API_KEY=<your Gemini key>
GRAPHITI_GROUP_ID=orchestra-cli
FALKORDB_URI=redis://localhost:6379
FALKORDB_DATABASE=orchestra-cli
SEMAPHORE_LIMIT=5
```

### 9.2 Blackboard (Declarative Memory) — TF-IDF MVP (`delta.md §D-05`)

- Format: `.orchestra/blackboard.md` — append-only markdown
- Each fact is a single-line bullet: `- [AGENT] [TIMESTAMP] Fact text`
- **MVP:** RAG search powered by simple **TF-IDF** over fact lines — sub-millisecond on <500 lines, zero extra dependencies
- **Phase 3 upgrade:** Switch to **LanceDB** (pure Node.js, no Python required) when blackboard entries can grow large
- Agents query: `blackboard.search("API key location")` → returns top-3 matching facts

> **D-05 decision: TF-IDF for MVP, LanceDB in Phase 3.** A vector DB in MVP increases install surface for a feature that works fine with ~50–200 facts. Revisit at Phase 3 scale — use LanceDB (not Chroma) to preserve the no-Python constraint.

### 9.3 Skills (Procedural Memory) — Local→Global Promotion (`delta.md §D-07`)

- Stored as `.orchestra/skills/<name>.md` with YAML frontmatter
- Frontmatter: `agent`, `trigger`, `pattern`, `created_at`, `use_count`
- **Skills start local** (`.orchestra/skills/`) — pattern detected by Skills Agent (≥3 occurrences)
- **Promoted to global** (`.claude/skills/`) only when the pattern is used across **2+ agents** AND user confirms

> **D-07 decision: Local → global promotion.** Not all patterns are globally useful. Promoting only cross-agent patterns keeps `.claude/skills/` clean and avoids polluting the global skill space with agent-specific workflows.

### 9.4 Context Passing

```
Agent A completes → Output summarized by Orchestrator (Summarizer)
→ Summary appended to blackboard + written to sync/handoffs.md
→ Agent B receives handoffs.md as part of its briefing context
→ memory-specialist syncs blackboard.md facts to Graphiti after milestone
```

### 9.5 Memory Sync Responsibility

> The `memory-specialist` Claude Code sub-agent (`/claude/agents/memory-specialist.md`) is responsible for syncing Tier 2 → Tier 1 after each major milestone. Spawn it using the Task tool — do not do memory sync in the main session.

---

## 10. Skills Agent — Pattern Detection

```
Threshold: 3 identical or near-identical sequences within a session
Near-identical: >80% token overlap using Jaccard similarity
```

**Scope rules:**
- Pattern used by **1 agent only** → create agent-local skill in `.orchestra/skills/`
- Pattern used by **2+ agents** → promote to global `.claude/skills/` / `.orchestra/skills/global/`
- User is prompted before any skill is created: *"I've seen this pattern 3 times. Save as skill 'pre-commit-check'? [Y/n]"*

---

## 11. Claude Code Integration

Orchestra-CLI mirrors Claude Code's architecture for all Claude-adjacent features:

| Claude Code Concept | Orchestra-CLI Equivalent |
|---|---|
| `CLAUDE.md` | Generated per project by `orch init` |
| Hooks (`PreToolUse`, `PostToolUse`) | Used by Skills Agent observer |
| `/commands` (slash commands) | `orch skill` maps to custom slash commands |
| `settings.json` → `allowedTools` | Configured during `orch init` wizard |
| Sub-agents | Claude Code native agents, not custom-spawned |
| `.claude/skills/` | Global skill promotion target |

Reference: Claude Code source — `anthropics/claude-code` (GitHub)

---

## 12. Error Handling & Safety

- All file writes go through `file-lock.ts` (uses `proper-lockfile` package)
- DAG validation runs before execution: detects cycles using DFS
- Agent timeouts: configurable per agent, default 120s
- On failure: Orchestrator logs to `.orchestra/logs/`, posts failure fact to blackboard, and asks user how to proceed
- `orch run` is **idempotent**: re-running a partially completed DAG resumes from the last successful node

---

## 13. Testing Strategy

- **Unit tests** (`vitest`): Each adapter, guard, DAG function
- **Integration tests**: `orch init` end-to-end with a mock LLM adapter
- **Snapshot tests**: Document generation (PRD.md, tech.md, CLAUDE.md output)
- **CI**: GitHub Actions matrix (Node 20, Node 22) on push + PR

---

## 14. Configuration Reference

Full `.orchestra/config.json` schema:

```json
{
  "orch_model": {
    "provider": "anthropic | openai | gemini | ollama",
    "model": "<model-id>",
    "api_key_env": "<ENV_VAR_NAME>",
    "base_url": "<optional, for openai-compatible>"
  },
  "chatbot_guard": "strict | warn | off",
  "max_parallel_agents": 3,
  "template": "default | feature | bug-fix | refactor | <custom-path>",
  "agent_timeout_ms": 120000,
  "skills_pattern_threshold": 3,
  "rag_top_k": 3
}
```
