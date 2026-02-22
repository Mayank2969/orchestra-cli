import fs from 'node:fs/promises';
import path from 'node:path';
import { withFileLock } from '../utils/file-lock.js';

export type FactCategory = 'episodic' | 'declarative';

export interface Fact {
  agent: string;
  timestamp: string;
  category: FactCategory;
  text: string;
}

export class Blackboard {
  private readonly blackboardPath: string;

  constructor(projectRoot: string = process.cwd()) {
    this.blackboardPath = path.join(projectRoot, '.orchestra', 'blackboard.md');
  }

  async initialize(): Promise<void> {
    const dir = path.dirname(this.blackboardPath);
    await fs.mkdir(dir, { recursive: true });

    const exists = await fs.access(this.blackboardPath).then(
      () => true,
      () => false
    );

    if (!exists) {
      const initialContent = `# blackboard.md — Declarative Memory

**Purpose:** Shared project facts (session-scoped)
**Format:** Append-only COALA-structured facts
**Sync:** memory-specialist agent syncs to Graphiti after milestones

---

## Facts

`;
      await fs.writeFile(this.blackboardPath, initialContent, 'utf-8');
    }
  }

  async postFact(
    agent: string,
    fact: string,
    category: FactCategory = 'declarative'
  ): Promise<void> {
    await this.initialize();

    const timestamp = new Date().toISOString();
    const factLine = `- [${agent}] [${timestamp}] [${category}] ${fact}\n`;

    await withFileLock(this.blackboardPath, async () => {
      await fs.appendFile(this.blackboardPath, factLine, 'utf-8');
    });
  }

  async readAllFacts(): Promise<Fact[]> {
    await this.initialize();

    const content = await fs.readFile(this.blackboardPath, 'utf-8');
    const lines = content.split('\n');
    const facts: Fact[] = [];

    for (const line of lines) {
      const match = line.match(/^- \[([^\]]+)\] \[([^\]]+)\] \[([^\]]+)\] (.+)$/);
      if (match) {
        facts.push({
          agent: match[1],
          timestamp: match[2],
          category: match[3] as FactCategory,
          text: match[4],
        });
      }
    }

    return facts;
  }

  async searchFacts(query: string, topK = 3): Promise<string[]> {
    const facts = await this.readAllFacts();

    if (facts.length === 0) {
      return [];
    }

    const queryTokens = this.tokenize(query.toLowerCase());

    const scoredFacts = facts.map((fact) => {
      const factText = fact.text.toLowerCase();
      const factTokens = this.tokenize(factText);
      const score = this.computeSimilarity(queryTokens, factTokens);

      return { fact, score };
    });

    scoredFacts.sort((a, b) => b.score - a.score);

    return scoredFacts
      .slice(0, topK)
      .filter(({ score }) => score > 0)
      .map(({ fact }) => fact.text);
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length > 0);
  }

  private computeSimilarity(queryTokens: string[], factTokens: string[]): number {
    if (queryTokens.length === 0 || factTokens.length === 0) {
      return 0;
    }

    const querySet = new Set(queryTokens);
    const factSet = new Set(factTokens);

    const intersection = new Set([...querySet].filter((token) => factSet.has(token)));

    const union = new Set([...querySet, ...factSet]);

    return intersection.size / union.size;
  }
}

export const createBlackboard = (projectRoot?: string): Blackboard => {
  return new Blackboard(projectRoot);
};
