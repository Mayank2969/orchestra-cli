---
name: dispatching-parallel-agents
agent: global
trigger: "When the Orchestrator needs to run 2+ independent sub-tasks in parallel that don't share files"
pattern: "Write separate briefing files → spawn agents via Claude Code Task tool → poll status.md → collect outputs → merge into blackboard"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Dispatching Parallel Agents

## When to Use
Use when:
- Two or more tasks are **independent** (no shared file writes)
- The DAG shows parallel branches that can be executed concurrently
- `max_parallel_agents` config allows it (default: 3)

**Do NOT use** if tasks share the same output file — use sequential execution instead.

## Step-by-Step Pattern

### 1. Confirm independence
Before spawning, verify:
- [ ] Task A and Task B write to **different files**
- [ ] Neither task reads the other's output as input
- [ ] Both tasks fit within the `max_parallel_agents` limit

### 2. Write individual briefing files
Create one briefing per agent in `.orchestra/sync/`:
```markdown
# Briefing — Agent: CLI Agent — Task: implement-orch-init
*Created by Orchestrator — <ISO timestamp>*

## Task
Implement the `orch init` command.

## Files to Modify
- src/commands/init.ts (create)
- src/core/config.ts (modify)

## Constraints
- TypeScript strict mode
- Use file-lock.ts for all writes
- No direct console.log — use logger.ts

## Definition of Done
- [ ] Command scaffolded
- [ ] Config loader reads .orchestra/config.json
- [ ] Biome passes
```

### 3. Spawn agents via Claude Code Task tool
```
[SPAWN] Orchestrator → Claude Code Task
Agent: CLI Agent
Briefing: .orchestra/sync/briefing-cli-init.md
CLAUDE.md: .claude/agents/cli-agent.md (or agent_prompt.md §Agent 7)
```

Spawn each agent as a separate Claude Code Task subagent.

### 4. Monitor via status.md
Poll `.orchestra/sync/status.md` for agent status:
- 🔄 In Progress → wait
- ✅ Done → collect output
- ❌ Blocked → read blockers from handoffs.md, resolve, re-spawn

### 5. Collect outputs and merge
After all agents report ✅:
- Read each agent's output/facts from `.orchestra/sync/handoffs.md`
- Append consolidated facts to `.orchestra/blackboard.md`
- Trigger the next sequential phase

### 6. Teardown
- Archive completed briefing files
- Update `sync/status.md` to reflect parallel batch complete

## Rules
- **File scope isolation is mandatory** — if in doubt, run sequentially
- Use `p-limit` (already in dependencies) to cap concurrency at `max_parallel_agents`
- Each spawned agent gets its own briefing file — never share one briefing between agents
- If any agent in a parallel batch fails (❌), pause the entire batch before continuing
