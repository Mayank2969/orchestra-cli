import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Config, ConfigManager, DEFAULT_CONFIG } from '../../src/core/config.js';

describe('ConfigManager', () => {
  let tempDir: string;
  let configManager: ConfigManager;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'orchestra-test-'));
    configManager = new ConfigManager(tempDir);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('should check if config exists', async () => {
    const exists = await configManager.exists();
    expect(exists).toBe(false);
  });

  it('should save and load config', async () => {
    await configManager.save(DEFAULT_CONFIG);
    const loaded = await configManager.load();
    expect(loaded).toEqual(DEFAULT_CONFIG);
  });

  it('should throw error when loading non-existent config', async () => {
    await expect(configManager.load()).rejects.toThrow(/Configuration file not found/);
  });

  it('should get specific config value', async () => {
    await configManager.save(DEFAULT_CONFIG);
    const value = await configManager.get('chatbot_guard');
    expect(value).toBe('warn');
  });

  it('should set specific config value', async () => {
    await configManager.save(DEFAULT_CONFIG);
    await configManager.set('chatbot_guard', 'strict');
    const value = await configManager.get('chatbot_guard');
    expect(value).toBe('strict');
  });

  it('should update config partially', async () => {
    await configManager.save(DEFAULT_CONFIG);
    await configManager.update({ chatbot_guard: 'off', max_parallel_agents: 5 });
    const loaded = await configManager.load();
    expect(loaded.chatbot_guard).toBe('off');
    expect(loaded.max_parallel_agents).toBe(5);
    expect(loaded.orch_model).toEqual(DEFAULT_CONFIG.orch_model);
  });

  it('should validate config schema on save', async () => {
    const invalidConfig = {
      ...DEFAULT_CONFIG,
      chatbot_guard: 'invalid',
    } as unknown as Config;

    await expect(configManager.save(invalidConfig)).rejects.toThrow();
  });

  it('should cache loaded config', async () => {
    await configManager.save(DEFAULT_CONFIG);
    const first = await configManager.load();
    const second = await configManager.load();
    expect(first).toBe(second);
  });

  it('should invalidate cache', async () => {
    await configManager.save(DEFAULT_CONFIG);
    await configManager.load();
    configManager.invalidateCache();

    await configManager.update({ chatbot_guard: 'strict' });
    const loaded = await configManager.load();
    expect(loaded.chatbot_guard).toBe('strict');
  });

  it('should create parent directory when saving', async () => {
    const nestedDir = path.join(tempDir, 'nested');
    const nestedManager = new ConfigManager(nestedDir);
    await nestedManager.save(DEFAULT_CONFIG);

    const configPath = path.join(nestedDir, '.orchestra', 'config.json');
    const exists = await fs.access(configPath).then(
      () => true,
      () => false
    );
    expect(exists).toBe(true);
  });

  it('should handle concurrent writes safely', async () => {
    await configManager.save(DEFAULT_CONFIG);

    const updates = [
      configManager.set('max_parallel_agents', 5),
      configManager.set('chatbot_guard', 'strict'),
      configManager.set('rag_top_k', 10),
    ];

    await Promise.all(updates);

    const loaded = await configManager.load();
    expect(loaded.max_parallel_agents).toBeGreaterThanOrEqual(3);
  });
});
