# PRD: Orchestra-CLI (Local Agentic Mesh)

**Version:** 1.0
**Status:** Draft / Technical Specification
**Framework:** COALA (Cognitive Architectures for LLM Agents)

---

## 1. Executive Summary

Orchestra-CLI is a local orchestration layer for Claude Code. It moves away from linear "chat-based" development by spawning specialized sub-agents (Claude sessions) that work in parallel or sequence.

It manages a shared **Blackboard** memory on the local disk and optimizes model selection (Sonnet vs. Haiku) based on task complexity to reduce latency and cost while improving output quality.

---

## 2. Functional Requirements

### 2.1 The Intent Architect (The "Orch" Model)

- **Discovery Phase:** Before coding, the Orchestrator must "interrogate" the user via a structured template (Objective, Constraints, Stack).
- **Task Decomposition:** Breaks high-level prompts into a Directed Acyclic Graph (DAG) of sub-tasks.
- **Model Routing:** Assigns specific LLM tiers to tasks:
  - **Complex Logic / Refactoring:** Claude 3.5 Sonnet
  - **Boilerplate / Unit Tests / Documentation:** Claude 3 Haiku / Gemini Flash
- **Model-Agnostic Orchestrator:** The Orch agent itself must NOT be locked to any single provider. It must support configurable LLM backends for the orchestration layer:
  - Provider options: Anthropic (Claude), OpenAI (GPT-4o, o1), Google (Gemini), Ollama (local), or any OpenAI-compatible API.
  - Configured via `.orchestra/config.json` (e.g., `"orch_model": { "provider": "openai", "model": "gpt-4o" }`).
  - A unified `OrchestratorAdapter` interface abstracts provider-specific SDKs so swapping models requires zero changes to orchestration logic.

### 2.2 Session & Memory Management (COALA Architecture)

- **Multi-Session Spawning:** Ability to run $N$ independent Claude Code instances in parallel or async.
- **Declarative Memory (The "Blackboard"):** A local `.orchestra/memory.md` file where agents post "Facts" (e.g., *"The API key is stored in `.env.local`"*).
- **Procedural Memory (Skills):** A library of `.prompt` or `.sh` files that the Orchestrator "learns" from previous successful runs.
- **Context Passing:** The Orchestrator summarizes the output of Session A to serve as the "Briefing" for Session B.

### 2.3 Async Skill Extraction & Learning

- **Observer Agent:** A background process that monitors terminal logs and file changes.
- **Pattern Recognition:** If a user repeats a sequence (e.g., `lint → test → fix`), the agent prompts:
  > *"I've noticed a pattern. Should I save this as a 'Pre-Commit' Skill?"*
- **Feedback Loop:** Self-corrects the routing logic if a sub-agent fails a task.

### 2.4 Anti-Chatbot Guardrails

- **Pattern Detection:** The Orchestrator must detect when the user is interacting with it in a conversational / chatbot-style manner (e.g., open-ended questions, single-sentence prompts with no actionable task, follow-up messages asking "what do you think?", or dialogue that does not map to a task or objective).
- **Warning Prompt:** When chatbot-style usage is detected, the CLI must:
  1. Print a clear, friendly warning: *"⚠️  Orchestra-CLI is an agentic task orchestrator, not a chatbot. Please describe a concrete task (Objective / Constraints / Stack) so I can decompose and delegate it properly."*
  2. Redirect the user to the structured Discovery Phase template.
  3. NOT attempt to respond conversationally or answer the question directly.
- **Heuristics for Detection:**
  - Prompt length < 20 words AND contains no file paths, tech terms, or action verbs.
  - Prompt ends with `?` and contains words like "think", "feel", "opinion", "what is", "explain me".
  - More than 2 sequential inputs without a task being decomposed or a sub-agent being spawned.
- **Configurable Sensitivity:** Users can set `"chatbot_guard": "strict" | "warn" | "off"` in `.orchestra/config.json` (default: `"warn"`).

---

## 3. Non-Functional Requirements

| Feature | Requirement |
|---|---|
| **Storage** | Local-first. All state stored in `.orchestra/` (JSON/Markdown). |
| **Latency** | Orchestrator must be a "Lightweight" model to ensure < 2s routing time. |
| **Concurrency** | Support for sequential or parallel agent execution with file-lock safety. |
| **Transparency** | User must be able to "Peek" into any sub-session log at any time. |
| **Orch Model Portability** | The orchestrator LLM must be swappable at config time without code changes. Provider credentials resolved from env vars (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, etc.). |
| **No Chatbot Mode** | The CLI must never operate as a conversational assistant. Chatbot-pattern inputs must trigger a guardrail warning and redirect, not a chat response. |

---

## 4. Technical Architecture

### 4.1 The "Blackboard" File System

The CLI creates a hidden directory in the project root:

```
.orchestra/
├── state.json       # Current Task DAG and agent statuses
├── blackboard.md    # Shared project facts (Long-term memory)
├── skills/          # User-specific repetitive prompt templates
└── logs/            # Raw output from individual Claude Code sessions
```

---

## 5. Implementation Phases

### Phase 1: The Orchestration Engine (MVP)
- [ ] Build the CLI wrapper using Node.js or Python.
- [ ] Implement the "Discovery Phase" (Question/Answer flow).
- [ ] Ability to spawn two Claude Code sessions and pass a "Briefing" file to each.

### Phase 2: Cognitive Memory (COALA)
- [ ] Implement the `blackboard.md` for cross-agent communication.
- [ ] Add the "Summarizer" logic: Agent A finishes → Orchestrator summarizes result → Summaries passed to Agent B.

### Phase 3: Smart Routing & Optimization
- [ ] Integrate a lightweight model (e.g., Haiku) as the router.
- [ ] Implement Model-Tier logic (Cost/Speed optimization).
- [ ] Build the "Task Graph" visualizer in the terminal.
- [ ] **Implement `OrchestratorAdapter`:** Abstract layer supporting Anthropic, OpenAI, Google Gemini, and Ollama backends for the Orch agent itself.
- [ ] Provider selection and model config surfaced in `orchestra init` setup wizard.

### Phase 4: Self-Learning (The "Skill" Layer)
- [ ] Background "Observer" agent to watch for repetitive user commands.
- [ ] Auto-generation of prompt templates based on historical project success.

---

## 6. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| **File Conflicts** (Two agents editing `main.ts` at once) | Orchestrator enforces a "Sequential Write" lock or assigns different file-scopes to different agents. |
| **Context Bloat** | RAG-based search over local memory files instead of feeding the whole `.md` into every prompt. |
| **Provider API Drift** (Breaking SDK changes from Anthropic / OpenAI) | Pin provider SDK versions; `OrchestratorAdapter` interface isolates breakage to a single adapter file per provider. |
| **Chatbot Misuse** (Users treating Orchestra as a Q&A assistant) | Anti-chatbot guardrail (§2.4) detects and blocks conversational patterns before they reach the LLM, saving cost and preserving product identity. |