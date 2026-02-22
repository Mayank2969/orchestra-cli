import { z } from 'zod';

export const HandoffStatusSchema = z.enum(['pending', 'in_progress', 'completed', 'failed']);

export type HandoffStatus = z.infer<typeof HandoffStatusSchema>;

export const HandoffSchema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  task: z.string(),
  briefing: z.string(),
  filesChanged: z.array(z.string()).optional(),
  blockers: z.string().optional(),
  status: HandoffStatusSchema.default('pending'),
  createdAt: z.string(),
  completedAt: z.string().optional(),
});

export type Handoff = z.infer<typeof HandoffSchema>;

export interface RawHandoff {
  from: string;
  to: string;
  task: string;
  briefing: string;
  filesChanged?: string[];
  blockers?: string;
}

export function createHandoff(raw: RawHandoff): Handoff {
  return {
    id: `handoff-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    from: raw.from,
    to: raw.to,
    task: raw.task,
    briefing: raw.briefing,
    filesChanged: raw.filesChanged,
    blockers: raw.blockers,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
}

export function formatHandoff(handoff: Handoff, includeRaw = false): string {
  const prefix = includeRaw ? '[RAW] ' : '';
  const status = handoff.status !== 'pending' ? ` [${handoff.status.toUpperCase()}]` : '';

  let formatted = `${prefix}### From: ${handoff.from} → ${handoff.to}${status}\n`;
  formatted += `**Task:** ${handoff.task}\n`;
  formatted += `**Briefing:** ${handoff.briefing}\n`;

  if (handoff.filesChanged && handoff.filesChanged.length > 0) {
    formatted += `**Files changed:** ${handoff.filesChanged.join(', ')}\n`;
  }

  if (handoff.blockers) {
    formatted += `**Blockers:** ${handoff.blockers}\n`;
  }

  formatted += `**Created:** ${handoff.createdAt}\n`;

  if (handoff.completedAt) {
    formatted += `**Completed:** ${handoff.completedAt}\n`;
  }

  return formatted;
}

export function parseHandoffFromMarkdown(markdown: string): Handoff | null {
  const fromToMatch = markdown.match(
    /###\s*(?:\[RAW\]\s*)?From:\s*([^→]+)\s*→\s*([^\n\[]+)(?:\s*\[([^\]]+)\])?/
  );
  if (!fromToMatch) return null;

  const taskMatch = markdown.match(/\*\*Task:\*\*\s*(.+)/);
  const briefingMatch = markdown.match(/\*\*Briefing:\*\*\s*(.+)/);
  const filesMatch = markdown.match(/\*\*Files changed:\*\*\s*(.+)/);
  const blockersMatch = markdown.match(/\*\*Blockers:\*\*\s*(.+)/);
  const createdMatch = markdown.match(/\*\*Created:\*\*\s*(.+)/);
  const completedMatch = markdown.match(/\*\*Completed:\*\*\s*(.+)/);

  if (!taskMatch || !briefingMatch) return null;

  const status = fromToMatch[3]?.toLowerCase() as HandoffStatus | undefined;

  return {
    id: `parsed-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    from: fromToMatch[1].trim(),
    to: fromToMatch[2].trim(),
    task: taskMatch[1].trim(),
    briefing: briefingMatch[1].trim(),
    filesChanged: filesMatch ? filesMatch[1].split(',').map((f) => f.trim()) : undefined,
    blockers: blockersMatch ? blockersMatch[1].trim() : undefined,
    status: status && HandoffStatusSchema.safeParse(status).success ? status : 'pending',
    createdAt: createdMatch ? createdMatch[1].trim() : new Date().toISOString(),
    completedAt: completedMatch ? completedMatch[1].trim() : undefined,
  };
}
