import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockAdapter } from '../../src/adapters/mock.js';
import { type AgentResult, type AgentTask, OrchestraAgent } from '../../src/agents/base-agent.js';
import { Blackboard } from '../../src/memory/blackboard.js';
import { Summarizer } from '../../src/memory/summarizer.js';
import { createHandoff } from '../../src/sync/handoff.js';
import { Scratchpad } from '../../src/sync/scratchpad.js';

class ProducerAgent extends OrchestraAgent {
  readonly name = 'Producer Agent';
  readonly systemPrompt = 'You produce work for other agents.';

  async handleTask(task: AgentTask): Promise<AgentResult> {
    await this.postFact('Producer agent started work', 'episodic');

    const output = `Completed task: ${task.description}. Output ready for handoff.`;

    await this.postFact('Producer agent completed work', 'episodic');

    return {
      success: true,
      output,
      filesChanged: ['producer-output.ts'],
    };
  }
}

class ConsumerAgent extends OrchestraAgent {
  readonly name = 'Consumer Agent';
  readonly systemPrompt = 'You consume work from other agents.';

  async handleTask(task: AgentTask): Promise<AgentResult> {
    await this.postFact('Consumer agent started work', 'episodic');

    const relevantFacts = await this.searchBlackboard('Producer agent', 5);

    const output = `Received task: ${task.description}. Found ${relevantFacts.length} relevant facts from producer.`;

    await this.postFact('Consumer agent completed work', 'episodic');

    return {
      success: true,
      output,
      filesChanged: ['consumer-output.ts'],
    };
  }
}

describe('Agent Handoff Integration', () => {
  let tmpDir: string;
  let mockAdapter: MockAdapter;
  let producerAgent: ProducerAgent;
  let consumerAgent: ConsumerAgent;
  let scratchpad: Scratchpad;
  let blackboard: Blackboard;
  let summarizer: Summarizer;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'handoff-test-'));

    mockAdapter = new MockAdapter({
      modelId: 'mock-model',
      defaultResponse: 'Summary of agent output',
    });

    producerAgent = new ProducerAgent(mockAdapter, tmpDir);
    consumerAgent = new ConsumerAgent(mockAdapter, tmpDir);
    scratchpad = new Scratchpad(tmpDir);
    blackboard = new Blackboard(tmpDir);
    summarizer = new Summarizer(mockAdapter);

    await scratchpad.initialize();
    await blackboard.initialize();
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('should complete full handoff flow between two agents', async () => {
    const producerTask: AgentTask = {
      id: 'task-1',
      description: 'Generate authentication module',
    };

    const producerResult = await producerAgent.handleTask(producerTask);
    expect(producerResult.success).toBe(true);

    const summary = await summarizer.summarize(producerResult.output);

    const handoff = createHandoff({
      from: producerAgent.name,
      to: consumerAgent.name,
      task: 'Review authentication module',
      briefing: summary,
      filesChanged: producerResult.filesChanged,
    });

    await scratchpad.appendHandoff(handoff);

    const handoffContent = await scratchpad.readHandoffs();
    expect(handoffContent).toContain('Producer Agent');
    expect(handoffContent).toContain('Consumer Agent');
    expect(handoffContent).toContain('Review authentication module');

    const consumerTask: AgentTask = {
      id: 'task-2',
      description: 'Review authentication module',
      context: summary,
    };

    const consumerResult = await consumerAgent.handleTask(consumerTask);
    expect(consumerResult.success).toBe(true);

    handoff.status = 'completed';
    handoff.completedAt = new Date().toISOString();

    const facts = await blackboard.readAllFacts();
    expect(facts.length).toBe(4);
    expect(facts.some((f) => f.agent === 'Producer Agent')).toBe(true);
    expect(facts.some((f) => f.agent === 'Consumer Agent')).toBe(true);
  });

  it('should maintain context across handoffs via blackboard', async () => {
    await blackboard.postFact('Producer Agent', 'Implemented JWT authentication', 'declarative');
    await blackboard.postFact(
      'Producer Agent',
      'Added login endpoint at /api/auth/login',
      'declarative'
    );

    const consumerTask: AgentTask = {
      id: 'task-1',
      description: 'Review authentication implementation',
    };

    const consumerResult = await consumerAgent.handleTask(consumerTask);

    expect(consumerResult.output).toContain('relevant facts');
    expect(consumerResult.success).toBe(true);
  });

  it('should handle multiple handoffs in sequence', async () => {
    const tasks = [
      { id: 'task-1', description: 'Task 1' },
      { id: 'task-2', description: 'Task 2' },
      { id: 'task-3', description: 'Task 3' },
    ];

    for (const task of tasks) {
      const result = await producerAgent.handleTask(task);
      expect(result.success).toBe(true);

      const handoff = createHandoff({
        from: producerAgent.name,
        to: consumerAgent.name,
        task: `Review ${task.description}`,
        briefing: result.output,
      });

      await scratchpad.appendHandoff(handoff);
    }

    const handoffs = await scratchpad.parseHandoffs();
    expect(handoffs.length).toBe(3);
    expect(handoffs.every((h) => h.from === 'Producer Agent')).toBe(true);
    expect(handoffs.every((h) => h.to === 'Consumer Agent')).toBe(true);
  });

  it('should use file locking for concurrent handoff writes', async () => {
    const handoffPromises = Array.from({ length: 3 }, (_, i) => {
      const handoff = createHandoff({
        from: `Agent ${i}`,
        to: `Agent ${i + 1}`,
        task: `Task ${i}`,
        briefing: `Briefing ${i}`,
      });
      return scratchpad.appendHandoff(handoff);
    });

    await Promise.all(handoffPromises);

    const handoffs = await scratchpad.parseHandoffs();
    expect(handoffs.length).toBe(3);
  });

  it('should support complex handoff with files and blockers', async () => {
    const task: AgentTask = {
      id: 'task-1',
      description: 'Implement feature X',
      filesInScope: ['src/feature-x.ts', 'tests/feature-x.test.ts'],
    };

    const result = await producerAgent.handleTask(task);

    const handoff = createHandoff({
      from: producerAgent.name,
      to: consumerAgent.name,
      task: 'Review feature X implementation',
      briefing: result.output,
      filesChanged: result.filesChanged,
      blockers: 'Waiting for CI to pass',
    });

    await scratchpad.appendHandoff(handoff);

    const handoffContent = await scratchpad.readHandoffs();
    expect(handoffContent).toContain('producer-output.ts');
    expect(handoffContent).toContain('Waiting for CI to pass');
  });

  it('should allow consumer to search producer facts', async () => {
    await producerAgent.postFact('Implemented authentication with OAuth2', 'declarative');
    await producerAgent.postFact('Added Google and GitHub providers', 'declarative');

    const results = await consumerAgent.searchBlackboard('OAuth2 authentication', 2);

    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => r.includes('OAuth2'))).toBe(true);
  });

  it('should preserve handoff order in scratchpad', async () => {
    const handoff1 = createHandoff({
      from: 'Agent A',
      to: 'Agent B',
      task: 'First task',
      briefing: 'First briefing',
    });

    const handoff2 = createHandoff({
      from: 'Agent B',
      to: 'Agent C',
      task: 'Second task',
      briefing: 'Second briefing',
    });

    await scratchpad.appendHandoff(handoff1);
    await new Promise((resolve) => setTimeout(resolve, 50));
    await scratchpad.appendHandoff(handoff2);

    const handoffs = await scratchpad.parseHandoffs();

    expect(handoffs[0].from).toBe('Agent A');
    expect(handoffs[1].from).toBe('Agent B');
  });
});
