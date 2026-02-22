import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import inquirer from 'inquirer';
import type { OrchestratorAdapter } from '../adapters/base.js';
import { logger } from '../utils/logger.js';

export interface TemplateQuestion {
  id: string;
  prompt: string;
  required: boolean;
}

export interface Template {
  name: string;
  description: string;
  questions: TemplateQuestion[];
  content: string;
}

export interface InterrogationAnswers {
  [questionId: string]: string;
}

export interface GeneratedDocuments {
  prd: string;
  tech: string;
  claude: string;
}

export class Interrogator {
  private readonly templatesDir: string;

  constructor(templatesDir?: string) {
    this.templatesDir = templatesDir ?? path.join(process.cwd(), 'templates');
  }

  async loadTemplate(templateName: string): Promise<Template> {
    const templatePath = path.join(this.templatesDir, `${templateName}.md`);

    try {
      const content = await fs.readFile(templatePath, 'utf-8');
      const parsed = matter(content);

      if (!parsed.data.name || !parsed.data.questions) {
        throw new Error('Invalid template format: missing required frontmatter fields');
      }

      return {
        name: parsed.data.name as string,
        description: (parsed.data.description as string) || '',
        questions: parsed.data.questions as TemplateQuestion[],
        content: parsed.content,
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new Error(`Template '${templateName}' not found at ${templatePath}`);
      }
      throw error;
    }
  }

  async listTemplates(): Promise<string[]> {
    try {
      const files = await fs.readdir(this.templatesDir);
      return files.filter((f) => f.endsWith('.md')).map((f) => f.replace('.md', ''));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  async runInterrogation(template: Template): Promise<InterrogationAnswers> {
    logger.info(`Starting interrogation: ${template.name}`);

    const answers: InterrogationAnswers = {};

    for (const question of template.questions) {
      const response = await inquirer.prompt([
        {
          type: 'input',
          name: question.id,
          message: question.prompt,
          validate: (input: string) => {
            if (question.required && !input.trim()) {
              return 'This field is required';
            }
            return true;
          },
        },
      ]);

      answers[question.id] = response[question.id] as string;
    }

    return answers;
  }

  async generateDocuments(
    adapter: OrchestratorAdapter,
    template: Template,
    answers: InterrogationAnswers
  ): Promise<GeneratedDocuments> {
    logger.info('Generating project documents...');

    const answersText = Object.entries(answers)
      .map(([key, value]) => `**${key}**: ${value}`)
      .join('\n');

    const prd = await this.generatePRD(adapter, template, answersText);
    const tech = await this.generateTechDoc(adapter, template, answersText);
    const claude = await this.generateClaudeDoc(adapter, template, answersText);

    return { prd, tech, claude };
  }

  private async generatePRD(
    adapter: OrchestratorAdapter,
    template: Template,
    answersText: string
  ): Promise<string> {
    const systemPrompt = `You are a technical product manager. Generate a clear, concise PRD (Product Requirements Document) based on the interrogation answers provided.

The PRD should include:
- Overview/Objective
- Requirements (functional and non-functional)
- Acceptance Criteria
- Constraints and Out of Scope items
- Success Metrics (if applicable)

Format the document in markdown. Be specific and actionable.`;

    const prompt = `Template: ${template.name}

Interrogation Answers:
${answersText}

Generate a comprehensive PRD based on these answers.`;

    return adapter.complete(prompt, { systemPrompt, maxTokens: 4096 });
  }

  private async generateTechDoc(
    adapter: OrchestratorAdapter,
    template: Template,
    answersText: string
  ): Promise<string> {
    const systemPrompt = `You are a senior software architect. Generate a technical design document based on the interrogation answers provided.

The tech doc should include:
- Architecture Overview
- Technology Stack
- Implementation Phases (if applicable)
- Key Technical Decisions
- Dependencies and Integrations
- Testing Strategy

Format the document in markdown. Be specific about technical approaches and tradeoffs.`;

    const prompt = `Template: ${template.name}

Interrogation Answers:
${answersText}

Generate a comprehensive technical design document based on these answers.`;

    return adapter.complete(prompt, { systemPrompt, maxTokens: 4096 });
  }

  private async generateClaudeDoc(
    adapter: OrchestratorAdapter,
    template: Template,
    answersText: string
  ): Promise<string> {
    const systemPrompt = `You are creating a CLAUDE.md file that provides behavioral instructions for Claude Code when working on this specific project.

The CLAUDE.md should include:
- Project overview and context
- Key architectural constraints and patterns to follow
- Code style and conventions
- Testing requirements
- What to prioritize and what to avoid
- Any project-specific workflows

Format the document in markdown. Be prescriptive and specific to this project.`;

    const prompt = `Template: ${template.name}

Interrogation Answers:
${answersText}

Generate a CLAUDE.md file that will guide Claude Code when working on this project.`;

    return adapter.complete(prompt, { systemPrompt, maxTokens: 4096 });
  }
}

export const createInterrogator = (templatesDir?: string): Interrogator => {
  return new Interrogator(templatesDir);
};
