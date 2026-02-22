/**
 * Complexity Classifier
 *
 * Routes tasks to appropriate model tiers based on complexity heuristics.
 * Simple tasks → Haiku/Flash (fast, cheap)
 * Complex tasks → Sonnet (slower, more capable)
 */

export type TaskComplexity = 'simple' | 'complex';

/**
 * Keywords that indicate complex tasks requiring advanced reasoning
 */
const COMPLEX_KEYWORDS = [
  'implement',
  'refactor',
  'architecture',
  'design',
  'optimize',
  'migrate',
  'integrate',
  'algorithm',
  'performance',
  'security',
  'debug',
  'investigate',
  'analyze',
  'research',
  'system',
  'framework',
  'create command',
  'build',
];

/**
 * Keywords that indicate simple tasks suitable for lightweight models
 */
const SIMPLE_KEYWORDS = [
  'add test',
  'write test',
  'unit test',
  'fix typo',
  'update comment',
  'format',
  'lint',
  'documentation',
  'readme',
  'changelog',
  'config',
  'rename',
  'move file',
  'delete',
  'remove',
];

/**
 * File count threshold - tasks affecting many files are likely complex
 */
const MANY_FILES_THRESHOLD = 5;

/**
 * Patterns that suggest architectural complexity
 */
const ARCHITECTURAL_PATTERNS = [
  /multi[- ]file/i,
  /cross[- ]cutting/i,
  /end[- ]to[- ]end/i,
  /full[- ]stack/i,
  /distributed/i,
  /microservice/i,
  /database schema/i,
  /api design/i,
  /state management/i,
];

/**
 * Classify task complexity based on task description
 *
 * @param task - Task description string
 * @returns 'simple' for lightweight tasks, 'complex' for tasks requiring advanced reasoning
 */
export function classifyTaskComplexity(task: string): TaskComplexity {
  const lowerTask = task.toLowerCase();

  // Check for explicit simple keyword matches
  for (const keyword of SIMPLE_KEYWORDS) {
    if (lowerTask.includes(keyword)) {
      return 'simple';
    }
  }

  // Check for architectural patterns (strong signal for complexity)
  for (const pattern of ARCHITECTURAL_PATTERNS) {
    if (pattern.test(task)) {
      return 'complex';
    }
  }

  // Check for complex keywords
  let complexScore = 0;
  for (const keyword of COMPLEX_KEYWORDS) {
    if (lowerTask.includes(keyword)) {
      complexScore++;
    }
  }

  // If multiple complex keywords found, classify as complex
  if (complexScore >= 2) {
    return 'complex';
  }

  // Single complex keyword is also a strong signal
  if (complexScore >= 1) {
    return 'complex';
  }

  // Check for file count mentions
  const fileCountMatch = lowerTask.match(/(\d+)\s+files?/);
  if (fileCountMatch) {
    const fileCount = Number.parseInt(fileCountMatch[1], 10);
    if (fileCount >= MANY_FILES_THRESHOLD) {
      return 'complex';
    }
  }

  // Check task length as a weak signal
  // Very short tasks (< 20 chars) are likely simple
  if (task.length < 20) {
    return 'simple';
  }

  // Very long tasks (> 200 chars) often indicate complexity
  if (task.length > 200) {
    return 'complex';
  }

  // Default to simple for ambiguous cases
  // This prevents over-using expensive models
  return 'simple';
}

/**
 * Get recommended model tier for a given complexity
 *
 * @param complexity - Task complexity level
 * @returns Recommended model tier
 */
export function getRecommendedModelTier(complexity: TaskComplexity): 'lightweight' | 'advanced' {
  return complexity === 'simple' ? 'lightweight' : 'advanced';
}

/**
 * Batch classify multiple tasks
 *
 * @param tasks - Array of task descriptions
 * @returns Array of complexity classifications
 */
export function classifyBatch(tasks: string[]): TaskComplexity[] {
  return tasks.map(classifyTaskComplexity);
}

/**
 * Get complexity statistics for a batch of tasks
 *
 * @param tasks - Array of task descriptions
 * @returns Statistics object with counts and percentages
 */
export function getComplexityStats(tasks: string[]): {
  total: number;
  simple: number;
  complex: number;
  simplePercentage: number;
  complexPercentage: number;
} {
  const classifications = classifyBatch(tasks);
  const simple = classifications.filter((c) => c === 'simple').length;
  const complex = classifications.filter((c) => c === 'complex').length;
  const total = tasks.length;

  return {
    total,
    simple,
    complex,
    simplePercentage: total > 0 ? (simple / total) * 100 : 0,
    complexPercentage: total > 0 ? (complex / total) * 100 : 0,
  };
}
