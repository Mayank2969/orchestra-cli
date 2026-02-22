export type ChatbotGuardMode = 'strict' | 'warn' | 'off';

export interface GuardResult {
  isChatbot: boolean;
  confidence: number;
  reasons: string[];
}

const ACTION_VERBS = [
  'implement',
  'build',
  'create',
  'fix',
  'refactor',
  'update',
  'add',
  'remove',
  'test',
  'deploy',
  'migrate',
  'optimize',
];

const TECH_TERMS = [
  'api',
  'database',
  'component',
  'function',
  'class',
  'module',
  'service',
  'endpoint',
  'schema',
  'model',
  'controller',
  'route',
];

const CONVERSATIONAL_KEYWORDS = [
  'how do i',
  'can you',
  'what is',
  'tell me',
  'explain',
  'show me',
  'help me',
  'could you',
  'would you',
];

export class ChatbotGuard {
  private readonly mode: ChatbotGuardMode;

  constructor(mode: ChatbotGuardMode = 'warn') {
    this.mode = mode;
  }

  detect(input: string, sessionHistory: string[] = []): GuardResult {
    if (this.mode === 'off') {
      return { isChatbot: false, confidence: 0, reasons: [] };
    }

    const reasons: string[] = [];
    let score = 0;

    const normalizedInput = input.toLowerCase().trim();
    const wordCount = input.trim().split(/\s+/).length;

    if (wordCount < 10) {
      const hasActionVerb = ACTION_VERBS.some((v) => normalizedInput.includes(v));
      const hasTechTerm = TECH_TERMS.some((t) => normalizedInput.includes(t));

      if (!hasActionVerb && !hasTechTerm) {
        score += 40;
        reasons.push('Input is short and lacks action verbs or technical terms');
      } else if (wordCount < 5) {
        score += 20;
        reasons.push('Input is very short without sufficient context');
      }
    }

    const isQuestion = input.trimEnd().endsWith('?');
    const hasConversationalKeyword = CONVERSATIONAL_KEYWORDS.some((k) =>
      normalizedInput.includes(k)
    );

    if (isQuestion && hasConversationalKeyword) {
      score += 50;
      reasons.push('Input is a conversational question');
    }

    if (sessionHistory.length >= 2) {
      const recentAgentActivity = sessionHistory
        .slice(-3)
        .some((entry) => entry.includes('AGENT_SPAWNED') || entry.includes('TASK_CREATED'));

      if (!recentAgentActivity) {
        score += 20;
        reasons.push('No recent agent activity detected');
      }
    }

    const hasVagueLanguage = /\b(stuff|things|something|somehow|maybe|probably)\b/i.test(input);
    if (hasVagueLanguage && wordCount < 30) {
      score += 30;
      reasons.push('Contains vague language without specifics');
    }

    const isChatbot = score >= 50;
    const confidence = Math.min(score / 100, 1);

    return { isChatbot, confidence, reasons };
  }

  shouldBlock(result: GuardResult): boolean {
    return this.mode === 'strict' && result.isChatbot;
  }

  shouldWarn(result: GuardResult): boolean {
    return this.mode === 'warn' && result.isChatbot;
  }

  getWarningMessage(): string {
    return `⚠️  Orchestra-CLI is an agentic task orchestrator, not a chatbot.

Please describe a concrete task using the Discovery Phase format:
  → Objective: What do you want to build/fix?
  → Constraints: Time, stack, breaking changes?
  → Acceptance: How will you know it's done?

Run 'orch run' with a structured task description to proceed.`;
  }

  getBlockMessage(): string {
    return `✗ Orchestra-CLI is an agentic task orchestrator, not a chatbot.

This input appears to be a conversational query rather than a task description.

Please provide a structured task description with:
  - Clear objective
  - Technical constraints
  - Acceptance criteria

Run 'orch init' to start the Discovery Phase, or use 'orch run <task>' with a concrete task.`;
  }
}

export const createChatbotGuard = (mode: ChatbotGuardMode = 'warn'): ChatbotGuard => {
  return new ChatbotGuard(mode);
};
