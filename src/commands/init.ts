import fs from 'node:fs/promises';
import path from 'node:path';
import { Command } from 'commander';
import inquirer from 'inquirer';
import { createAdapter } from '../adapters/factory.js';
import { ConfigManager, DEFAULT_CONFIG } from '../core/config.js';
import { createInterrogator } from '../core/interrogator.js';
import { logger } from '../utils/logger.js';

export function createInitCommand(): Command {
  const cmd = new Command('init');
  cmd.description('Initialize Orchestra in the current project');

  cmd.action(async () => {
    const projectRoot = process.cwd();
    const orchestraDir = path.join(projectRoot, '.orchestra');
    const configManager = new ConfigManager(projectRoot);

    try {
      const exists = await fs
        .access(orchestraDir)
        .then(() => true)
        .catch(() => false);

      if (exists) {
        const { proceed } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'proceed',
            message: '.orchestra directory already exists. Do you want to reset it?',
            default: false,
          },
        ]);

        if (!proceed) {
          logger.info('Initialization cancelled.');
          return;
        }

        await fs.rm(orchestraDir, { recursive: true, force: true });
      }

      logger.info('Initializing Orchestra...');

      const { templateChoice } = await inquirer.prompt([
        {
          type: 'list',
          name: 'templateChoice',
          message: 'Select an interrogation template:',
          choices: ['default', 'feature', 'bug-fix', 'refactor', 'custom'],
        },
      ]);

      let templateName = templateChoice;

      if (templateChoice === 'custom') {
        const { customPath } = await inquirer.prompt([
          {
            type: 'input',
            name: 'customPath',
            message: 'Enter the path to your custom template:',
            validate: (input: string) => {
              if (!input.trim()) return 'Path is required';
              return true;
            },
          },
        ]);
        templateName = customPath;
      }

      const moduleDir = path.dirname(new URL(import.meta.url).pathname);
      const templatesDir = path.join(moduleDir, '../templates');
      const interrogator = createInterrogator(templatesDir);

      let template: Awaited<ReturnType<typeof interrogator.loadTemplate>>;
      try {
        template = await interrogator.loadTemplate(templateName);
      } catch (error) {
        logger.error(`Failed to load template: ${templateName}`, error as Error);
        process.exit(1);
      }

      const answers = await interrogator.runInterrogation(template);

      const { provider, apiKeyInput } = await inquirer.prompt([
        {
          type: 'list',
          name: 'provider',
          message: 'Select LLM provider for orchestration:',
          choices: ['anthropic', 'openai', 'gemini', 'ollama'],
          default: 'anthropic',
        },
        {
          type: 'input',
          name: 'apiKeyInput',
          message: (answers: { provider: string }) =>
            `API key env var name OR paste your key directly (e.g. ${{
              anthropic: 'ANTHROPIC_API_KEY',
              openai: 'OPENAI_API_KEY',
              gemini: 'GOOGLE_API_KEY',
              ollama: 'NOT_REQUIRED',
            }[answers.provider] || 'API_KEY'}):`,
          default: (answers: { provider: string }) => {
            const defaults: Record<string, string> = {
              anthropic: 'ANTHROPIC_API_KEY',
              openai: 'OPENAI_API_KEY',
              gemini: 'GOOGLE_API_KEY',
              ollama: 'NOT_REQUIRED',
            };
            return defaults[answers.provider] || 'API_KEY';
          },
          when: (answers: { provider: string }) => answers.provider !== 'ollama',
        },
      ]);

      // Detect if user pasted a raw API key (not a valid env var name like UPPER_CASE)
      const isEnvVarName = /^[A-Z][A-Z0-9_]*$/.test(apiKeyInput || '');
      const defaultEnvVars: Record<string, string> = {
        anthropic: 'ANTHROPIC_API_KEY',
        openai: 'OPENAI_API_KEY',
        gemini: 'GOOGLE_API_KEY',
      };
      let apiKeyEnv = apiKeyInput || defaultEnvVars[provider] || 'API_KEY';

      if (apiKeyInput && !isEnvVarName && provider !== 'ollama') {
        // User pasted a raw key — inject it into process.env under the default var name
        apiKeyEnv = defaultEnvVars[provider] || 'API_KEY';
        process.env[apiKeyEnv] = apiKeyInput;
        logger.info(`  ↳ Key injected as ${apiKeyEnv} for this session.`);
        logger.warn('  ↳ Tip: export it permanently with: export ' + apiKeyEnv + '=<your-key>');
      }


      const { model } = await inquirer.prompt([
        {
          type: 'input',
          name: 'model',
          message: 'Model ID:',
          default: () => {
            const defaults: Record<string, string> = {
              anthropic: 'claude-3-5-haiku-20241022',
              openai: 'gpt-4o-mini',
              gemini: 'gemini-2.0-flash-exp',
              ollama: 'llama3.2',
            };
            return defaults[provider] || 'default-model';
          },
        },
      ]);

      const config = {
        ...DEFAULT_CONFIG,
        orch_model: {
          provider,
          model,
          api_key_env: apiKeyEnv || 'NOT_REQUIRED',
        },
        template: templateName,
      };

      await fs.mkdir(orchestraDir, { recursive: true });
      await configManager.save(config);

      logger.success('Configuration saved!');
      logger.info('Generating project documents...');

      const _spinner = logger.startSpinner('Generating PRD, tech.md, and CLAUDE.md...');

      try {
        const adapter = createAdapter(config.orch_model);
        const docs = await interrogator.generateDocuments(adapter, template, answers);

        await fs.writeFile(path.join(projectRoot, 'PRD.md'), docs.prd, 'utf-8');
        await fs.writeFile(path.join(projectRoot, 'tech.md'), docs.tech, 'utf-8');
        await fs.writeFile(path.join(projectRoot, 'CLAUDE.md'), docs.claude, 'utf-8');

        logger.stopSpinner(true, 'Project documents generated!');
      } catch (error) {
        logger.stopSpinner(false, 'Failed to generate documents');
        logger.error('Document generation failed', error as Error);
        process.exit(1);
      }

      await fs.mkdir(path.join(orchestraDir, 'logs'), { recursive: true });
      await fs.mkdir(path.join(orchestraDir, 'skills'), { recursive: true });
      await fs.mkdir(path.join(orchestraDir, 'sync'), { recursive: true });

      await fs.writeFile(path.join(orchestraDir, 'blackboard.md'), '# Blackboard\n\n', 'utf-8');
      await fs.writeFile(
        path.join(orchestraDir, 'state.json'),
        JSON.stringify({ tasks: [], agents: [] }, null, 2),
        'utf-8'
      );

      await fs.writeFile(
        path.join(orchestraDir, 'sync', 'status.md'),
        '# Agent Status\n\n',
        'utf-8'
      );
      await fs.writeFile(
        path.join(orchestraDir, 'sync', 'validation.md'),
        '# Validation Log\n\n',
        'utf-8'
      );
      await fs.writeFile(path.join(orchestraDir, 'sync', 'handoffs.md'), '# Handoffs\n\n', 'utf-8');
      await fs.writeFile(path.join(orchestraDir, 'sync', 'progress.md'), '# Progress\n\n', 'utf-8');

      logger.success('\nOrchestra initialization complete!');
      logger.info('\nNext steps:');
      logger.info('  1. Review generated PRD.md, tech.md, and CLAUDE.md');
      logger.info('  2. Run `orch run <task>` to execute a task');
      logger.info('  3. Check `.orchestra/` for state and logs');
    } catch (error) {
      logger.error('Initialization failed', error as Error);
      process.exit(1);
    }
  });

  return cmd;
}
