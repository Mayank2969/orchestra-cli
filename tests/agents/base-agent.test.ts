import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockAdapter } from '../../src/adapters/mock.js';
import { type AgentResult, type AgentTask, OrchestraAgent } from '../../src/agents/base-agent.js';

class TestAgent extends OrchestraAgent {
  readonly name = 'Test Agent';
  readonly systemPrompt = 'You are a test agent for unit testing.';

  async handleTask(task: AgentTask): Promise<AgentResult> {
    await this.postFact(`Handling task: ${task.description}`, 'episodic');

    const output = await this.executeWithContext(task);

    return {
      success: true,
      output,
      filesChanged: task.filesInScope,
    };
  }
}

describe('OrchestraAgent', () => {
  let tmpDir: string;
  let mockAdapter: MockAdapter;
  let agent: TestAgent;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agent-test-'));
    mockAdapter = new MockAdapter({
      modelId: 'mock-model',
      defaultResponse: 'Task completed successfully',
    });
    agent = new TestAgent(mockAdapter, tmpDir);

    await fs.mkdir(path.join(tmpDir, '.orchestra'), { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe('constructor', () => {
    it('should initialize with adapter and project root', () => {
      expect(agent.name).toBe('Test Agent');
      expect(agent.systemPrompt).toContain('test agent');
    });
  });

  describe('writeScratchpad', () => {
    it('should write content to scratchpad file', async () => {
      await agent.writeScratchpad('status', '# Test Status\n\nContent');

      const statusPath = path.join(tmpDir, '.orchestra', 'sync', 'status.md');
      const content = await fs.readFile(statusPath, 'utf-8');

      expect(content).toBe('# Test Status\n\nContent');
    });

    it('should update last modified timestamp', async () => {
      await agent.scratchpad.initialize();
      const before = await agent.scratchpad.read('status');

      await agent.writeScratchpad('status', before);

      await new Promise((resolve) => setTimeout(resolve, 100));

      const after = await agent.scratchpad.read('status');

      expect(after).not.toBe(before);
    });
  });

  describe('appendScratchpad', () => {
    it('should append content to scratchpad file', async () => {
      await agent.scratchpad.initialize();
      await agent.writeScratchpad('status', 'Initial content\n');
      await agent.appendScratchpad('status', 'Appended content\n');

      const content = await agent.readScratchpad('status');

      expect(content).toContain('Initial content');
      expect(content).toContain('Appended content');
    });
  });

  describe('readScratchpad', () => {
    it('should read scratchpad file', async () => {
      await agent.scratchpad.initialize();
      const content = await agent.readScratchpad('status');

      expect(content).toContain('status.md');
    });
  });

  describe('postFact', () => {
    it('should post fact to blackboard', async () => {
      await agent.postFact('Test fact', 'declarative');

      const blackboardPath = path.join(tmpDir, '.orchestra', 'blackboard.md');
      const content = await fs.readFile(blackboardPath, 'utf-8');

      expect(content).toContain('Test Agent');
      expect(content).toContain('Test fact');
      expect(content).toContain('declarative');
    });

    it('should default to declarative category', async () => {
      await agent.postFact('Another fact');

      const facts = await agent.blackboard.readAllFacts();
      expect(facts[0].category).toBe('declarative');
    });
  });

  describe('readBlackboard', () => {
    it('should read all facts from blackboard', async () => {
      await agent.postFact('Fact 1', 'declarative');
      await agent.postFact('Fact 2', 'episodic');

      const facts = await agent.readBlackboard();

      expect(facts.length).toBe(2);
      expect(facts[0]).toContain('Fact 1');
      expect(facts[1]).toContain('Fact 2');
    });

    it('should return empty array if no facts', async () => {
      const facts = await agent.readBlackboard();
      expect(facts.length).toBe(0);
    });
  });

  describe('searchBlackboard', () => {
    beforeEach(async () => {
      await agent.postFact('Implemented authentication system', 'declarative');
      await agent.postFact('Fixed bug in login flow', 'episodic');
      await agent.postFact('Added database migration', 'declarative');
    });

    it('should search blackboard and return relevant facts', async () => {
      const results = await agent.searchBlackboard('authentication', 2);

      expect(results.length).toBeGreaterThan(0);
      expect(results[0]).toContain('authentication');
    });

    it('should respect topK parameter', async () => {
      const results = await agent.searchBlackboard('test', 1);
      expect(results.length).toBeLessThanOrEqual(1);
    });
  });

  describe('complete', () => {
    it('should complete prompt using adapter with system prompt', async () => {
      mockAdapter.setResponse('Completed response');

      const result = await agent.complete('Test prompt');

      expect(result).toBe('Completed response');

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall?.options?.systemPrompt).toBe(agent.systemPrompt);
    });

    it('should pass through options', async () => {
      await agent.complete('Test prompt', { maxTokens: 100, temperature: 0.5 });

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall?.options?.maxTokens).toBe(100);
      expect(lastCall?.options?.temperature).toBe(0.5);
    });
  });

  describe('stream', () => {
    it('should stream response using adapter', async () => {
      mockAdapter.setStreamResponse(['chunk1', 'chunk2', 'chunk3']);

      const chunks: string[] = [];
      for await (const chunk of agent.stream('Test prompt')) {
        chunks.push(chunk);
      }

      expect(chunks).toEqual(['chunk1', 'chunk2', 'chunk3']);
    });

    it('should include system prompt in stream', async () => {
      mockAdapter.setStreamResponse(['chunk']);

      const chunks: string[] = [];
      for await (const chunk of agent.stream('Test prompt')) {
        chunks.push(chunk);
      }

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall?.options?.systemPrompt).toBe(agent.systemPrompt);
    });
  });

  describe('executeWithContext', () => {
    it('should execute task with full context', async () => {
      const task: AgentTask = {
        id: 'task-1',
        description: 'Test task',
        context: 'Additional context',
        filesInScope: ['file1.ts', 'file2.ts'],
      };

      await agent.postFact('Relevant fact about authentication');

      const result = await agent.executeWithContext(task);

      expect(result).toBeDefined();

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall?.prompt).toContain('Test task');
      expect(lastCall?.prompt).toContain('Additional context');
      expect(lastCall?.prompt).toContain('file1.ts');
      expect(lastCall?.prompt).toContain('file2.ts');
    });

    it('should work without optional context', async () => {
      const task: AgentTask = {
        id: 'task-1',
        description: 'Simple task',
      };

      const result = await agent.executeWithContext(task);
      expect(result).toBeDefined();
    });

    it('should include relevant facts from blackboard', async () => {
      await agent.postFact('Authentication implemented with JWT');

      const task: AgentTask = {
        id: 'task-1',
        description: 'Review authentication system',
      };

      await agent.executeWithContext(task);

      const lastCall = mockAdapter.getLastCall();
      expect(lastCall?.prompt).toContain('Relevant facts from blackboard');
    });
  });

  describe('handleTask', () => {
    it('should handle task and return result', async () => {
      const task: AgentTask = {
        id: 'task-1',
        description: 'Test task',
      };

      const result = await agent.handleTask(task);

      expect(result.success).toBe(true);
      expect(result.output).toBeDefined();
    });

    it('should post fact about task handling', async () => {
      const task: AgentTask = {
        id: 'task-1',
        description: 'Test task',
      };

      await agent.handleTask(task);

      const facts = await agent.blackboard.readAllFacts();
      expect(facts.length).toBeGreaterThan(0);
      expect(facts[0].text).toContain('Handling task');
    });
  });

  describe('toString', () => {
    it('should return agent name representation', () => {
      expect(agent.toString()).toBe('OrchestraAgent(Test Agent)');
    });
  });
});
