import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Blackboard } from '../../src/memory/blackboard.js';

describe('Blackboard', () => {
  let tmpDir: string;
  let blackboard: Blackboard;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'blackboard-test-'));
    blackboard = new Blackboard(tmpDir);
    await blackboard.initialize();
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe('initialize', () => {
    it('should create blackboard.md if it does not exist', async () => {
      const blackboardPath = path.join(tmpDir, '.orchestra', 'blackboard.md');
      const exists = await fs.access(blackboardPath).then(
        () => true,
        () => false
      );
      expect(exists).toBe(true);
    });

    it('should not overwrite existing blackboard.md', async () => {
      const blackboardPath = path.join(tmpDir, '.orchestra', 'blackboard.md');
      await fs.writeFile(blackboardPath, 'existing content', 'utf-8');

      const bb = new Blackboard(tmpDir);
      await bb.initialize();

      const content = await fs.readFile(blackboardPath, 'utf-8');
      expect(content).toBe('existing content');
    });
  });

  describe('postFact', () => {
    it('should append a fact to blackboard.md', async () => {
      await blackboard.postFact('Test Agent', 'This is a test fact', 'declarative');

      const blackboardPath = path.join(tmpDir, '.orchestra', 'blackboard.md');
      const content = await fs.readFile(blackboardPath, 'utf-8');

      expect(content).toContain('[Test Agent]');
      expect(content).toContain('[declarative]');
      expect(content).toContain('This is a test fact');
    });

    it('should append multiple facts', async () => {
      await blackboard.postFact('Agent A', 'Fact 1', 'episodic');
      await blackboard.postFact('Agent B', 'Fact 2', 'declarative');
      await blackboard.postFact('Agent A', 'Fact 3', 'episodic');

      const facts = await blackboard.readAllFacts();
      expect(facts.length).toBe(3);
      expect(facts[0].text).toBe('Fact 1');
      expect(facts[1].text).toBe('Fact 2');
      expect(facts[2].text).toBe('Fact 3');
    });

    it('should default to declarative category', async () => {
      await blackboard.postFact('Test Agent', 'Default category fact');

      const facts = await blackboard.readAllFacts();
      expect(facts[0].category).toBe('declarative');
    });
  });

  describe('readAllFacts', () => {
    it('should return empty array if no facts exist', async () => {
      const facts = await blackboard.readAllFacts();
      expect(facts.length).toBe(0);
    });

    it('should parse facts correctly', async () => {
      await blackboard.postFact('Agent A', 'Fact 1', 'episodic');
      await blackboard.postFact('Agent B', 'Fact 2', 'declarative');

      const facts = await blackboard.readAllFacts();

      expect(facts.length).toBe(2);
      expect(facts[0].agent).toBe('Agent A');
      expect(facts[0].text).toBe('Fact 1');
      expect(facts[0].category).toBe('episodic');
      expect(facts[1].agent).toBe('Agent B');
      expect(facts[1].text).toBe('Fact 2');
      expect(facts[1].category).toBe('declarative');
    });
  });

  describe('searchFacts', () => {
    beforeEach(async () => {
      await blackboard.postFact('Agent A', 'Implemented authentication system using JWT tokens');
      await blackboard.postFact('Agent B', 'Fixed bug in user login flow');
      await blackboard.postFact('Agent C', 'Added database migration for user table');
      await blackboard.postFact('Agent D', 'Implemented OAuth integration with Google');
      await blackboard.postFact('Agent E', 'Updated README documentation');
    });

    it('should return empty array if no facts match', async () => {
      const results = await blackboard.searchFacts('nonexistent query xyz', 3);
      expect(results.length).toBe(0);
    });

    it('should return relevant facts for authentication query', async () => {
      const results = await blackboard.searchFacts('authentication JWT', 2);

      expect(results.length).toBeGreaterThan(0);
      expect(results[0]).toContain('authentication');
    });

    it('should return relevant facts for user query', async () => {
      const results = await blackboard.searchFacts('user login', 3);

      expect(results.length).toBeGreaterThan(0);
      expect(results.some((r) => r.includes('user'))).toBe(true);
    });

    it('should respect topK parameter', async () => {
      const results = await blackboard.searchFacts('user', 2);
      expect(results.length).toBeLessThanOrEqual(2);
    });

    it('should handle case-insensitive search', async () => {
      const results = await blackboard.searchFacts('AUTHENTICATION', 1);
      expect(results.length).toBeGreaterThan(0);
    });

    it('should return empty array for empty blackboard', async () => {
      const emptyBlackboard = new Blackboard(tmpDir);
      await fs.writeFile(
        path.join(tmpDir, '.orchestra', 'blackboard.md'),
        '# Empty Blackboard\n\n## Facts\n\n',
        'utf-8'
      );

      const results = await emptyBlackboard.searchFacts('test', 3);
      expect(results.length).toBe(0);
    });
  });
});
