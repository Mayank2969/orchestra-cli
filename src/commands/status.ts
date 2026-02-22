import chalk from 'chalk';
import { Command } from 'commander';
import { loadState } from '../core/dag.js';
import type { DAGNode, TaskGraph } from '../core/dag.js';
import { logger } from '../utils/logger.js';

export function createStatusCommand(): Command {
  const cmd = new Command('status');
  cmd.description('Display current DAG state and task execution status');

  cmd.action(async () => {
    try {
      const graph = await loadState();

      if (graph.nodes.size === 0) {
        logger.info('No tasks found in the DAG.');
        logger.info('Run `orch run <task>` to start orchestration.');
        return;
      }

      console.log(chalk.bold('\n📊 Orchestra Task Graph Status\n'));

      // Display summary
      const summary = getGraphSummary(graph);
      console.log(chalk.bold('Summary:'));
      console.log(`  Total Tasks: ${summary.total}`);
      console.log(chalk.green(`  ✓ Completed: ${summary.completed}`));
      console.log(chalk.yellow(`  ⏳ In Progress: ${summary.inProgress}`));
      console.log(chalk.gray(`  ○ Pending: ${summary.pending}`));
      console.log(chalk.red(`  ✗ Failed: ${summary.failed}`));
      console.log('');

      // Display task tree
      console.log(chalk.bold('Task Dependency Tree:\n'));
      displayTaskTree(graph);

      // Display failed tasks if any
      if (summary.failed > 0) {
        console.log(chalk.bold.red('\n⚠️  Failed Tasks:\n'));
        displayFailedTasks(graph);
      }
    } catch (error) {
      logger.error('Failed to load task status', error as Error);
      process.exit(1);
    }
  });

  return cmd;
}

interface GraphSummary {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  failed: number;
}

function getGraphSummary(graph: TaskGraph): GraphSummary {
  const summary: GraphSummary = {
    total: graph.nodes.size,
    completed: 0,
    inProgress: 0,
    pending: 0,
    failed: 0,
  };

  for (const node of graph.nodes.values()) {
    switch (node.status) {
      case 'completed':
        summary.completed++;
        break;
      case 'in_progress':
        summary.inProgress++;
        break;
      case 'pending':
        summary.pending++;
        break;
      case 'failed':
        summary.failed++;
        break;
    }
  }

  return summary;
}

function getStatusSymbol(status: DAGNode['status']): string {
  switch (status) {
    case 'completed':
      return chalk.green('✓');
    case 'in_progress':
      return chalk.yellow('⏳');
    case 'pending':
      return chalk.gray('○');
    case 'failed':
      return chalk.red('✗');
  }
}

function formatNodeLine(node: DAGNode, indent: number): string {
  const symbol = getStatusSymbol(node.status);
  const indentation = '  '.repeat(indent);
  const idText =
    node.status === 'completed'
      ? chalk.green(node.id)
      : node.status === 'in_progress'
        ? chalk.yellow(node.id)
        : node.status === 'failed'
          ? chalk.red(node.id)
          : chalk.gray(node.id);

  const agentText = chalk.cyan(`[${node.agent}]`);
  const taskText = chalk.dim(truncate(node.task, 50));

  return `${indentation}${symbol} ${idText} ${agentText} ${taskText}`;
}

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.substring(0, maxLength - 3)}...`;
}

function displayTaskTree(graph: TaskGraph): void {
  const visited = new Set<string>();

  // Find root nodes (nodes with no dependencies)
  const rootNodes: DAGNode[] = [];
  for (const node of graph.nodes.values()) {
    if (node.dependencies.length === 0) {
      rootNodes.push(node);
    }
  }

  if (rootNodes.length === 0) {
    // No clear roots, display all nodes
    console.log(chalk.yellow('  ⚠️  No root nodes found (circular dependencies?)'));
    console.log('');
    for (const node of graph.nodes.values()) {
      console.log(formatNodeLine(node, 1));
    }
    return;
  }

  // Display tree starting from each root
  for (const root of rootNodes) {
    displayNode(graph, root, 0, visited);
  }

  // Display any orphaned nodes (nodes that were never visited)
  const orphaned: DAGNode[] = [];
  for (const node of graph.nodes.values()) {
    if (!visited.has(node.id)) {
      orphaned.push(node);
    }
  }

  if (orphaned.length > 0) {
    console.log('');
    console.log(chalk.yellow('  ⚠️  Orphaned nodes:'));
    for (const node of orphaned) {
      console.log(formatNodeLine(node, 1));
    }
  }
}

function displayNode(graph: TaskGraph, node: DAGNode, indent: number, visited: Set<string>): void {
  if (visited.has(node.id)) {
    // Already displayed, show reference
    const indentation = '  '.repeat(indent);
    console.log(
      `${indentation}${chalk.dim('↻')} ${chalk.dim(node.id)} ${chalk.dim('(see above)')}`
    );
    return;
  }

  visited.add(node.id);
  console.log(formatNodeLine(node, indent));

  // Display dependent nodes
  const dependents = graph.edges.get(node.id) || [];
  for (const dependentId of dependents) {
    const dependentNode = graph.nodes.get(dependentId);
    if (dependentNode) {
      displayNode(graph, dependentNode, indent + 1, visited);
    }
  }
}

function displayFailedTasks(graph: TaskGraph): void {
  const failedNodes: DAGNode[] = [];
  for (const node of graph.nodes.values()) {
    if (node.status === 'failed') {
      failedNodes.push(node);
    }
  }

  for (const node of failedNodes) {
    console.log(chalk.red(`  ✗ ${node.id}`) + chalk.dim(` [${node.agent}]`));
    console.log(chalk.dim(`    Task: ${node.task}`));

    if (node.result?.error) {
      console.log(chalk.red(`    Error: ${node.result.error}`));
    }

    console.log('');
  }
}
