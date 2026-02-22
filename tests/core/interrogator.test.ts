import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockAdapter } from '../../src/adapters/mock.js';
import { Interrogator, type Template } from '../../src/core/interrogator.js';

describe('Interrogator', () => {
  let tempDir: string;
  let interrogator: Interrogator;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'orchestra-test-'));
    interrogator = new Interrogator(tempDir);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  const createTestTemplate = async (name: string) => {
    const content = `---
name: Test Template
description: A test template
questions:
  - id: question1
    prompt: "Question 1?"
    required: true
  - id: question2
    prompt: "Question 2?"
    required: false
---

# Test Content`;

    await fs.writeFile(path.join(tempDir, `${name}.md`), content, 'utf-8');
  };

  it('should load template from file', async () => {
    await createTestTemplate('test');
    const template = await interrogator.loadTemplate('test');

    expect(template.name).toBe('Test Template');
    expect(template.description).toBe('A test template');
    expect(template.questions).toHaveLength(2);
    expect(template.content).toContain('# Test Content');
  });

  it('should throw error for missing template', async () => {
    await expect(interrogator.loadTemplate('missing')).rejects.toThrow(/not found/);
  });

  it('should list available templates', async () => {
    await createTestTemplate('template1');
    await createTestTemplate('template2');

    const templates = await interrogator.listTemplates();
    expect(templates).toContain('template1');
    expect(templates).toContain('template2');
  });

  it('should return empty array when templates directory does not exist', async () => {
    const emptyInterrogator = new Interrogator(path.join(tempDir, 'nonexistent'));
    const templates = await emptyInterrogator.listTemplates();
    expect(templates).toEqual([]);
  });

  it('should generate PRD document', async () => {
    const adapter = new MockAdapter({ defaultResponse: 'Mock response' });
    const responses = ['Generated PRD content', 'Generated Tech Doc', 'Generated CLAUDE.md'];
    let callIndex = 0;
    adapter.complete = async () => responses[callIndex++] ?? 'Mock response';

    const template: Template = {
      name: 'Test',
      description: 'Test template',
      questions: [],
      content: '',
    };
    const answers = {
      objective: 'Build a feature',
      constraints: 'Time limited',
    };

    const docs = await interrogator.generateDocuments(adapter, template, answers);
    expect(docs.prd).toBe('Generated PRD content');
  });

  it('should generate tech document', async () => {
    const adapter = new MockAdapter({ defaultResponse: 'Mock response' });
    const responses = ['Generated PRD', 'Generated Tech Doc', 'Generated CLAUDE.md'];
    let callIndex = 0;
    adapter.complete = async () => responses[callIndex++] ?? 'Mock response';

    const template: Template = {
      name: 'Test',
      description: 'Test template',
      questions: [],
      content: '',
    };
    const answers = {
      objective: 'Build a feature',
    };

    const docs = await interrogator.generateDocuments(adapter, template, answers);
    expect(docs.tech).toBe('Generated Tech Doc');
  });

  it('should generate CLAUDE.md document', async () => {
    const adapter = new MockAdapter({ defaultResponse: 'Mock response' });
    const responses = ['Generated PRD', 'Generated Tech Doc', 'Generated CLAUDE.md'];
    let callIndex = 0;
    adapter.complete = async () => responses[callIndex++] ?? 'Mock response';

    const template: Template = {
      name: 'Test',
      description: 'Test template',
      questions: [],
      content: '',
    };
    const answers = {
      objective: 'Build a feature',
    };

    const docs = await interrogator.generateDocuments(adapter, template, answers);
    expect(docs.claude).toBe('Generated CLAUDE.md');
  });

  it('should include answers in generation prompts', async () => {
    let capturedPrompt = '';
    const adapter = new MockAdapter(['PRD', 'Tech', 'CLAUDE']);

    adapter.complete = async (prompt: string) => {
      capturedPrompt = prompt;
      return 'Mock response';
    };

    const template: Template = {
      name: 'Test',
      description: 'Test template',
      questions: [],
      content: '',
    };
    const answers = {
      objective: 'Build feature X',
      constraints: 'Limited time',
    };

    await interrogator.generateDocuments(adapter, template, answers);
    expect(capturedPrompt).toContain('Build feature X');
    expect(capturedPrompt).toContain('Limited time');
  });
});
