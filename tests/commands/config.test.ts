import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConfigManager, DEFAULT_CONFIG } from '../../src/core/config.js';

describe('Config Command', () => {
  let tempDir: string;
  let configManager: ConfigManager;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'orchestra-test-'));
    configManager = new ConfigManager(tempDir);
    await configManager.save(DEFAULT_CONFIG);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('should set and get config values', async () => {
    await configManager.set('chatbot_guard', 'strict');
    const value = await configManager.get('chatbot_guard');
    expect(value).toBe('strict');
  });

  it('should list all config values', async () => {
    const config = await configManager.load();
    expect(config).toEqual(DEFAULT_CONFIG);
  });

  it('should update nested config values', async () => {
    const updatedConfig = {
      ...DEFAULT_CONFIG,
      orch_model: {
        ...DEFAULT_CONFIG.orch_model,
        provider: 'openai' as const,
      },
    };
    await configManager.update(updatedConfig);

    const loaded = await configManager.load();
    expect(loaded.orch_model.provider).toBe('openai');
  });
});
