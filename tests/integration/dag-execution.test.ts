import fs from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type DAGNode,
  addEdge,
  addNode,
  createGraph,
  loadState,
  saveState,
  walkParallel,
  walkSequential,
} from '../../src/core/dag.js';

describe('DAG Execution Integration', () => {
  const testOrchestraDir = '.orchestra-test-dag-integration';
  const originalCwd = process.cwd();

  beforeEach(async () => {
    await fs.mkdir(testOrchestraDir, { recursive: true });
    process.chdir(testOrchestraDir);
  });

  afterEach(async () => {
    process.chdir(originalCwd);
    await fs.rm(testOrchestraDir, { recursive: true, force: true });
  });

  it('should execute a simple linear workflow', async () => {
    const graph = createGraph();
    const executionLog: string[] = [];

    const fetchData: DAGNode = {
      id: 'fetch-data',
      agent: 'data-agent',
      task: 'Fetch data from API',
      status: 'pending',
      dependencies: [],
    };

    const processData: DAGNode = {
      id: 'process-data',
      agent: 'processing-agent',
      task: 'Process fetched data',
      status: 'pending',
      dependencies: ['fetch-data'],
    };

    const saveResults: DAGNode = {
      id: 'save-results',
      agent: 'storage-agent',
      task: 'Save processed results',
      status: 'pending',
      dependencies: ['process-data'],
    };

    addNode(graph, fetchData);
    addNode(graph, processData);
    addNode(graph, saveResults);
    addEdge(graph, 'fetch-data', 'process-data');
    addEdge(graph, 'process-data', 'save-results');

    const executor = async (node: DAGNode) => {
      executionLog.push(node.id);
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { success: true, nodeId: node.id };
    };

    await walkSequential(graph, executor);

    expect(executionLog).toEqual(['fetch-data', 'process-data', 'save-results']);
    expect(graph.nodes.get('fetch-data')?.status).toBe('completed');
    expect(graph.nodes.get('process-data')?.status).toBe('completed');
    expect(graph.nodes.get('save-results')?.status).toBe('completed');
  });

  it('should execute parallel independent tasks', async () => {
    const graph = createGraph();
    const startTime = Date.now();
    const executionTimes: Record<string, number> = {};

    const task1: DAGNode = {
      id: 'task-1',
      agent: 'agent-1',
      task: 'Independent task 1',
      status: 'pending',
      dependencies: [],
    };

    const task2: DAGNode = {
      id: 'task-2',
      agent: 'agent-2',
      task: 'Independent task 2',
      status: 'pending',
      dependencies: [],
    };

    const task3: DAGNode = {
      id: 'task-3',
      agent: 'agent-3',
      task: 'Independent task 3',
      status: 'pending',
      dependencies: [],
    };

    addNode(graph, task1);
    addNode(graph, task2);
    addNode(graph, task3);

    const executor = async (node: DAGNode) => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      executionTimes[node.id] = Date.now() - startTime;
      return { success: true };
    };

    await walkParallel(graph, executor, 3);

    // All tasks should complete around the same time (within 100ms)
    const times = Object.values(executionTimes);
    const maxTime = Math.max(...times);
    const minTime = Math.min(...times);
    expect(maxTime - minTime).toBeLessThan(100);

    expect(graph.nodes.get('task-1')?.status).toBe('completed');
    expect(graph.nodes.get('task-2')?.status).toBe('completed');
    expect(graph.nodes.get('task-3')?.status).toBe('completed');
  });

  it('should handle diamond dependency pattern', async () => {
    const graph = createGraph();
    const executionLog: string[] = [];

    const start: DAGNode = {
      id: 'start',
      agent: 'agent-1',
      task: 'Start task',
      status: 'pending',
      dependencies: [],
    };

    const left: DAGNode = {
      id: 'left',
      agent: 'agent-2',
      task: 'Left branch',
      status: 'pending',
      dependencies: ['start'],
    };

    const right: DAGNode = {
      id: 'right',
      agent: 'agent-3',
      task: 'Right branch',
      status: 'pending',
      dependencies: ['start'],
    };

    const merge: DAGNode = {
      id: 'merge',
      agent: 'agent-4',
      task: 'Merge results',
      status: 'pending',
      dependencies: ['left', 'right'],
    };

    addNode(graph, start);
    addNode(graph, left);
    addNode(graph, right);
    addNode(graph, merge);
    addEdge(graph, 'start', 'left');
    addEdge(graph, 'start', 'right');
    addEdge(graph, 'left', 'merge');
    addEdge(graph, 'right', 'merge');

    const executor = async (node: DAGNode) => {
      executionLog.push(node.id);
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { success: true };
    };

    await walkParallel(graph, executor, 3);

    // Verify execution order
    const startIndex = executionLog.indexOf('start');
    const leftIndex = executionLog.indexOf('left');
    const rightIndex = executionLog.indexOf('right');
    const mergeIndex = executionLog.indexOf('merge');

    expect(startIndex).toBeLessThan(leftIndex);
    expect(startIndex).toBeLessThan(rightIndex);
    expect(leftIndex).toBeLessThan(mergeIndex);
    expect(rightIndex).toBeLessThan(mergeIndex);

    expect(graph.nodes.get('merge')?.status).toBe('completed');
  });

  it('should persist and resume execution state', async () => {
    const graph = createGraph();

    const task1: DAGNode = {
      id: 'task-1',
      agent: 'agent-1',
      task: 'First task',
      status: 'pending',
      dependencies: [],
    };

    const task2: DAGNode = {
      id: 'task-2',
      agent: 'agent-2',
      task: 'Second task',
      status: 'pending',
      dependencies: ['task-1'],
    };

    const task3: DAGNode = {
      id: 'task-3',
      agent: 'agent-3',
      task: 'Third task',
      status: 'pending',
      dependencies: ['task-2'],
    };

    addNode(graph, task1);
    addNode(graph, task2);
    addNode(graph, task3);
    addEdge(graph, 'task-1', 'task-2');
    addEdge(graph, 'task-2', 'task-3');

    // Execute first task
    task1.status = 'in_progress';
    const node1 = graph.nodes.get('task-1');
    if (node1) {
      node1.result = { success: true };
      node1.status = 'completed';
    }

    // Save state
    await saveState(graph, testOrchestraDir);

    // Load state in a "new session"
    const loadedGraph = await loadState(testOrchestraDir);

    expect(loadedGraph.nodes.size).toBe(3);
    expect(loadedGraph.nodes.get('task-1')?.status).toBe('completed');
    expect(loadedGraph.nodes.get('task-2')?.status).toBe('pending');
    expect(loadedGraph.nodes.get('task-3')?.status).toBe('pending');

    // Resume execution
    const executor = async (_node: DAGNode) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { success: true };
    };

    await walkSequential(loadedGraph, executor);

    expect(loadedGraph.nodes.get('task-1')?.status).toBe('completed');
    expect(loadedGraph.nodes.get('task-2')?.status).toBe('completed');
    expect(loadedGraph.nodes.get('task-3')?.status).toBe('completed');
  });

  it('should handle complex multi-agent workflow', async () => {
    const graph = createGraph();
    const executionLog: string[] = [];

    // Create a realistic multi-agent workflow
    const analyze: DAGNode = {
      id: 'analyze-requirements',
      agent: 'architect-agent',
      task: 'Analyze project requirements',
      status: 'pending',
      dependencies: [],
    };

    const designAPI: DAGNode = {
      id: 'design-api',
      agent: 'architect-agent',
      task: 'Design API structure',
      status: 'pending',
      dependencies: ['analyze-requirements'],
    };

    const designDB: DAGNode = {
      id: 'design-database',
      agent: 'architect-agent',
      task: 'Design database schema',
      status: 'pending',
      dependencies: ['analyze-requirements'],
    };

    const implementAPI: DAGNode = {
      id: 'implement-api',
      agent: 'backend-agent',
      task: 'Implement API endpoints',
      status: 'pending',
      dependencies: ['design-api', 'design-database'],
    };

    const writeTests: DAGNode = {
      id: 'write-tests',
      agent: 'test-agent',
      task: 'Write integration tests',
      status: 'pending',
      dependencies: ['implement-api'],
    };

    const deploy: DAGNode = {
      id: 'deploy',
      agent: 'devops-agent',
      task: 'Deploy to staging',
      status: 'pending',
      dependencies: ['write-tests'],
    };

    addNode(graph, analyze);
    addNode(graph, designAPI);
    addNode(graph, designDB);
    addNode(graph, implementAPI);
    addNode(graph, writeTests);
    addNode(graph, deploy);

    addEdge(graph, 'analyze-requirements', 'design-api');
    addEdge(graph, 'analyze-requirements', 'design-database');
    addEdge(graph, 'design-api', 'implement-api');
    addEdge(graph, 'design-database', 'implement-api');
    addEdge(graph, 'implement-api', 'write-tests');
    addEdge(graph, 'write-tests', 'deploy');

    const executor = async (node: DAGNode) => {
      executionLog.push(node.id);
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { success: true, agent: node.agent };
    };

    await walkParallel(graph, executor, 2);

    // Verify all tasks completed
    expect(executionLog.length).toBe(6);
    expect(graph.nodes.get('deploy')?.status).toBe('completed');

    // Verify execution order constraints
    const analyzeIndex = executionLog.indexOf('analyze-requirements');
    const designAPIIndex = executionLog.indexOf('design-api');
    const designDBIndex = executionLog.indexOf('design-database');
    const implementIndex = executionLog.indexOf('implement-api');
    const testIndex = executionLog.indexOf('write-tests');
    const deployIndex = executionLog.indexOf('deploy');

    expect(analyzeIndex).toBeLessThan(designAPIIndex);
    expect(analyzeIndex).toBeLessThan(designDBIndex);
    expect(designAPIIndex).toBeLessThan(implementIndex);
    expect(designDBIndex).toBeLessThan(implementIndex);
    expect(implementIndex).toBeLessThan(testIndex);
    expect(testIndex).toBeLessThan(deployIndex);
  });

  it('should handle concurrent execution limits', async () => {
    const graph = createGraph();
    let maxConcurrent = 0;
    let currentConcurrent = 0;

    // Create 10 independent tasks
    for (let i = 1; i <= 10; i++) {
      const node: DAGNode = {
        id: `task-${i}`,
        agent: `agent-${i}`,
        task: `Task ${i}`,
        status: 'pending',
        dependencies: [],
      };
      addNode(graph, node);
    }

    const executor = async (_node: DAGNode) => {
      currentConcurrent++;
      maxConcurrent = Math.max(maxConcurrent, currentConcurrent);
      await new Promise((resolve) => setTimeout(resolve, 50));
      currentConcurrent--;
      return { success: true };
    };

    // Execute with concurrency limit of 3
    await walkParallel(graph, executor, 3);

    expect(maxConcurrent).toBe(3);
    expect(graph.nodes.size).toBe(10);
    for (let i = 1; i <= 10; i++) {
      expect(graph.nodes.get(`task-${i}`)?.status).toBe('completed');
    }
  });
});
