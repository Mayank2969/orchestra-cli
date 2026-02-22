---
name: mermaid-diagram-skill
agent: Mermaid Diagram Agent
trigger: "When a new component is designed, an architecture changes, or a handoff requests a diagram (REQUEST: DIAGRAM in handoffs.md)"
pattern: "Read context → choose diagram type → write .mmd file → validate syntax → render via MCP → embed in target .md"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Mermaid Diagram Generation

## When to Use
Invoke when:
- A new component, module, or agent handoff protocol is designed
- `handoffs.md` contains `REQUEST: DIAGRAM`
- `tech.md`, `PRD.md`, or `CLAUDE.md` is updated with a structural change
- A new skill is added that involves an agent workflow

## Diagram Type Selection

| Situation | Diagram Type |
|---|---|
| Agent handoff flow, DAG execution | Flowchart (LR) |
| Agent-to-agent protocol, interrogation phase | Sequence Diagram |
| OrchestratorAdapter hierarchy, Agent base class | Class Diagram |
| `.orchestra/` folder, memory layers | Architecture / C4 |
| COALA memory tiers | Concept map (flowchart) |

## Step-by-Step Pattern

### 1. Read context
- Read the relevant handoff or tech.md section
- Identify what needs to be visualized

### 2. Write the `.mmd` file
Save to `docs/diagrams/<diagram-name>.mmd`:

```mermaid
%% diagram: agent-handoff-flow — 2026-02-22
flowchart LR
    User["👤 User\n/orchestrate"] --> Orchestrator["🎼 Orchestrator\nIntent Architect"]
    Orchestrator --> CLIAgent["🛠 CLI Agent\nsrc/commands/"]
    CLIAgent --> TestAgent["🧪 Test Agent\ntests/"]
    TestAgent --> ContentWriter["📝 Content Writer\nsync/"]
    ContentWriter --> ProgressAgent["📊 Progress Agent\nprogress.md"]
```

Rules for `.mmd` files:
- Always include `%% diagram: <name> — <date>` at top
- Use labeled nodes — no anonymous shapes
- Prefer LR orientation for flow diagrams
- Quote node labels containing `()` or `[]`

### 3. Validate syntax

**Option A — Mermaid MCP Server (preferred if available):**
```
Use the mermaid MCP tool to render:
  input: docs/diagrams/<name>.mmd
  output_format: svg
  output_path: docs/diagrams/<name>.svg
```

**Option B — CLI fallback:**
```bash
npx -y @mermaid-js/mermaid-cli -i docs/diagrams/<name>.mmd -o docs/diagrams/<name>.svg
```

If rendering fails → read the error, fix the syntax, retry.

### 4. Embed in the target document
Add to the relevant `.md` file:

```markdown
## Architecture

```mermaid
<paste mmd content here>
```
```

### 5. Report completion
Append to `.orchestra/sync/status.md`:
```
| Mermaid Diagram Agent | Generate <name> diagram | ✅ Done | docs/diagrams/<name>.mmd |
```

## Rules
- Always validate by rendering before embedding — never embed unvalidated mermaid
- `.mmd` source files are the source of truth; embedded mermaid blocks are copies
- If MCP server is unavailable, fall back to `mmdc` CLI
- Keep diagrams focused: one concept per diagram, max 15 nodes
