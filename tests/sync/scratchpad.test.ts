import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHandoff } from '../../src/sync/handoff.js';
import { Scratchpad } from '../../src/sync/scratchpad.js';

describe('Scratchpad', () => {
  let tmpDir: string;
  let scratchpad: Scratchpad;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'scratchpad-test-'));
    scratchpad = new Scratchpad(tmpDir);
    await scratchpad.initialize();
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe('initialize', () => {
    it('should create sync directory', async () => {
      const syncDir = path.join(tmpDir, '.orchestra', 'sync');
      const exists = await fs.access(syncDir).then(
        () => true,
        () => false
      );
      expect(exists).toBe(true);
    });

    it('should create all scratchpad files', async () => {
      const syncDir = path.join(tmpDir, '.orchestra', 'sync');
      const files = ['status.md', 'validation.md', 'handoffs.md', 'progress.md'];

      for (const file of files) {
        const filePath = path.join(syncDir, file);
        const exists = await fs.access(filePath).then(
          () => true,
          () => false
        );
        expect(exists).toBe(true);
      }
    });

    it('should not overwrite existing files', async () => {
      const statusPath = path.join(tmpDir, '.orchestra', 'sync', 'status.md');
      await fs.writeFile(statusPath, 'existing content', 'utf-8');

      const sp = new Scratchpad(tmpDir);
      await sp.initialize();

      const content = await fs.readFile(statusPath, 'utf-8');
      expect(content).toBe('existing content');
    });
  });

  describe('read and write', () => {
    it('should read status file', async () => {
      const content = await scratchpad.readStatus();
      expect(content).toContain('status.md');
      expect(content).toContain('Agent Status');
    });

    it('should write status file', async () => {
      const newContent = '# New Status\n\nTest content';
      await scratchpad.writeStatus(newContent);

      const content = await scratchpad.readStatus();
      expect(content).toBe(newContent);
    });

    it('should read validation file', async () => {
      const content = await scratchpad.readValidation();
      expect(content).toContain('validation.md');
      expect(content).toContain('Validated');
    });

    it('should write validation file', async () => {
      const newContent = '# New Validation\n\nTest content';
      await scratchpad.writeValidation(newContent);

      const content = await scratchpad.readValidation();
      expect(content).toBe(newContent);
    });

    it('should read handoffs file', async () => {
      const content = await scratchpad.readHandoffs();
      expect(content).toContain('handoffs.md');
      expect(content).toContain('Handoff Queue');
    });

    it('should write handoffs file', async () => {
      const newContent = '# New Handoffs\n\nTest content';
      await scratchpad.writeHandoffs(newContent);

      const content = await scratchpad.readHandoffs();
      expect(content).toBe(newContent);
    });

    it('should read progress file', async () => {
      const content = await scratchpad.readProgress();
      expect(content).toContain('progress.md');
      expect(content).toContain('Implementation Progress');
    });

    it('should write progress file', async () => {
      const newContent = '# New Progress\n\nTest content';
      await scratchpad.writeProgress(newContent);

      const content = await scratchpad.readProgress();
      expect(content).toBe(newContent);
    });
  });

  describe('append', () => {
    it('should append content to file', async () => {
      await scratchpad.writeStatus('Initial content\n');
      await scratchpad.append('status', 'Appended content\n');

      const content = await scratchpad.readStatus();
      expect(content).toContain('Initial content');
      expect(content).toContain('Appended content');
    });

    it('should append to empty file', async () => {
      await scratchpad.write('status', '');
      await scratchpad.append('status', 'First line\n');

      const content = await scratchpad.readStatus();
      expect(content).toBe('First line\n');
    });
  });

  describe('appendHandoff', () => {
    it('should append formatted handoff', async () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
      });

      await scratchpad.appendHandoff(handoff);

      const content = await scratchpad.readHandoffs();
      expect(content).toContain('Agent A');
      expect(content).toContain('Agent B');
      expect(content).toContain('Test task');
      expect(content).toContain('Test briefing');
    });

    it('should include [RAW] prefix', async () => {
      const handoff = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Test task',
        briefing: 'Test briefing',
      });

      await scratchpad.appendHandoff(handoff);

      const content = await scratchpad.readHandoffs();
      expect(content).toContain('[RAW]');
    });
  });

  describe('parseHandoffs', () => {
    it('should parse handoffs from markdown', async () => {
      const handoff1 = createHandoff({
        from: 'Agent A',
        to: 'Agent B',
        task: 'Task 1',
        briefing: 'Briefing 1',
      });

      const handoff2 = createHandoff({
        from: 'Agent B',
        to: 'Agent C',
        task: 'Task 2',
        briefing: 'Briefing 2',
      });

      await scratchpad.appendHandoff(handoff1);
      await scratchpad.appendHandoff(handoff2);

      const handoffs = await scratchpad.parseHandoffs();

      expect(handoffs.length).toBe(2);
      expect(handoffs[0].from).toBe('Agent A');
      expect(handoffs[0].to).toBe('Agent B');
      expect(handoffs[1].from).toBe('Agent B');
      expect(handoffs[1].to).toBe('Agent C');
    });

    it('should handle empty handoffs file', async () => {
      const handoffs = await scratchpad.parseHandoffs();
      expect(handoffs.length).toBe(0);
    });
  });

  describe('updateLastModified', () => {
    it('should update Last Updated timestamp', async () => {
      const before = await scratchpad.readStatus();
      const beforeMatch = before.match(/\*\*Last Updated:\*\* (.+)/);
      expect(beforeMatch).toBeTruthy();

      await new Promise((resolve) => setTimeout(resolve, 100));

      await scratchpad.updateLastModified('status');

      const after = await scratchpad.readStatus();
      const afterMatch = after.match(/\*\*Last Updated:\*\* (.+)/);
      expect(afterMatch).toBeTruthy();

      expect(afterMatch?.[1]).not.toBe(beforeMatch?.[1]);
    });

    it('should preserve file content except timestamp', async () => {
      const original = await scratchpad.readStatus();
      const contentWithoutTimestamp = original.replace(/\*\*Last Updated:\*\* .+/, '');

      await scratchpad.updateLastModified('status');

      const updated = await scratchpad.readStatus();
      const updatedWithoutTimestamp = updated.replace(/\*\*Last Updated:\*\* .+/, '');

      expect(updatedWithoutTimestamp).toBe(contentWithoutTimestamp);
    });
  });

  describe('concurrent writes', () => {
    it('should handle concurrent writes with file lock', async () => {
      const writes = Array.from({ length: 3 }, (_, i) =>
        scratchpad.append('status', `Line ${i}\n`)
      );

      await Promise.all(writes);

      const content = await scratchpad.readStatus();
      expect(content).toContain('Line 0');
      expect(content).toContain('Line 1');
      expect(content).toContain('Line 2');
    });
  });
});
