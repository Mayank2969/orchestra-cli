import { describe, expect, it } from 'vitest';
import { ChatbotGuard } from '../../src/core/chatbot-guard.js';

describe('ChatbotGuard', () => {
  describe('detect', () => {
    it('should detect conversational questions as chatbot input', () => {
      const guard = new ChatbotGuard('warn');
      const result = guard.detect('How do I create a new feature?');

      expect(result.isChatbot).toBe(true);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.reasons.length).toBeGreaterThan(0);
    });

    it('should not flag structured task descriptions', () => {
      const guard = new ChatbotGuard('warn');
      const result = guard.detect(
        'Implement a new API endpoint for user authentication using JWT tokens. The endpoint should accept email and password, validate credentials against the database, and return a signed token. Acceptance criteria: all tests pass, endpoint is documented in OpenAPI spec.'
      );

      expect(result.isChatbot).toBe(false);
    });

    it('should detect vague short inputs', () => {
      const guard = new ChatbotGuard('warn');
      const result = guard.detect('Do something please');

      expect(result.isChatbot).toBe(true);
      expect(result.reasons.some((r) => r.includes('vague language'))).toBe(true);
    });

    it('should not flag inputs with action verbs and tech terms', () => {
      const guard = new ChatbotGuard('warn');
      const result = guard.detect('Refactor the authentication service');

      expect(result.isChatbot).toBe(false);
    });

    it('should detect lack of recent agent activity', () => {
      const guard = new ChatbotGuard('warn');
      const history = ['USER_INPUT: hello', 'USER_INPUT: world'];
      const result = guard.detect('What should I do?', history);

      expect(result.isChatbot).toBe(true);
      expect(result.reasons).toContain('No recent agent activity detected');
    });

    it('should not flag when recent agent activity exists', () => {
      const guard = new ChatbotGuard('warn');
      const history = ['AGENT_SPAWNED: cli-agent', 'TASK_CREATED: implement-feature'];
      const result = guard.detect(
        'Implement authentication using the existing user database',
        history
      );

      expect(result.isChatbot).toBe(false);
    });

    it('should always return false when mode is off', () => {
      const guard = new ChatbotGuard('off');
      const result = guard.detect('What is this?');

      expect(result.isChatbot).toBe(false);
      expect(result.confidence).toBe(0);
    });

    it('should detect vague language', () => {
      const guard = new ChatbotGuard('warn');
      const result = guard.detect('Maybe do something with the stuff');

      expect(result.isChatbot).toBe(true);
      expect(result.reasons.some((r) => r.includes('vague language'))).toBe(true);
    });
  });

  describe('shouldBlock', () => {
    it('should block in strict mode when chatbot detected', () => {
      const guard = new ChatbotGuard('strict');
      const result = guard.detect('What is this?');

      expect(guard.shouldBlock(result)).toBe(true);
    });

    it('should not block in warn mode', () => {
      const guard = new ChatbotGuard('warn');
      const result = guard.detect('What is this?');

      expect(guard.shouldBlock(result)).toBe(false);
    });

    it('should not block when chatbot not detected', () => {
      const guard = new ChatbotGuard('strict');
      const result = guard.detect(
        'Implement user authentication API with JWT tokens and database validation'
      );

      expect(guard.shouldBlock(result)).toBe(false);
    });
  });

  describe('shouldWarn', () => {
    it('should warn in warn mode when chatbot detected', () => {
      const guard = new ChatbotGuard('warn');
      const result = guard.detect('What is this?');

      expect(guard.shouldWarn(result)).toBe(true);
    });

    it('should not warn in strict mode', () => {
      const guard = new ChatbotGuard('strict');
      const result = guard.detect('What is this?');

      expect(guard.shouldWarn(result)).toBe(false);
    });

    it('should not warn when chatbot not detected', () => {
      const guard = new ChatbotGuard('warn');
      const result = guard.detect(
        'Implement user authentication API with JWT tokens and database validation'
      );

      expect(guard.shouldWarn(result)).toBe(false);
    });
  });

  describe('messages', () => {
    it('should provide warning message', () => {
      const guard = new ChatbotGuard('warn');
      const message = guard.getWarningMessage();

      expect(message).toContain('Orchestra-CLI is an agentic task orchestrator');
      expect(message).toContain('Objective');
      expect(message).toContain('Constraints');
      expect(message).toContain('Acceptance');
    });

    it('should provide block message', () => {
      const guard = new ChatbotGuard('strict');
      const message = guard.getBlockMessage();

      expect(message).toContain('Orchestra-CLI is an agentic task orchestrator');
      expect(message).toContain('orch init');
    });
  });
});
