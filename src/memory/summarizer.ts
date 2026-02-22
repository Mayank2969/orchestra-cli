import type { OrchestratorAdapter } from '../adapters/base.js';

export interface SummarizerOptions {
  maxTokens?: number;
  temperature?: number;
}

export class Summarizer {
  private readonly adapter: OrchestratorAdapter;

  constructor(adapter: OrchestratorAdapter) {
    this.adapter = adapter;
  }

  async summarize(content: string, options?: SummarizerOptions): Promise<string> {
    const maxTokens = options?.maxTokens ?? 500;
    const temperature = options?.temperature ?? 0.3;

    const systemPrompt = `You are a technical summarizer for an agentic orchestration system.

Your task:
1. Extract the key decisions, actions, and outcomes from the provided agent output
2. Focus on what was done, not how it was done
3. Use bullet points for clarity
4. Keep the summary under ${maxTokens / 4} words
5. Preserve technical details (file paths, function names, error messages)

Format:
- Decision: [what was decided]
- Action: [what was implemented]
- Outcome: [results, tests, blockers]
- Next: [what needs to happen next]`;

    const prompt = `Summarize the following agent output:\n\n${content}\n\nSummary:`;

    const summary = await this.adapter.complete(prompt, {
      maxTokens,
      temperature,
      systemPrompt,
    });

    return summary.trim();
  }

  async summarizeFacts(facts: string[], query: string): Promise<string> {
    if (facts.length === 0) {
      return 'No relevant facts found.';
    }

    const systemPrompt = `You are synthesizing project facts for an agent briefing.

Your task:
1. Read the facts provided
2. Extract information relevant to the query
3. Present as a concise briefing (2-4 sentences)
4. Do not invent information not present in the facts`;

    const factsText = facts.map((fact, i) => `${i + 1}. ${fact}`).join('\n');
    const prompt = `Query: ${query}\n\nRelevant facts:\n${factsText}\n\nBriefing:`;

    const briefing = await this.adapter.complete(prompt, {
      maxTokens: 300,
      temperature: 0.2,
      systemPrompt,
    });

    return briefing.trim();
  }
}

export const createSummarizer = (adapter: OrchestratorAdapter): Summarizer => {
  return new Summarizer(adapter);
};
