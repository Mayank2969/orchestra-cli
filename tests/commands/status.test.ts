import fs from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addEdge, addNode, createGraph, saveState } from '../../src/core/dag.js';
import type { DAGNode } from '../../src/core/dag.js';

describe('status command', () => {
  const testOrchestraDir = '.orchestra-test-status';
  const originalCwd = process.cwd();
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await fs.mkdir(testOrchestraDir, { recursive: true });
    process.chdir(testOrchestraDir);
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(async () => {
    process.chdir(originalCwd);
    await fs.rm(testOrchestraDir, { recursive: true, force: true });
    consoleLogSpy.mockRestore();
  });

  it('should save and load empty state', async () => {
    const graph = createGraph();
    await saveState(graph);

    const { loadState } = await import('../../src/core/dag.js');
    const loaded = await loadState();

    expect(loaded.nodes.size).toBe(0);
  });

  it('should save and load graph with tasks', async () => {
    const graph = createGraph();

    const node1: DAGNode = {
      id: 'task-1',
      agent: 'test-agent',
      task: 'Test task 1',
      status: 'completed',
      dependencies: [],
    };

    const node2: DAGNode = {
      id: 'task-2',
      agent: 'test-agent',
      task: 'Test task 2',
      status: 'in_progress',
      dependencies: ['task-1'],
    };

    const node3: DAGNode = {
      id: 'task-3',
      agent: 'test-agent',
      task: 'Test task 3',
      status: 'pending',
      dependencies: ['task-2'],
    };

    addNode(graph, node1);
    addNode(graph, node2);
    addNode(graph, node3);
    addEdge(graph, 'task-1', 'task-2');
    addEdge(graph, 'task-2', 'task-3');

    await saveState(graph);

    const { loadState } = await import('../../src/core/dag.js');
    const loaded = await loadState();

    expect(loaded.nodes.size).toBe(3);
    expect(loaded.nodes.get('task-1')?.status).toBe('completed');
    expect(loaded.nodes.get('task-2')?.status).toBe('in_progress');
    expect(loaded.nodes.get('task-3')?.status).toBe('pending');
  });

  it('should save and load graph with failed task', async () => {
    const graph = createGraph();

    const node1: DAGNode = {
      id: 'task-1',
      agent: 'test-agent',
      task: 'Test task 1',
      status: 'failed',
      dependencies: [],
      result: { error: 'Test error message' },
    };

    addNode(graph, node1);
    await saveState(graph);

    const { loadState } = await import('../../src/core/dag.js');
    const loaded = await loadState();

    expect(loaded.nodes.size).toBe(1);
    expect(loaded.nodes.get('task-1')?.status).toBe('failed');
    expect(loaded.nodes.get('task-1')?.result?.error).toBe('Test error message');
  });

  it('should save and load graph with multiple root nodes', async () => {
    const graph = createGraph();

    const root1: DAGNode = {
      id: 'root-1',
      agent: 'agent-1',
      task: 'Root task 1',
      status: 'completed',
      dependencies: [],
    };

    const root2: DAGNode = {
      id: 'root-2',
      agent: 'agent-2',
      task: 'Root task 2',
      status: 'completed',
      dependencies: [],
    };

    addNode(graph, root1);
    addNode(graph, root2);

    await saveState(graph);

    const { loadState } = await import('../../src/core/dag.js');
    const loaded = await loadState();

    expect(loaded.nodes.size).toBe(2);
    expect(loaded.nodes.get('root-1')).toBeDefined();
    expect(loaded.nodes.get('root-2')).toBeDefined();
  });

  it('should save and load complex dependency tree', async () => {
    const graph = createGraph();

    const root: DAGNode = {
      id: 'root',
      agent: 'agent-1',
      task: 'Root task',
      status: 'completed',
      dependencies: [],
    };

    const child1: DAGNode = {
      id: 'child-1',
      agent: 'agent-2',
      task: 'Child task 1',
      status: 'in_progress',
      dependencies: ['root'],
    };

    const child2: DAGNode = {
      id: 'child-2',
      agent: 'agent-3',
      task: 'Child task 2',
      status: 'pending',
      dependencies: ['root'],
    };

    const grandchild: DAGNode = {
      id: 'grandchild',
      agent: 'agent-4',
      task: 'Grandchild task',
      status: 'pending',
      dependencies: ['child-1'],
    };

    addNode(graph, root);
    addNode(graph, child1);
    addNode(graph, child2);
    addNode(graph, grandchild);
    addEdge(graph, 'root', 'child-1');
    addEdge(graph, 'root', 'child-2');
    addEdge(graph, 'child-1', 'grandchild');

    await saveState(graph);

    const { loadState } = await import('../../src/core/dag.js');
    const loaded = await loadState();

    expect(loaded.nodes.size).toBe(4);
    expect(loaded.edges.get('root')).toContain('child-1');
    expect(loaded.edges.get('root')).toContain('child-2');
    expect(loaded.edges.get('child-1')).toContain('grandchild');
  });
});
