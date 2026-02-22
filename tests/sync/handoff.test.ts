import { describe, expect, it } from 'vitest';
import {
  HandoffSchema,
  createHandoff,
  formatHandoff,
  parseHandoffFromMarkdown,
} from '../../src/sync/handoff.js';

describe('Handoff', () => {
  describe('createHandoff', () => {
    it('should create a handoff with required fields', () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
      });

      expect(handoff.from).toBe('Agent A');
      expect(handoff.to).toBe('Agent B');
      expect(handoff.task).toBe('Test task');
      expect(handoff.briefing).toBe('Test briefing');
      expect(handoff.status).toBe('pending');
      expect(handoff.id).toMatch(/^handoff-/);
      expect(handoff.createdAt).toBeDefined();
    });

    it('should create a handoff with optional fields', () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
        filesChanged: ['file1.ts', 'file2.ts'],
        blockers: 'Waiting for PR review',
      });

      expect(handoff.filesChanged).toEqual(['file1.ts', 'file2.ts']);
      expect(handoff.blockers).toBe('Waiting for PR review');
    });

    it('should generate unique IDs', () => {
      const handoff1 = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Task 1',
        briefing: 'Briefing 1',
      });

      const handoff2 = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Task 1',
        briefing: 'Briefing 1',
      });

      expect(handoff1.id).not.toBe(handoff2.id);
    });

    it('should set createdAt as ISO timestamp', () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
      });

      expect(new Date(handoff.createdAt).toISOString()).toBe(handoff.createdAt);
    });
  });

  describe('formatHandoff', () => {
    it('should format handoff as markdown', () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
      });

      const formatted = formatHandoff(handoff);

      expect(formatted).toContain('### From: Agent A → Agent B');
      expect(formatted).toContain('**Task:** Test task');
      expect(formatted).toContain('**Briefing:** Test briefing');
      expect(formatted).toContain('**Created:**');
    });

    it('should include [RAW] prefix when requested', () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
      });

      const formatted = formatHandoff(handoff, true);

      expect(formatted).toContain('[RAW] ### From: Agent A → Agent B');
    });

    it('should include status in header if not pending', () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
      });
      handoff.status = 'completed';

      const formatted = formatHandoff(handoff);

      expect(formatted).toContain('[COMPLETED]');
    });

    it('should include optional fields when present', () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
        filesChanged: ['file1.ts', 'file2.ts'],
        blockers: 'Waiting for review',
      });

      const formatted = formatHandoff(handoff);

      expect(formatted).toContain('**Files changed:** file1.ts, file2.ts');
      expect(formatted).toContain('**Blockers:** Waiting for review');
    });

    it('should include completedAt if present', () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
      });
      handoff.completedAt = new Date().toISOString();

      const formatted = formatHandoff(handoff);

      expect(formatted).toContain('**Completed:**');
    });
  });

  describe('parseHandoffFromMarkdown', () => {
    it('should parse basic handoff', () => {
      const markdown = `### From: Agent A → Agent B
**Task:** Test task
**Briefing:** Test briefing
**Created:** 2026-02-22T10:00:00Z
`;

      const handoff = parseHandoffFromMarkdown(markdown);

      expect(handoff).not.toBeNull();
      expect(handoff?.from).toBe('Agent A');
      expect(handoff?.to).toBe('Agent B');
      expect(handoff?.task).toBe('Test task');
      expect(handoff?.briefing).toBe('Test briefing');
      expect(handoff?.status).toBe('pending');
    });

    it('should parse handoff with [RAW] prefix', () => {
      const markdown = `[RAW] ### From: Agent A → Agent B
**Task:** Test task
**Briefing:** Test briefing
**Created:** 2026-02-22T10:00:00Z
`;

      const handoff = parseHandoffFromMarkdown(markdown);

      expect(handoff).not.toBeNull();
      expect(handoff?.from).toBe('Agent A');
      expect(handoff?.to).toBe('Agent B');
    });

    it('should parse handoff with status', () => {
      const markdown = `### From: Agent A → Agent B [COMPLETED]
**Task:** Test task
**Briefing:** Test briefing
**Created:** 2026-02-22T10:00:00Z
`;

      const handoff = parseHandoffFromMarkdown(markdown);

      expect(handoff).not.toBeNull();
      expect(handoff?.status).toBe('completed');
    });

    it('should parse handoff with optional fields', () => {
      const markdown = `### From: Agent A → Agent B
**Task:** Test task
**Briefing:** Test briefing
**Files changed:** file1.ts, file2.ts
**Blockers:** Waiting for review
**Created:** 2026-02-22T10:00:00Z
**Completed:** 2026-02-22T11:00:00Z
`;

      const handoff = parseHandoffFromMarkdown(markdown);

      expect(handoff).not.toBeNull();
      expect(handoff?.filesChanged).toEqual(['file1.ts', 'file2.ts']);
      expect(handoff?.blockers).toBe('Waiting for review');
      expect(handoff?.completedAt).toBe('2026-02-22T11:00:00Z');
    });

    it('should return null for invalid markdown', () => {
      const markdown = 'Invalid markdown content';
      const handoff = parseHandoffFromMarkdown(markdown);
      expect(handoff).toBeNull();
    });

    it('should return null if missing required fields', () => {
      const markdown = `### From: Agent A → Agent B
**Briefing:** Test briefing
`;
      const handoff = parseHandoffFromMarkdown(markdown);
      expect(handoff).toBeNull();
    });
  });

  describe('HandoffSchema', () => {
    it('should validate valid handoff', () => {
      const handoff = {
        id: 'handoff-123',
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      const result = HandoffSchema.safeParse(handoff);
      expect(result.success).toBe(true);
    });

    it('should reject invalid status', () => {
      const handoff = {
        id: 'handoff-123',
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
        status: 'invalid-status',
        createdAt: new Date().toISOString(),
      };

      const result = HandoffSchema.safeParse(handoff);
      expect(result.success).toBe(false);
    });

    it('should default status to pending', () => {
      const handoff = {
        id: 'handoff-123',
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
        createdAt: new Date().toISOString(),
      };

      const result = HandoffSchema.safeParse(handoff);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe('pending');
      }
    });

    it('should allow optional fields to be undefined', () => {
      const handoff = {
        id: 'handoff-123',
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      const result = HandoffSchema.safeParse(handoff);
      expect(result.success).toBe(true);
    });
  });
});
