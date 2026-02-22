---
name: test-driven-development
agent: Test Agent
trigger: "Before the CLI Agent starts implementing any new feature — the Test Agent must write failing tests first"
pattern: "Write failing tests → hand off to CLI Agent → CLI Agent makes them pass → Test Agent verifies → mark Done"
created_at: 2026-02-22T04:53:00Z
use_count: 0
scope: global
suggested_by: manual
---

# Skill: Test-Driven Development (TDD)

## When to Use
Use for **all new feature implementations** in Orchestra-CLI. The Test Agent runs this skill BEFORE the CLI Agent writes any implementation code.

## Step-by-Step Pattern (Red → Green → Refactor)

### 🔴 Phase 1: RED — Write failing tests

The Test Agent reads the feature brief and writes tests **against the expected interface**, not the implementation.

Test file location: `tests/<feature>.test.ts`

```typescript
// tests/commands/init.test.ts
import { describe, it, expect, beforeEach } from 'vitest'
import { MockAdapter } from '../src/adapters/mock'

describe('orch init', () => {
  it('creates .orchestra/ directory', async () => {
    // Arrange
    const adapter = new MockAdapter()
    // Act
    await runInit({ adapter, cwd: tmpDir })
    // Assert
    expect(fs.existsSync(`${tmpDir}/.orchestra`)).toBe(true)
  })

  it('generates PRD.md with objective from interrogation', async () => {
    // ...
  })

  it('blocks orch run if PRD.md is missing', async () => {
    // ...
  })
})
```

Run to confirm tests FAIL:
```bash
pnpm vitest run tests/<feature>.test.ts
```
Expected: ❌ all tests fail (implementation doesn't exist yet)

### 📬 Hand off to CLI Agent
```markdown
### From: Test Agent → CLI Agent
**Task:** Implement `orch init` to make these tests pass
**Test file:** tests/commands/init.test.ts
**Failing tests:** 3
**Interface contract:** RunInit function must accept { adapter, cwd }
**Blockers:** None
```

### 🟢 Phase 2: GREEN — CLI Agent makes tests pass
CLI Agent implements the minimum code required to make the tests green. No extra scope.

### 🔵 Phase 3: REFACTOR — Test Agent verifies + reviews
Test Agent runs the full suite:
```bash
pnpm vitest run
pnpm biome check src/
```

- All tests green? → mark ✅ Validated in `sync/validation.md`
- Any failure? → post a block back to CLI Agent with exact error

## Rules
- Tests must be written **before** implementation — no exceptions
- Use `MockAdapter` (src/adapters/mock.ts) — never call real LLM APIs in tests
- Prefer **integration tests** for CLI commands (full command flow, not unit mocks)
- Test **happy paths AND error cases** — both are required
- Never mark a feature ✅ Validated without running the full suite
- Test files live in `tests/` mirroring `src/` structure
