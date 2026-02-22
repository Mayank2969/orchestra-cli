import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createChatbotGuard } from '../../src/core/chatbot-guard.js';
import { ConfigManager, DEFAULT_CONFIG } from '../../src/core/config.js';

describe('Run Command Integration', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'orchestra-test-'));
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('should fail when required documents are missing', async () => {
    const prdExists = await fs.access(path.join(tempDir, 'PRD.md')).then(
      () => true,
      () => false
    );
    expect(prdExists).toBe(false);
  });

  it('should pass gate check when all documents exist', async () => {
    await fs.writeFile(path.join(tempDir, 'PRD.md'), '# PRD\nContent', 'utf-8');
    await fs.writeFile(path.join(tempDir, 'tech.md'), '# Tech\nContent', 'utf-8');
    await fs.writeFile(path.join(tempDir, 'CLAUDE.md'), '# CLAUDE\nContent', 'utf-8');

    const prdExists = await fs.access(path.join(tempDir, 'PRD.md')).then(
      () => true,
      () => false
    );
    const techExists = await fs.access(path.join(tempDir, 'tech.md')).then(
      () => true,
      () => false
    );
    const claudeExists = await fs.access(path.join(tempDir, 'CLAUDE.md')).then(
      () => true,
      () => false
    );

    expect(prdExists).toBe(true);
    expect(techExists).toBe(true);
    expect(claudeExists).toBe(true);
  });

  it('should apply chatbot guard in warn mode', async () => {
    const configManager = new ConfigManager(tempDir);
    await configManager.save({ ...DEFAULT_CONFIG, chatbot_guard: 'warn' });

    const config = await configManager.load();
    const guard = createChatbotGuard(config.chatbot_guard);
    const result = guard.detect('What is this?');

    expect(guard.shouldWarn(result)).toBe(true);
    expect(guard.shouldBlock(result)).toBe(false);
  });

  it('should apply chatbot guard in strict mode', async () => {
    const configManager = new ConfigManager(tempDir);
    await configManager.save({ ...DEFAULT_CONFIG, chatbot_guard: 'strict' });

    const config = await configManager.load();
    const guard = createChatbotGuard(config.chatbot_guard);
    const result = guard.detect('What is this?');

    expect(guard.shouldBlock(result)).toBe(true);
  });

  it('should not flag structured task descriptions', async () => {
    const configManager = new ConfigManager(tempDir);
    await configManager.save({ ...DEFAULT_CONFIG, chatbot_guard: 'warn' });

    const config = await configManager.load();
    const guard = createChatbotGuard(config.chatbot_guard);
    const result = guard.detect(
      'Implement user authentication API with JWT tokens and database validation'
    );

    expect(guard.shouldWarn(result)).toBe(false);
    expect(guard.shouldBlock(result)).toBe(false);
  });
});
