import fs from 'node:fs/promises';
import path from 'node:path';
import { withFileLock } from '../utils/file-lock.js';
import type { Handoff } from './handoff.js';
import { formatHandoff, parseHandoffFromMarkdown } from './handoff.js';

export type ScratchpadFile = 'status' | 'validation' | 'handoffs' | 'progress';

export class Scratchpad {
  private readonly syncDir: string;

  constructor(projectRoot: string = process.cwd()) {
    this.syncDir = path.join(projectRoot, '.orchestra', 'sync');
  }

  private getFilePath(file: ScratchpadFile): string {
    return path.join(this.syncDir, `${file}.md`);
  }

  async initialize(): Promise<void> {
    await fs.mkdir(this.syncDir, { recursive: true });

    const files: Record<ScratchpadFile, string> = {
      status: `# status.md — Agent Status Table

**Last Updated:** ${new Date().toISOString()}
**Maintained By:** Content Writer Agent

---

## Agent Status

| Agent | Task | Status | Notes |
|---|---|---|---|

`,
      validation: `# validation.md — Validation Log

**Last Updated:** ${new Date().toISOString()}
**Maintained By:** Content Writer Agent

---

## ✅ Validated

## ❌ Failed

## ⏳ Pending Validation

`,
      handoffs: `# handoffs.md — Agent Handoff Queue

**Last Updated:** ${new Date().toISOString()}
**Maintained By:** Content Writer Agent

---

## Active Handoffs

---

## Archive

`,
      progress: `# progress.md — Implementation Progress

**Last Updated:** ${new Date().toISOString()}
**Maintained By:** Progress Agent

---

## Phase 1 — MVP

- [ ] CLI entry point scaffolded
- [ ] orch init command
- [ ] orch run command
- [ ] Agent spawning

## Overall: 0% complete

`,
    };

    for (const [file, content] of Object.entries(files) as [ScratchpadFile, string][]) {
      const filePath = this.getFilePath(file);
      const exists = await fs.access(filePath).then(
        () => true,
        () => false
      );

      if (!exists) {
        await fs.writeFile(filePath, content, 'utf-8');
      }
    }
  }

  async read(file: ScratchpadFile): Promise<string> {
    await this.initialize();
    const filePath = this.getFilePath(file);
    return fs.readFile(filePath, 'utf-8');
  }

  async write(file: ScratchpadFile, content: string): Promise<void> {
    await this.initialize();
    const filePath = this.getFilePath(file);

    await withFileLock(filePath, async () => {
      await fs.writeFile(filePath, content, 'utf-8');
    });
  }

  async append(file: ScratchpadFile, content: string): Promise<void> {
    await this.initialize();
    const filePath = this.getFilePath(file);

    await withFileLock(filePath, async () => {
      await fs.appendFile(filePath, content, 'utf-8');
    });
  }

  async readStatus(): Promise<string> {
    return this.read('status');
  }

  async writeStatus(content: string): Promise<void> {
    return this.write('status', content);
  }

  async readValidation(): Promise<string> {
    return this.read('validation');
  }

  async writeValidation(content: string): Promise<void> {
    return this.write('validation', content);
  }

  async readHandoffs(): Promise<string> {
    return this.read('handoffs');
  }

  async writeHandoffs(content: string): Promise<void> {
    return this.write('handoffs', content);
  }

  async appendHandoff(handoff: Handoff): Promise<void> {
    const formatted = formatHandoff(handoff, true);
    await this.append('handoffs', `\n${formatted}\n`);
  }

  async parseHandoffs(): Promise<Handoff[]> {
    const content = await this.readHandoffs();
    const sections = content.split(/(?=###\s+(?:\[RAW\]\s*)?From:)/);

    const handoffs: Handoff[] = [];
    for (const section of sections) {
      const handoff = parseHandoffFromMarkdown(section);
      if (handoff) {
        handoffs.push(handoff);
      }
    }

    return handoffs;
  }

  async readProgress(): Promise<string> {
    return this.read('progress');
  }

  async writeProgress(content: string): Promise<void> {
    return this.write('progress', content);
  }

  async updateLastModified(file: ScratchpadFile): Promise<void> {
    const content = await this.read(file);
    const updated = content.replace(
      /\*\*Last Updated:\*\* .+/,
      `**Last Updated:** ${new Date().toISOString()}`
    );
    await this.write(file, updated);
  }
}

export const createScratchpad = (projectRoot?: string): Scratchpad => {
  return new Scratchpad(projectRoot);
};
