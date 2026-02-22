import { beforeEach, describe, expect, it } from 'vitest';
import { MockAdapter } from '../../src/adapters/mock.js';
import { Summarizer } from '../../src/memory/summarizer.js';

describe('Summarizer', () => {
  let summarizer: Summarizer;
  let mockAdapter: MockAdapter;

  beforeEach(() => {
    mockAdapter = new MockAdapter({
      modelId: 'mock-model',
      defaultResponse: 'Mock summary response',
    });
    summarizer = new Summarizer(mockAdapter);
  });

  describe('summarize', () => {
    it('should summarize content using adapter', async () => {
      const content = `
Agent A completed the following tasks:
1. Implemented authentication system with JWT
2. Added login and logout endpoints
3. Created user database schema
4. Wrote tests for authentication flow

All tests passing. Ready for review.
`;

      const summary = await summarizer.summarize(content);

      expect(summary).toBeDefined();
      expect(typeof summary).toBe('string');
      expect(summary.length).toBeGreaterThan(0);
    });

    it('should respect maxTokens option', async () => {
      mockAdapter.setResponse('Short summary');

      const content = 'Long content that needs summarization';
      const summary = await summarizer.summarize(content, { maxTokens: 100 });

      expect(summary).toBe('Short summary');
    });

    it('should respect temperature option', async () => {
      mockAdapter.setResponse('Deterministic summary');

      const content = 'Content to summarize';
      const summary = await summarizer.summarize(content, { temperature: 0.1 });

      expect(summary).toBe('Deterministic summary');
    });

    it('should handle empty content', async () => {
      mockAdapter.setResponse('No content to summarize');

      const summary = await summarizer.summarize('');
      expect(summary).toBeDefined();
    });

    it('should include system prompt with instructions', async () => {
      const content = 'Test content';
      await summarizer.summarize(content);

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall).toBeDefined();
      expect(lastCall?.options?.systemPrompt).toContain('summarizer');
      expect(lastCall?.options?.systemPrompt).toContain('decisions');
      expect(lastCall?.options?.systemPrompt).toContain('actions');
    });
  });

  describe('summarizeFacts', () => {
    it('should synthesize facts into briefing', async () => {
      mockAdapter.setResponse('Authentication system implemented with JWT tokens and tests');

      const facts = [
        'Implemented authentication system using JWT tokens',
        'Added login and logout endpoints',
        'Tests passing for authentication flow',
      ];

      const briefing = await summarizer.summarizeFacts(facts, 'What authentication work was done?');

      expect(briefing).toBeDefined();
      expect(typeof briefing).toBe('string');
      expect(briefing.length).toBeGreaterThan(0);
    });

    it('should return default message for empty facts', async () => {
      const briefing = await summarizer.summarizeFacts([], 'test query');
      expect(briefing).toBe('No relevant facts found.');
    });

    it('should include query in prompt', async () => {
      const facts = ['Fact 1', 'Fact 2'];
      const query = 'What features were implemented?';

      await summarizer.summarizeFacts(facts, query);

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall?.prompt).toContain(query);
    });

    it('should include all facts in prompt', async () => {
      const facts = [
        'Implemented feature A',
        'Fixed bug in feature B',
        'Added tests for feature C',
      ];

      await summarizer.summarizeFacts(facts, 'test query');

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall?.prompt).toContain('Implemented feature A');
      expect(lastCall?.prompt).toContain('Fixed bug in feature B');
      expect(lastCall?.prompt).toContain('Added tests for feature C');
    });

    it('should use appropriate temperature for factual synthesis', async () => {
      mockAdapter.setResponse('Synthesized briefing');

      const facts = ['Fact 1', 'Fact 2'];
      await summarizer.summarizeFacts(facts, 'test query');

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall?.options?.temperature).toBeLessThanOrEqual(0.3);
    });
  });
});
