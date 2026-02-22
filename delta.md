# delta.md — A/B Decision Log

**Purpose:** Every architectural fork that could block an implementor is resolved here.  
Tech.md references these decisions by ID (e.g., `delta.md §D-01`).  
Once decided, entries are **immutable** — open a new entry if revisiting.

---

## D-01 · CLI Language: TypeScript vs Python

| | TypeScript | Python |
|---|---|---|
| **Async/concurrency** | ✅ Native async/await, event loop | ⚠️ asyncio, but GIL complications |
| **CLI ecosystem** | ✅ Commander, Inquirer, Chalk (mature) | ✅ Click, Rich, Typer (also mature) |
| **Claude integration** | ✅ Official `@anthropic-ai/sdk` (TS-first) | ✅ Official `anthropic` Python SDK |
| **File ops** | ✅ Fast, native | ✅ Equally fine |
| **AI/ML (Phase 4)** | ⚠️ Less ML libraries | ✅ Strong (NumPy, HuggingFace) |
| **Distribution** | ✅ `npx` / global npm install — zero friction for devs | ⚠️ Requires Python runtime, venv |
| **Claude Code alignment** | ✅ Claude Code itself is TypeScript | — |

**✅ DECISION: TypeScript**

> Rationale: Distribution via `npm install -g orchestra-cli` requires zero runtime setup for developers. Claude Code is TypeScript — staying in the same ecosystem makes skill/hook integration natural. For Phase 4 ML features, a Python sidecar process can be invoked via `child_process` if needed — this does not require the entire CLI to be Python.

---

## D-02 · Orch Model: Single shared adapter vs per-command adapter

**Option A:** One adapter instance created at startup, reused across all commands.  
**Option B:** Each command creates its own adapter instance.

**✅ DECISION: Option A (singleton adapter)**

> Rationale: Startup costs (reading config, resolving env vars, SDK initialization) should happen once. The adapter is stateless after construction — sharing it is safe. Use dependency injection to pass the adapter to all commands.

---

## D-03 · Agent communication: Direct agent-to-agent calls vs scratchpad files

**Option A:** Agents call each other directly via IPC or function calls.  
**Option B:** All communication via `.orchestra/sync/` scratchpad files.

**✅ DECISION: Option B (scratchpad / file-based)**

> Rationale: Direct IPC couples agents tightly and makes debugging hard. File-based handoffs are inspectable, durable across crashes, and align with the "local-first" philosophy. The sync folder acts as a persistent message bus — any agent can catch up by reading the files. Consistent with how Claude Code itself uses files as its primary communication channel.

---

## D-04 · Agent spawning: Custom process spawning vs Claude Code native agents

**Option A:** Orchestra spawns independent Claude Code processes.  
**Option B:** Use Claude Code's native agent/sub-agent capability.

**✅ DECISION: Option B (Claude Code native agents)**

> Rationale: Re-implementing process spawning, stdin/stdout routing, and session management is significant scope that Claude Code already handles. Using native agents also benefits from Claude Code's existing context window management, tool routing, and session isolation. Orchestra's job is orchestration (DAG, routing, memory), not process management.

---

## D-05 · Memory RAG: Vector DB vs TF-IDF over disk

**Option A:** Embed memory facts using a local vector DB (e.g., LanceDB, Chroma).  
**Option B:** Simple TF-IDF + keyword scoring over `.orchestra/blackboard.md` at query time.

**✅ DECISION: Option B (TF-IDF) for MVP, Option A in Phase 3**

> Rationale: Adding a vector DB in MVP increases install surface and complexity for a feature that works fine with ~50–200 facts in a project. TF-IDF on a < 500 line markdown file is sub-millisecond. Revisit in Phase 3 when blackboard entries can grow large. When upgrading, use LanceDB (pure Node.js, no Python required).

---

## D-06 · Interrogation output: AI-generated docs vs template-filled docs

**Option A:** Orchestrator LLM generates PRD.md/tech.md from scratch based on answers.  
**Option B:** Mustache-style templates are filled with interrogation answers, no LLM involvement.

**✅ DECISION: Option A (LLM-generated)**

> Rationale: The quality of generated PRD.md and tech.md is the core value proposition of the interrogation phase. Template filling produces generic docs. Using the Orch model to synthesize answers into structured documents produces project-specific, high-quality specs. The interrogation template (Option B) is used only for the *questions*, not the output.

---

## D-07 · Skills scope: Per-agent skills vs global skills

**Option A:** All skills are always global (`.claude/skills/`).  
**Option B:** Skills start local (`.orchestra/skills/`) and are promoted to global when used across agents.

**✅ DECISION: Option B (local → global promotion)**

> Rationale: Not all patterns are globally useful. Promoting only cross-agent patterns keeps the global skill space clean and reduces noise for users. The Skills Agent handles promotion automatically when the threshold (3 agents, same pattern) is met, with user confirmation.

---

## D-08 · CLI test framework: Jest vs Vitest

**Option A:** Jest — most popular, large ecosystem.  
**Option B:** Vitest — native TypeScript support, ES modules, faster.

**✅ DECISION: Vitest**

> Rationale: No transpilation config needed, works out-of-the-box with TypeScript + ES modules. Significantly faster than Jest (10–30x in hot reload mode). API is Jest-compatible so migration path exists if ever needed.

---

## D-09 · Interrogation template: Single default vs user-selectable

**Option A:** Always run the same generic interrogation template.  
**Option B:** User selects a template at init time (built-ins + custom path).

**✅ DECISION: Option B (user-selectable)**

> Rationale: A bug-fix interrogation needs different questions than a new feature. Forcing a user through "What is the stack?" for every bug fix creates friction and reduces adoption. Templates are cheap to add and significantly improve quality of generated docs.

---

## D-10 · Linter/Formatter: ESLint + Prettier vs Biome

**Option A:** ESLint + Prettier — industry standard, mature plugin ecosystem.  
**Option B:** Biome — single tool, 10–100x faster, zero config, Rust-based.

**✅ DECISION: Biome**

> Rationale: New project with no legacy config debt. Biome handles both linting and formatting in one tool with one config file. Speed advantage is significant in CI. No tradeoff for this project's needs.

---

## D-11 · Chatbot guard default mode: strict vs warn vs off

**Option A:** Default to `strict` (block chatbot inputs entirely).  
**Option B:** Default to `warn` (warn but allow user to override and proceed).  
**Option C:** Default to `off`.

**✅ DECISION: Option B (default: warn)**

> Rationale: New users may not immediately know the expected input format. A hard block (`strict`) as default could create a hostile first experience. `warn` educates while still allowing progress. Power users can set `strict` in config. `off` is available for edge-case automation pipelines.
