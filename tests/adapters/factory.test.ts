import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAdapter, resetAdapter } from '../../src/adapters/factory.js';
import type { OrchestratorModelConfig } from '../../src/core/config.js';

describe('Adapter Factory', () => {
  beforeEach(() => {
    resetAdapter();
  });

  afterEach(() => {
    resetAdapter();
    vi.unstubAllEnvs();
  });

  it('should create anthropic adapter', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');

    const config: OrchestratorModelConfig = {
      provider: 'anthropic',
      model: 'claude-3-5-haiku-20241022',
      api_key_env: 'ANTHROPIC_API_KEY',
    };

    const adapter = createAdapter(config);
    expect(adapter.provider).toBe('anthropic');
    expect(adapter.modelId).toBe('claude-3-5-haiku-20241022');
  });

  it('should create openai adapter', () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');

    const config: OrchestratorModelConfig = {
      provider: 'openai',
      model: 'gpt-4o-mini',
      api_key_env: 'OPENAI_API_KEY',
    };

    const adapter = createAdapter(config);
    expect(adapter.provider).toBe('openai');
    expect(adapter.modelId).toBe('gpt-4o-mini');
  });

  it('should create gemini adapter', () => {
    vi.stubEnv('GOOGLE_API_KEY', 'test-key');

    const config: OrchestratorModelConfig = {
      provider: 'gemini',
      model: 'gemini-2.0-flash-exp',
      api_key_env: 'GOOGLE_API_KEY',
    };

    const adapter = createAdapter(config);
    expect(adapter.provider).toBe('gemini');
    expect(adapter.modelId).toBe('gemini-2.0-flash-exp');
  });

  it('should create ollama adapter without api key', () => {
    const config: OrchestratorModelConfig = {
      provider: 'ollama',
      model: 'llama3.2',
      api_key_env: 'NOT_REQUIRED',
    };

    const adapter = createAdapter(config);
    expect(adapter.provider).toBe('ollama');
    expect(adapter.modelId).toBe('llama3.2');
  });

  it('should throw error for missing api key', () => {
    const config: OrchestratorModelConfig = {
      provider: 'anthropic',
      model: 'claude-3-5-haiku-20241022',
      api_key_env: 'MISSING_KEY',
    };

    expect(() => createAdapter(config)).toThrow(/Environment variable MISSING_KEY is not set/);
  });

  it('should enforce singleton pattern', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');

    const config: OrchestratorModelConfig = {
      provider: 'anthropic',
      model: 'claude-3-5-haiku-20241022',
      api_key_env: 'ANTHROPIC_API_KEY',
    };

    const adapter1 = createAdapter(config);
    const adapter2 = createAdapter(config);

    expect(adapter1).toBe(adapter2);
  });

  it('should reset singleton', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');

    const config: OrchestratorModelConfig = {
      provider: 'anthropic',
      model: 'claude-3-5-haiku-20241022',
      api_key_env: 'ANTHROPIC_API_KEY',
    };

    const adapter1 = createAdapter(config);
    resetAdapter();
    const adapter2 = createAdapter(config);

    expect(adapter1).not.toBe(adapter2);
  });

  it('should throw error for unsupported provider', () => {
    const config = {
      provider: 'unsupported',
      model: 'test',
      api_key_env: 'TEST_KEY',
    } as OrchestratorModelConfig;

    expect(() => createAdapter(config)).toThrow(/Unsupported provider/);
  });
});
