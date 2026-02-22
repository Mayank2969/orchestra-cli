---
name: tapestry
agent: Letta Agent
trigger: "When a new major document is added (PRD, tech.md, a new spec), or when the Letta Agent is asked to find cross-document relationships"
pattern: "Read all project documents → extract named entities and concepts → write cross-reference links into blackboard.md → optionally sync to Graphiti"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Tapestry (Knowledge Network Weaving)

## When to Use
Use this skill when:
- A new document is created (`PRD.md`, `tech.md`, a new spec file)
- An agent asks "where is X documented?" and the answer is unclear
- The blackboard has grown and needs relational structure
- You want to sync project knowledge into Graphiti MCP's knowledge graph

## Step-by-Step Pattern

### 1. Inventory all project documents
```
PRD.md, tech.md, CLAUDE.md, delta.md, progress.md
.orchestra/blackboard.md
.orchestra/sync/*.md
templates/*.md
```

### 2. Extract named entities per document
For each document, extract:
- **Components**: class names, file paths, module names
- **Concepts**: architecture patterns, decisions
- **Agents**: which agent owns what
- **Links**: doc A references concept X, which is defined in doc B

### 3. Write a cross-reference index to blackboard

Append to `.orchestra/blackboard.md`:
```
- [Letta Agent] [<timestamp>] TAPESTRY: OrchestratorAdapter defined in tech.md §4, implemented in src/adapters/base.ts, referenced in PRD.md §2.1
- [Letta Agent] [<timestamp>] TAPESTRY: Interrogation Phase: tech.md §5 (spec), src/core/interrogator.ts (impl), templates/ (templates)
- [Letta Agent] [<timestamp>] TAPESTRY: Skills system: tech.md §10 (spec), delta.md §D-07 (scope decision), .claude/skills/ (global), .orchestra/skills/ (local)
```

### 4. Sync to Graphiti MCP (if available)
```bash
# Post each cross-reference as a named entity relationship
graphiti add-episode \
  --group-id orchestra-cli \
  --source-description "Tapestry relationship" \
  --content "OrchestratorAdapter: defined tech.md §4, impl src/adapters/base.ts"
```

### 5. Generate a knowledge map (optional)
If the Mermaid Diagram Agent is available, request a concept map:
```
[TAPESTRY REQUEST] Letta Agent → Mermaid Diagram Agent
Generate a concept map showing all document relationships extracted during tapestry run.
Output: docs/diagrams/knowledge-map.mmd
```

## Rules
- Only add TAPESTRY entries to blackboard — never modify existing entries
- Graphiti sync is optional — tapestry works without it
- Keep cross-reference lines short (≤ 120 chars)
- Re-run tapestry after any major document update, not just at init
