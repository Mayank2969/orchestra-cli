import fs from 'node:fs/promises';
import path from 'node:path';
import { Command } from 'commander';
import { createChatbotGuard } from '../core/chatbot-guard.js';
import { ConfigManager } from '../core/config.js';
import { logger } from '../utils/logger.js';

export function createRunCommand(): Command {
  const cmd = new Command('run');
  cmd.description('Run a task with Orchestra');
  cmd.argument('[task]', 'Task description or prompt');

  cmd.action(async (task?: string) => {
    const projectRoot = process.cwd();

    try {
      const prdPath = path.join(projectRoot, 'PRD.md');
      const techPath = path.join(projectRoot, 'tech.md');
      const claudePath = path.join(projectRoot, 'CLAUDE.md');

      const missingDocs: string[] = [];

      const prdExists = await fs.access(prdPath).then(
        () => true,
        () => false
      );
      if (!prdExists) missingDocs.push('PRD.md');

      const techExists = await fs.access(techPath).then(
        () => true,
        () => false
      );
      if (!techExists) missingDocs.push('tech.md');

      const claudeExists = await fs.access(claudePath).then(
        () => true,
        () => false
      );
      if (!claudeExists) missingDocs.push('CLAUDE.md');

      if (missingDocs.length > 0) {
        logger.error(`✗ Missing required documents: ${missingDocs.join(', ')}`);
        logger.info('  Run `orch init` to complete the interrogation phase first.');
        process.exit(1);
      }

      const prdContent = await fs.readFile(prdPath, 'utf-8');
      const techContent = await fs.readFile(techPath, 'utf-8');
      const claudeContent = await fs.readFile(claudePath, 'utf-8');

      if (!prdContent.trim() || !techContent.trim() || !claudeContent.trim()) {
        logger.error('✗ Required documents exist but are empty');
        logger.info('  Run `orch init` to regenerate documents.');
        process.exit(1);
      }

      if (!task) {
        logger.warn('No task provided.');
        logger.info('Usage: orch run <task>');
        logger.info('Example: orch run "Implement user authentication API"');
        process.exit(1);
      }

      const configManager = new ConfigManager(projectRoot);
      const config = await configManager.load();

      const guard = createChatbotGuard(config.chatbot_guard);
      const result = guard.detect(task);

      if (guard.shouldBlock(result)) {
        console.log(guard.getBlockMessage());
        logger.info(`\nConfidence: ${(result.confidence * 100).toFixed(0)}%`);
        logger.info(`Reasons:\n  - ${result.reasons.join('\n  - ')}`);
        process.exit(1);
      }

      if (guard.shouldWarn(result)) {
        console.log(guard.getWarningMessage());
        logger.info(`\nConfidence: ${(result.confidence * 100).toFixed(0)}%`);
        logger.info(`Reasons:\n  - ${result.reasons.join('\n  - ')}`);
        logger.warn('\nProceeding anyway (warn mode)...\n');
      }

      logger.info(`Task received: ${task}`);
      logger.success('Gate check passed!');

      logger.info('\n[MVP] Task intake complete.');
      logger.info('Full task execution (DAG, agents) will be implemented in Phase 2-3.');
      logger.info('\nTask would be processed with:');
      logger.info(`  - Provider: ${config.orch_model.provider}`);
      logger.info(`  - Model: ${config.orch_model.model}`);
      logger.info(`  - Chatbot Guard: ${config.chatbot_guard}`);
      logger.info(`  - Max Parallel Agents: ${config.max_parallel_agents}`);
    } catch (error) {
      logger.error('Failed to run task', error as Error);
      process.exit(1);
    }
  });

  return cmd;
}
