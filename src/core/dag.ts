import fs from 'node:fs/promises';
import path from 'node:path';
import pLimit from 'p-limit';
import { withFileLock } from '../utils/file-lock.js';

export interface DAGNode {
  id: string;
  agent: string;
  task: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  dependencies: string[]; // node IDs this depends on
  result?: unknown;
}

export interface TaskGraph {
  nodes: Map<string, DAGNode>;
  edges: Map<string, string[]>; // nodeId -> dependent node IDs
}

export interface SerializableTaskGraph {
  nodes: Array<[string, DAGNode]>;
  edges: Array<[string, string[]]>;
}

export class DAGExecutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DAGExecutionError';
  }
}

export class CycleDetectedError extends DAGExecutionError {
  constructor(cycle: string[]) {
    super(`Cycle detected in task graph: ${cycle.join(' -> ')}`);
    this.name = 'CycleDetectedError';
  }
}

/**
 * Initialize an empty task graph
 */
export function createGraph(): TaskGraph {
  return {
    nodes: new Map<string, DAGNode>(),
    edges: new Map<string, string[]>(),
  };
}

/**
 * Add a node to the task graph
 */
export function addNode(graph: TaskGraph, node: DAGNode): void {
  if (graph.nodes.has(node.id)) {
    throw new DAGExecutionError(`Node with id "${node.id}" already exists`);
  }
  graph.nodes.set(node.id, node);
  if (!graph.edges.has(node.id)) {
    graph.edges.set(node.id, []);
  }
}

/**
 * Create a dependency edge from one node to another
 * @param from - The node that must complete first
 * @param to - The node that depends on `from`
 */
export function addEdge(graph: TaskGraph, from: string, to: string): void {
  if (!graph.nodes.has(from)) {
    throw new DAGExecutionError(`Source node "${from}" does not exist`);
  }
  if (!graph.nodes.has(to)) {
    throw new DAGExecutionError(`Target node "${to}" does not exist`);
  }

  const dependents = graph.edges.get(from) || [];
  if (!dependents.includes(to)) {
    dependents.push(to);
    graph.edges.set(from, dependents);
  }

  // Update the to node's dependencies list
  const toNode = graph.nodes.get(to);
  if (toNode && !toNode.dependencies.includes(from)) {
    toNode.dependencies.push(from);
  }
}

/**
 * Detect cycles in the task graph using DFS
 * @throws {CycleDetectedError} if a cycle is found
 */
export function detectCycles(graph: TaskGraph): void {
  const visited = new Set<string>();
  const recursionStack = new Set<string>();
  const path: string[] = [];

  function dfs(nodeId: string): boolean {
    visited.add(nodeId);
    recursionStack.add(nodeId);
    path.push(nodeId);

    const dependents = graph.edges.get(nodeId) || [];
    for (const dependent of dependents) {
      if (!visited.has(dependent)) {
        if (dfs(dependent)) {
          return true;
        }
      } else if (recursionStack.has(dependent)) {
        // Found a cycle
        const cycleStart = path.indexOf(dependent);
        const cycle = [...path.slice(cycleStart), dependent];
        throw new CycleDetectedError(cycle);
      }
    }

    recursionStack.delete(nodeId);
    path.pop();
    return false;
  }

  for (const nodeId of graph.nodes.keys()) {
    if (!visited.has(nodeId)) {
      dfs(nodeId);
    }
  }
}

/**
 * Get nodes that have no pending dependencies (ready to execute)
 */
function getReadyNodes(graph: TaskGraph): DAGNode[] {
  const ready: DAGNode[] = [];

  for (const node of graph.nodes.values()) {
    if (node.status === 'pending') {
      const allDepsCompleted = node.dependencies.every((depId) => {
        const depNode = graph.nodes.get(depId);
        return depNode?.status === 'completed';
      });

      if (allDepsCompleted) {
        ready.push(node);
      }
    }
  }

  return ready;
}

/**
 * Check if graph execution is complete
 */
function isGraphComplete(graph: TaskGraph): boolean {
  for (const node of graph.nodes.values()) {
    if (node.status === 'pending' || node.status === 'in_progress') {
      return false;
    }
  }
  return true;
}

/**
 * Execute nodes sequentially, respecting dependencies
 * @param graph - The task graph to execute
 * @param executor - Function that executes a single node
 */
export async function walkSequential(
  graph: TaskGraph,
  executor: (node: DAGNode) => Promise<unknown>
): Promise<void> {
  // Detect cycles before execution
  detectCycles(graph);

  while (!isGraphComplete(graph)) {
    const readyNodes = getReadyNodes(graph);

    if (readyNodes.length === 0) {
      // Check if there are any nodes that failed
      const failedNodes = Array.from(graph.nodes.values()).filter((n) => n.status === 'failed');
      if (failedNodes.length > 0) {
        throw new DAGExecutionError(
          `Execution halted due to failed nodes: ${failedNodes.map((n) => n.id).join(', ')}`
        );
      }

      // If no ready nodes and no failed nodes, we might have a deadlock
      const pendingNodes = Array.from(graph.nodes.values()).filter((n) => n.status === 'pending');
      if (pendingNodes.length > 0) {
        throw new DAGExecutionError(
          `Deadlock detected: nodes ${pendingNodes.map((n) => n.id).join(', ')} are pending but have no ready dependencies`
        );
      }

      break;
    }

    // Execute one ready node at a time
    const node = readyNodes[0];
    node.status = 'in_progress';

    try {
      node.result = await executor(node);
      node.status = 'completed';
    } catch (error) {
      node.status = 'failed';
      node.result = { error: (error as Error).message };
      throw new DAGExecutionError(`Node "${node.id}" failed: ${(error as Error).message}`);
    }
  }
}

/**
 * Execute independent nodes in parallel using p-limit
 * @param graph - The task graph to execute
 * @param executor - Function that executes a single node
 * @param concurrency - Maximum number of parallel executions (default: 3)
 */
export async function walkParallel(
  graph: TaskGraph,
  executor: (node: DAGNode) => Promise<unknown>,
  concurrency = 3
): Promise<void> {
  // Detect cycles before execution
  detectCycles(graph);

  const limit = pLimit(concurrency);

  while (!isGraphComplete(graph)) {
    const readyNodes = getReadyNodes(graph);

    if (readyNodes.length === 0) {
      // Check if there are any nodes that failed
      const failedNodes = Array.from(graph.nodes.values()).filter((n) => n.status === 'failed');
      if (failedNodes.length > 0) {
        throw new DAGExecutionError(
          `Execution halted due to failed nodes: ${failedNodes.map((n) => n.id).join(', ')}`
        );
      }

      // If no ready nodes and no failed nodes, we might have a deadlock
      const pendingNodes = Array.from(graph.nodes.values()).filter((n) => n.status === 'pending');
      if (pendingNodes.length > 0) {
        throw new DAGExecutionError(
          `Deadlock detected: nodes ${pendingNodes.map((n) => n.id).join(', ')} are pending but have no ready dependencies`
        );
      }

      break;
    }

    // Execute all ready nodes in parallel (up to concurrency limit)
    const tasks = readyNodes.map((node) =>
      limit(async () => {
        node.status = 'in_progress';

        try {
          node.result = await executor(node);
          node.status = 'completed';
        } catch (error) {
          node.status = 'failed';
          node.result = { error: (error as Error).message };
          throw new DAGExecutionError(`Node "${node.id}" failed: ${(error as Error).message}`);
        }
      })
    );

    await Promise.all(tasks);
  }
}

/**
 * Serialize graph to JSON-compatible format
 */
function serializeGraph(graph: TaskGraph): SerializableTaskGraph {
  return {
    nodes: Array.from(graph.nodes.entries()),
    edges: Array.from(graph.edges.entries()),
  };
}

/**
 * Deserialize graph from JSON-compatible format
 */
function deserializeGraph(data: SerializableTaskGraph): TaskGraph {
  return {
    nodes: new Map(data.nodes),
    edges: new Map(data.edges),
  };
}

/**
 * Persist task graph to .orchestra/state.json
 */
export async function saveState(graph: TaskGraph, orchestraDir = '.orchestra'): Promise<void> {
  const stateFilePath = path.join(process.cwd(), orchestraDir, 'state.json');

  await withFileLock(stateFilePath, async () => {
    const serialized = serializeGraph(graph);
    await fs.mkdir(path.dirname(stateFilePath), { recursive: true });
    await fs.writeFile(stateFilePath, JSON.stringify(serialized, null, 2), 'utf-8');
  });
}

/**
 * Load task graph from .orchestra/state.json
 */
export async function loadState(orchestraDir = '.orchestra'): Promise<TaskGraph> {
  const stateFilePath = path.join(process.cwd(), orchestraDir, 'state.json');

  try {
    await fs.access(stateFilePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      // File doesn't exist, return empty graph
      return createGraph();
    }
    throw error;
  }

  return withFileLock(stateFilePath, async () => {
    const content = await fs.readFile(stateFilePath, 'utf-8');
    if (!content.trim()) {
      // Empty file, return empty graph
      return createGraph();
    }
    const data = JSON.parse(content) as SerializableTaskGraph;
    return deserializeGraph(data);
  });
}
