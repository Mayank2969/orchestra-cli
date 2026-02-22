import { describe, expect, it } from 'vitest';
import { MockAdapter } from '../../src/adapters/mock.js';

describe('MockAdapter', () => {
  it('should return configured response', async () => {
    const adapter = new MockAdapter({ defaultResponse: 'Test response' });
    const result = await adapter.complete('test prompt');
    expect(result).toBe('Test response');
  });

  it('should return default response', async () => {
    const adapter = new MockAdapter();
    const result = await adapter.complete('test');
    expect(result).toBe('Mock response');
  });

  it('should stream response character by character', async () => {
    const adapter = new MockAdapter({ defaultResponse: 'Hello' });
    const chunks: string[] = [];

    for await (const chunk of adapter.stream('test')) {
      chunks.push(chunk);
    }

    expect(chunks.join('')).toBe('Hello');
    expect(chunks.length).toBe(5);
  });

  it('should reset adapter state', async () => {
    const adapter = new MockAdapter({ defaultResponse: 'Test' });
    adapter.setResponse('Changed');
    adapter.reset();

    const result = await adapter.complete('test');
    expect(result).toBe('Mock response');
  });

  it('should update response', async () => {
    const adapter = new MockAdapter();
    adapter.setResponse('New response');

    const result = await adapter.complete('test');
    expect(result).toBe('New response');
  });

  it('should have correct provider and modelId', () => {
    const adapter = new MockAdapter({ modelId: 'test-model' });
    expect(adapter.provider).toBe('mock');
    expect(adapter.modelId).toBe('test-model');
  });

  it('should track last call', async () => {
    const adapter = new MockAdapter();
    await adapter.complete('test prompt', { maxTokens: 100 });

    const lastCall = adapter.getLastCall();
    expect(lastCall).toBeDefined();
    expect(lastCall?.prompt).toBe('test prompt');
    expect(lastCall?.options?.maxTokens).toBe(100);
  });

  it('should support stream response chunks', async () => {
    const adapter = new MockAdapter();
    adapter.setStreamResponse(['chunk1', 'chunk2', 'chunk3']);

    const chunks: string[] = [];
    for await (const chunk of adapter.stream('test')) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual(['chunk1', 'chunk2', 'chunk3']);
  });
});
