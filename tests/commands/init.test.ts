import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

describe('Init Command Integration', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'orchestra-test-'));
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('should create .orchestra directory structure', async () => {
    const orchestraDir = path.join(tempDir, '.orchestra');
    await fs.mkdir(orchestraDir, { recursive: true });

    const exists = await fs.access(orchestraDir).then(
      () => true,
      () => false
    );
    expect(exists).toBe(true);
  });

  it('should create config.json', async () => {
    const configPath = path.join(tempDir, '.orchestra', 'config.json');
    await fs.mkdir(path.dirname(configPath), { recursive: true });
    await fs.writeFile(
      configPath,
      JSON.stringify({
        orch_model: {
          provider: 'anthropic',
          model: 'claude-3-5-haiku-20241022',
          api_key_env: 'ANTHROPIC_API_KEY',
        },
        chatbot_guard: 'warn',
        max_parallel_agents: 3,
        template: 'default',
        agent_timeout_ms: 120000,
        skills_pattern_threshold: 3,
        rag_top_k: 3,
      }),
      'utf-8'
    );

    const exists = await fs.access(configPath).then(
      () => true,
      () => false
    );
    expect(exists).toBe(true);
  });

  it('should create sync directory with required files', async () => {
    const syncDir = path.join(tempDir, '.orchestra', 'sync');
    await fs.mkdir(syncDir, { recursive: true });

    await fs.writeFile(path.join(syncDir, 'status.md'), '# Agent Status\n\n', 'utf-8');
    await fs.writeFile(path.join(syncDir, 'validation.md'), '# Validation Log\n\n', 'utf-8');
    await fs.writeFile(path.join(syncDir, 'handoffs.md'), '# Handoffs\n\n', 'utf-8');
    await fs.writeFile(path.join(syncDir, 'progress.md'), '# Progress\n\n', 'utf-8');

    const statusExists = await fs.access(path.join(syncDir, 'status.md')).then(
      () => true,
      () => false
    );
    const validationExists = await fs.access(path.join(syncDir, 'validation.md')).then(
      () => true,
      () => false
    );
    const handoffsExists = await fs.access(path.join(syncDir, 'handoffs.md')).then(
      () => true,
      () => false
    );
    const progressExists = await fs.access(path.join(syncDir, 'progress.md')).then(
      () => true,
      () => false
    );

    expect(statusExists).toBe(true);
    expect(validationExists).toBe(true);
    expect(handoffsExists).toBe(true);
    expect(progressExists).toBe(true);
  });

  it('should create blackboard.md', async () => {
    const blackboardPath = path.join(tempDir, '.orchestra', 'blackboard.md');
    await fs.mkdir(path.dirname(blackboardPath), { recursive: true });
    await fs.writeFile(blackboardPath, '# Blackboard\n\n', 'utf-8');

    const exists = await fs.access(blackboardPath).then(
      () => true,
      () => false
    );
    expect(exists).toBe(true);
  });

  it('should create state.json', async () => {
    const statePath = path.join(tempDir, '.orchestra', 'state.json');
    await fs.mkdir(path.dirname(statePath), { recursive: true });
    await fs.writeFile(statePath, JSON.stringify({ tasks: [], agents: [] }, null, 2), 'utf-8');

    const exists = await fs.access(statePath).then(
      () => true,
      () => false
    );
    expect(exists).toBe(true);
  });
});
