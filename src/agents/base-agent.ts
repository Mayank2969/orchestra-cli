import type { OrchestratorAdapter } from '../adapters/base.js';
import { Blackboard, type FactCategory } from '../memory/blackboard.js';
import { Scratchpad, type ScratchpadFile } from '../sync/scratchpad.js';

export interface AgentTask {
  id: string;
  description: string;
  context?: string;
  filesInScope?: string[];
}

export interface AgentResult {
  success: boolean;
  output: string;
  filesChanged?: string[];
  error?: string;
}

export abstract class OrchestraAgent {
  abstract readonly name: string;
  abstract readonly systemPrompt: string;

  protected readonly adapter: OrchestratorAdapter;
  protected readonly blackboard: Blackboard;
  protected readonly scratchpad: Scratchpad;
  protected readonly projectRoot: string;

  constructor(adapter: OrchestratorAdapter, projectRoot: string = process.cwd()) {
    this.adapter = adapter;
    this.projectRoot = projectRoot;
    this.blackboard = new Blackboard(projectRoot);
    this.scratchpad = new Scratchpad(projectRoot);
  }

  abstract handleTask(task: AgentTask): Promise<AgentResult>;

  protected async writeScratchpad(file: ScratchpadFile, content: string): Promise<void> {
    await this.scratchpad.write(file, content);
    await this.scratchpad.updateLastModified(file);
  }

  protected async appendScratchpad(file: ScratchpadFile, content: string): Promise<void> {
    await this.scratchpad.append(file, content);
    await this.scratchpad.updateLastModified(file);
  }

  protected async readScratchpad(file: ScratchpadFile): Promise<string> {
    return this.scratchpad.read(file);
  }

  protected async readBlackboard(): Promise<string[]> {
    const facts = await this.blackboard.readAllFacts();
    return facts.map((fact) => `[${fact.agent}] [${fact.timestamp}] ${fact.text}`);
  }

  protected async searchBlackboard(query: string, topK = 3): Promise<string[]> {
    return this.blackboard.searchFacts(query, topK);
  }

  protected async postFact(fact: string, category: FactCategory = 'declarative'): Promise<void> {
    await this.blackboard.postFact(this.name, fact, category);
  }

  protected async complete(
    prompt: string,
    options?: { maxTokens?: number; temperature?: number }
  ): Promise<string> {
    return this.adapter.complete(prompt, {
      ...options,
      systemPrompt: this.systemPrompt,
    });
  }

  protected async *stream(
    prompt: string,
    options?: { maxTokens?: number; temperature?: number }
  ): AsyncIterable<string> {
    yield* this.adapter.stream(prompt, {
      ...options,
      systemPrompt: this.systemPrompt,
    });
  }

  protected async executeWithContext(task: AgentTask): Promise<string> {
    let prompt = `Task: ${task.description}\n\n`;

    if (task.context) {
      prompt += `Context:\n${task.context}\n\n`;
    }

    if (task.filesInScope && task.filesInScope.length > 0) {
      prompt += `Files in scope:\n${task.filesInScope.map((f) => `- ${f}`).join('\n')}\n\n`;
    }

    const relevantFacts = await this.searchBlackboard(task.description);
    if (relevantFacts.length > 0) {
      prompt += `Relevant facts from blackboard:\n${relevantFacts.map((f) => `- ${f}`).join('\n')}\n\n`;
    }

    prompt += 'Proceed with the task:';

    return this.complete(prompt);
  }

  toString(): string {
    return `OrchestraAgent(${this.name})`;
  }
}
