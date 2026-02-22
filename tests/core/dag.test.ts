import fs from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CycleDetectedError,
  DAGExecutionError,
  type DAGNode,
  addEdge,
  addNode,
  createGraph,
  detectCycles,
  loadState,
  saveState,
  walkParallel,
  walkSequential,
} from '../../src/core/dag.js';

describe('DAG Engine', () => {
  const testOrchestraDir = '.orchestra-test-dag';

  beforeEach(async () => {
    await fs.mkdir(testOrchestraDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(testOrchestraDir, { recursive: true, force: true });
  });

  describe('createGraph', () => {
    it('should create an empty task graph', () => {
      const graph = createGraph();
      expect(graph.nodes.size).toBe(0);
      expect(graph.edges.size).toBe(0);
    });
  });

  describe('addNode', () => {
    it('should add a node to the graph', () => {
      const graph = createGraph();
      const node: DAGNode = {
        id: 'task-1',
        agent: 'test-agent',
        task: 'test task',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node);

      expect(graph.nodes.size).toBe(1);
      expect(graph.nodes.get('task-1')).toEqual(node);
      expect(graph.edges.has('task-1')).toBe(true);
    });

    it('should throw error when adding duplicate node', () => {
      const graph = createGraph();
      const node: DAGNode = {
        id: 'task-1',
        agent: 'test-agent',
        task: 'test task',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node);

      expect(() => addNode(graph, node)).toThrow(DAGExecutionError);
      expect(() => addNode(graph, node)).toThrow('already exists');
    });
  });

  describe('addEdge', () => {
    it('should create a dependency edge between nodes', () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addEdge(graph, 'task-1', 'task-2');

      expect(graph.edges.get('task-1')).toContain('task-2');
      expect(graph.nodes.get('task-2')?.dependencies).toContain('task-1');
    });

    it('should throw error when source node does not exist', () => {
      const graph = createGraph();
      const node: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node);

      expect(() => addEdge(graph, 'nonexistent', 'task-1')).toThrow(DAGExecutionError);
      expect(() => addEdge(graph, 'nonexistent', 'task-1')).toThrow('does not exist');
    });

    it('should throw error when target node does not exist', () => {
      const graph = createGraph();
      const node: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node);

      expect(() => addEdge(graph, 'task-1', 'nonexistent')).toThrow(DAGExecutionError);
      expect(() => addEdge(graph, 'task-1', 'nonexistent')).toThrow('does not exist');
    });
  });

  describe('detectCycles', () => {
    it('should not throw for acyclic graph', () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };
      const node3: DAGNode = {
        id: 'task-3',
        agent: 'agent-3',
        task: 'task 3',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addNode(graph, node3);
      addEdge(graph, 'task-1', 'task-2');
      addEdge(graph, 'task-2', 'task-3');

      expect(() => detectCycles(graph)).not.toThrow();
    });

    it('should detect simple cycle', () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addEdge(graph, 'task-1', 'task-2');
      addEdge(graph, 'task-2', 'task-1');

      expect(() => detectCycles(graph)).toThrow(CycleDetectedError);
    });

    it('should detect complex cycle', () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };
      const node3: DAGNode = {
        id: 'task-3',
        agent: 'agent-3',
        task: 'task 3',
        status: 'pending',
        dependencies: [],
      };
      const node4: DAGNode = {
        id: 'task-4',
        agent: 'agent-4',
        task: 'task 4',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addNode(graph, node3);
      addNode(graph, node4);
      addEdge(graph, 'task-1', 'task-2');
      addEdge(graph, 'task-2', 'task-3');
      addEdge(graph, 'task-3', 'task-4');
      addEdge(graph, 'task-4', 'task-2'); // Creates cycle: 2 -> 3 -> 4 -> 2

      expect(() => detectCycles(graph)).toThrow(CycleDetectedError);
    });

    it('should detect self-loop', () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addEdge(graph, 'task-1', 'task-1');

      expect(() => detectCycles(graph)).toThrow(CycleDetectedError);
    });
  });

  describe('walkSequential', () => {
    it('should execute nodes in dependency order', async () => {
      const graph = createGraph();
      const executionOrder: string[] = [];

      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };
      const node3: DAGNode = {
        id: 'task-3',
        agent: 'agent-3',
        task: 'task 3',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addNode(graph, node3);
      addEdge(graph, 'task-1', 'task-2');
      addEdge(graph, 'task-2', 'task-3');

      const executor = async (node: DAGNode) => {
        executionOrder.push(node.id);
        return `result-${node.id}`;
      };

      await walkSequential(graph, executor);

      expect(executionOrder).toEqual(['task-1', 'task-2', 'task-3']);
      expect(graph.nodes.get('task-1')?.status).toBe('completed');
      expect(graph.nodes.get('task-2')?.status).toBe('completed');
      expect(graph.nodes.get('task-3')?.status).toBe('completed');
      expect(graph.nodes.get('task-1')?.result).toBe('result-task-1');
    });

    it('should handle multiple independent branches', async () => {
      const graph = createGraph();
      const executionOrder: string[] = [];

      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };
      const node3: DAGNode = {
        id: 'task-3',
        agent: 'agent-3',
        task: 'task 3',
        status: 'pending',
        dependencies: [],
      };
      const node4: DAGNode = {
        id: 'task-4',
        agent: 'agent-4',
        task: 'task 4',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addNode(graph, node3);
      addNode(graph, node4);
      addEdge(graph, 'task-1', 'task-3');
      addEdge(graph, 'task-2', 'task-4');

      const executor = async (node: DAGNode) => {
        executionOrder.push(node.id);
        return `result-${node.id}`;
      };

      await walkSequential(graph, executor);

      expect(executionOrder.length).toBe(4);
      // task-1 and task-2 should execute before task-3 and task-4
      const task1Index = executionOrder.indexOf('task-1');
      const task2Index = executionOrder.indexOf('task-2');
      const task3Index = executionOrder.indexOf('task-3');
      const task4Index = executionOrder.indexOf('task-4');
      expect(task1Index).toBeLessThan(task3Index);
      expect(task2Index).toBeLessThan(task4Index);
    });

    it('should throw error when cycle is detected', async () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addEdge(graph, 'task-1', 'task-2');
      addEdge(graph, 'task-2', 'task-1');

      const executor = async (node: DAGNode) => `result-${node.id}`;

      await expect(walkSequential(graph, executor)).rejects.toThrow(CycleDetectedError);
    });

    it('should throw error when node execution fails', async () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);

      const executor = async (_node: DAGNode) => {
        throw new Error('Execution failed');
      };

      await expect(walkSequential(graph, executor)).rejects.toThrow(DAGExecutionError);
      expect(graph.nodes.get('task-1')?.status).toBe('failed');
    });
  });

  describe('walkParallel', () => {
    it('should execute independent nodes in parallel', async () => {
      const graph = createGraph();
      const executionTimes: Record<string, number> = {};
      const startTime = Date.now();

      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };
      const node3: DAGNode = {
        id: 'task-3',
        agent: 'agent-3',
        task: 'task 3',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addNode(graph, node3);

      const executor = async (node: DAGNode) => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        executionTimes[node.id] = Date.now() - startTime;
        return `result-${node.id}`;
      };

      await walkParallel(graph, executor, 3);

      expect(graph.nodes.get('task-1')?.status).toBe('completed');
      expect(graph.nodes.get('task-2')?.status).toBe('completed');
      expect(graph.nodes.get('task-3')?.status).toBe('completed');

      // All three should complete around the same time (within 100ms)
      const times = Object.values(executionTimes);
      const maxTime = Math.max(...times);
      const minTime = Math.min(...times);
      expect(maxTime - minTime).toBeLessThan(100);
    });

    it('should respect dependencies', async () => {
      const graph = createGraph();
      const executionOrder: string[] = [];

      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };
      const node3: DAGNode = {
        id: 'task-3',
        agent: 'agent-3',
        task: 'task 3',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addNode(graph, node3);
      addEdge(graph, 'task-1', 'task-3');
      addEdge(graph, 'task-2', 'task-3');

      const executor = async (node: DAGNode) => {
        executionOrder.push(node.id);
        return `result-${node.id}`;
      };

      await walkParallel(graph, executor, 3);

      expect(executionOrder.length).toBe(3);
      const task3Index = executionOrder.indexOf('task-3');
      const task1Index = executionOrder.indexOf('task-1');
      const task2Index = executionOrder.indexOf('task-2');
      expect(task1Index).toBeLessThan(task3Index);
      expect(task2Index).toBeLessThan(task3Index);
    });

    it('should respect concurrency limit', async () => {
      const graph = createGraph();
      let activeCount = 0;
      let maxActiveCount = 0;

      // Create 5 independent nodes
      for (let i = 1; i <= 5; i++) {
        const node: DAGNode = {
          id: `task-${i}`,
          agent: `agent-${i}`,
          task: `task ${i}`,
          status: 'pending',
          dependencies: [],
        };
        addNode(graph, node);
      }

      const executor = async (node: DAGNode) => {
        activeCount++;
        maxActiveCount = Math.max(maxActiveCount, activeCount);
        await new Promise((resolve) => setTimeout(resolve, 50));
        activeCount--;
        return `result-${node.id}`;
      };

      await walkParallel(graph, executor, 2);

      expect(maxActiveCount).toBe(2);
    });

    it('should throw error when cycle is detected', async () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addEdge(graph, 'task-1', 'task-2');
      addEdge(graph, 'task-2', 'task-1');

      const executor = async (node: DAGNode) => `result-${node.id}`;

      await expect(walkParallel(graph, executor, 3)).rejects.toThrow(CycleDetectedError);
    });

    it('should throw error when node execution fails', async () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };

      addNode(graph, node1);

      const executor = async (_node: DAGNode) => {
        throw new Error('Execution failed');
      };

      await expect(walkParallel(graph, executor, 3)).rejects.toThrow(DAGExecutionError);
      expect(graph.nodes.get('task-1')?.status).toBe('failed');
    });
  });

  describe('saveState and loadState', () => {
    it('should save and load graph state', async () => {
      const graph = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'completed',
        dependencies: ['task-1'],
        result: 'test-result',
      };

      addNode(graph, node1);
      addNode(graph, node2);
      addEdge(graph, 'task-1', 'task-2');

      await saveState(graph, testOrchestraDir);

      const loadedGraph = await loadState(testOrchestraDir);

      expect(loadedGraph.nodes.size).toBe(2);
      expect(loadedGraph.edges.size).toBe(2);
      expect(loadedGraph.nodes.get('task-1')).toEqual(node1);
      expect(loadedGraph.nodes.get('task-2')).toEqual(node2);
      expect(loadedGraph.edges.get('task-1')).toContain('task-2');
    });

    it('should return empty graph when state file does not exist', async () => {
      const loadedGraph = await loadState(testOrchestraDir);

      expect(loadedGraph.nodes.size).toBe(0);
      expect(loadedGraph.edges.size).toBe(0);
    });

    it('should handle concurrent saves with file locking', async () => {
      const graph1 = createGraph();
      const node1: DAGNode = {
        id: 'task-1',
        agent: 'agent-1',
        task: 'task 1',
        status: 'pending',
        dependencies: [],
      };
      addNode(graph1, node1);

      const graph2 = createGraph();
      const node2: DAGNode = {
        id: 'task-2',
        agent: 'agent-2',
        task: 'task 2',
        status: 'pending',
        dependencies: [],
      };
      addNode(graph2, node2);

      // Both saves should succeed without corruption
      await Promise.all([saveState(graph1, testOrchestraDir), saveState(graph2, testOrchestraDir)]);

      const loadedGraph = await loadState(testOrchestraDir);
      // One of the graphs should have been saved
      expect(loadedGraph.nodes.size).toBeGreaterThan(0);
    });
  });
});
