import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TFIDFIndex, buildIndexFromFile, searchFile } from '../../src/memory/rag.js';

describe('TFIDFIndex', () => {
  describe('buildIndex and search', () => {
    it('should build index from documents', () => {
      const index = new TFIDFIndex();
      const documents = [
        { id: 'doc1', text: 'The quick brown fox jumps over the lazy dog' },
        { id: 'doc2', text: 'A quick brown dog runs in the park' },
        { id: 'doc3', text: 'The lazy cat sleeps all day' },
      ];

      index.buildIndex(documents);

      const results = index.search('quick brown', 2);

      expect(results.length).toBe(2);
      expect(results[0].document.id).toMatch(/doc[12]/);
      expect(results[0].score).toBeGreaterThan(0);
    });

    it('should return empty array for empty index', () => {
      const index = new TFIDFIndex();
      const results = index.search('test query', 3);
      expect(results.length).toBe(0);
    });

    it('should handle single document', () => {
      const index = new TFIDFIndex();
      const documents = [{ id: 'doc1', text: 'single document test' }];

      index.buildIndex(documents);

      const results = index.search('document test', 1);
      expect(results.length).toBe(1);
      expect(results[0].document.text).toBe('single document test');
    });

    it('should rank documents by relevance', () => {
      const index = new TFIDFIndex();
      const documents = [
        { id: 'doc1', text: 'machine learning algorithms' },
        { id: 'doc2', text: 'deep learning neural networks machine learning' },
        { id: 'doc3', text: 'classical algorithms and data structures' },
      ];

      index.buildIndex(documents);

      const results = index.search('machine learning', 3);

      expect(results.length).toBeGreaterThan(0);
      expect(results.some((r) => r.document.text.includes('machine learning'))).toBe(true);
    });

    it('should handle no matching documents', () => {
      const index = new TFIDFIndex();
      const documents = [
        { id: 'doc1', text: 'apple orange banana' },
        { id: 'doc2', text: 'grape melon watermelon' },
      ];

      index.buildIndex(documents);

      const results = index.search('computer science', 3);
      expect(results.length).toBe(0);
    });

    it('should respect topK parameter', () => {
      const index = new TFIDFIndex();
      const documents = [
        { id: 'doc1', text: 'test one apple' },
        { id: 'doc2', text: 'test two banana' },
        { id: 'doc3', text: 'test three cherry' },
        { id: 'doc4', text: 'different four orange' },
      ];

      index.buildIndex(documents);

      const results = index.search('test', 2);
      expect(results.length).toBe(2);
    });

    it('should handle case-insensitive search', () => {
      const index = new TFIDFIndex();
      const documents = [
        { id: 'doc1', text: 'TypeScript is awesome' },
        { id: 'doc2', text: 'JavaScript is flexible' },
      ];

      index.buildIndex(documents);

      const results = index.search('TYPESCRIPT', 1);
      expect(results.length).toBe(1);
      expect(results[0].document.id).toBe('doc1');
    });
  });
});

describe('buildIndexFromFile', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rag-test-'));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('should build index from blackboard-style file', async () => {
    const filePath = path.join(tmpDir, 'test.md');
    const content = `# Blackboard

## Facts

- [Agent A] [2026-02-22T10:00:00Z] [declarative] Implemented authentication system
- [Agent B] [2026-02-22T11:00:00Z] [episodic] Fixed bug in login flow
- [Agent C] [2026-02-22T12:00:00Z] [declarative] Added database migration
`;

    await fs.writeFile(filePath, content, 'utf-8');

    const index = await buildIndexFromFile(filePath);
    const results = index.search('authentication', 1);

    expect(results.length).toBe(1);
    expect(results[0].document.text).toContain('authentication');
  });

  it('should ignore non-fact lines', async () => {
    const filePath = path.join(tmpDir, 'test.md');
    const content = `# Blackboard

This is a header line.

Another non-fact line.

- [Agent A] [2026-02-22T10:00:00Z] [declarative] This is a fact line

Random text without bullet.
`;

    await fs.writeFile(filePath, content, 'utf-8');

    const index = await buildIndexFromFile(filePath);
    const results = index.search('fact line', 5);

    expect(results.length).toBe(1);
  });

  it('should handle empty file', async () => {
    const filePath = path.join(tmpDir, 'empty.md');
    await fs.writeFile(filePath, '', 'utf-8');

    const index = await buildIndexFromFile(filePath);
    const results = index.search('test', 3);

    expect(results.length).toBe(0);
  });
});

describe('searchFile', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rag-test-'));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('should search file and return matching lines', async () => {
    const filePath = path.join(tmpDir, 'test.md');
    const content = `# Test

- [Agent A] [2026-02-22T10:00:00Z] [declarative] Implemented feature X
- [Agent B] [2026-02-22T11:00:00Z] [declarative] Fixed bug in feature Y
- [Agent C] [2026-02-22T12:00:00Z] [declarative] Added tests for feature X
`;

    await fs.writeFile(filePath, content, 'utf-8');

    const results = await searchFile(filePath, 'feature X', 2);

    expect(results.length).toBe(2);
    expect(results.some((r) => r.includes('Implemented feature X'))).toBe(true);
    expect(results.some((r) => r.includes('Added tests for feature X'))).toBe(true);
  });

  it('should respect topK parameter', async () => {
    const filePath = path.join(tmpDir, 'test.md');
    const content = `# Test

- [Agent A] [2026-02-22T10:00:00Z] [declarative] Test line 1
- [Agent B] [2026-02-22T11:00:00Z] [declarative] Test line 2
- [Agent C] [2026-02-22T12:00:00Z] [declarative] Test line 3
`;

    await fs.writeFile(filePath, content, 'utf-8');

    const results = await searchFile(filePath, 'Test', 2);
    expect(results.length).toBeLessThanOrEqual(2);
  });
});
