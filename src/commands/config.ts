import chalk from 'chalk';
import { Command } from 'commander';
import { ConfigManager } from '../core/config.js';
import { logger } from '../utils/logger.js';

export function createConfigCommand(): Command {
  const cmd = new Command('config');
  cmd.description('Manage Orchestra CLI configuration');

  cmd
    .command('set <key> <value>')
    .description('Set a configuration value')
    .action(async (key: string, value: string) => {
      try {
        const configManager = new ConfigManager();

        let parsedValue: unknown = value;

        if (value === 'true') parsedValue = true;
        else if (value === 'false') parsedValue = false;
        else if (!Number.isNaN(Number(value))) parsedValue = Number(value);

        const config = await configManager.load();

        if (!(key in config)) {
          logger.error(`Unknown configuration key: ${key}`);
          logger.info(`Valid keys: ${Object.keys(config).join(', ')}`);
          process.exit(1);
        }

        if (key === 'orch_model') {
          logger.error(
            'Cannot set orch_model directly. Set individual properties like orch_model.provider'
          );
          process.exit(1);
        }

        if (key.includes('.')) {
          const [parentKey, childKey] = key.split('.');
          if (parentKey === 'orch_model') {
            const orchModel = config.orch_model;
            if (childKey in orchModel) {
              (orchModel as Record<string, unknown>)[childKey] = parsedValue;
              await configManager.update({ orch_model: orchModel });
            } else {
              logger.error(`Unknown orch_model property: ${childKey}`);
              process.exit(1);
            }
          }
        } else {
          await configManager.set(key as keyof typeof config, parsedValue as never);
        }

        logger.success(`Configuration updated: ${key} = ${value}`);
      } catch (error) {
        logger.error('Failed to update configuration', error as Error);
        process.exit(1);
      }
    });

  cmd
    .command('get <key>')
    .description('Get a configuration value')
    .action(async (key: string) => {
      try {
        const configManager = new ConfigManager();
        const config = await configManager.load();

        if (key.includes('.')) {
          const [parentKey, childKey] = key.split('.');
          if (parentKey in config) {
            const parent = config[parentKey as keyof typeof config];
            if (typeof parent === 'object' && parent !== null && childKey in parent) {
              const value = (parent as Record<string, unknown>)[childKey];
              console.log(chalk.green(String(value)));
            } else {
              logger.error(`Unknown configuration key: ${key}`);
              process.exit(1);
            }
          } else {
            logger.error(`Unknown configuration key: ${key}`);
            process.exit(1);
          }
        } else if (key in config) {
          const value = config[key as keyof typeof config];
          console.log(chalk.green(JSON.stringify(value, null, 2)));
        } else {
          logger.error(`Unknown configuration key: ${key}`);
          process.exit(1);
        }
      } catch (error) {
        logger.error('Failed to read configuration', error as Error);
        process.exit(1);
      }
    });

  cmd
    .command('list')
    .description('List all configuration values')
    .action(async () => {
      try {
        const configManager = new ConfigManager();
        const config = await configManager.load();

        console.log(chalk.bold('\nOrchestra CLI Configuration:\n'));

        for (const [key, value] of Object.entries(config)) {
          console.log(chalk.blue(`${key}:`));
          if (typeof value === 'object' && value !== null) {
            for (const [subKey, subValue] of Object.entries(value)) {
              console.log(`  ${chalk.gray(subKey)}: ${chalk.green(String(subValue))}`);
            }
          } else {
            console.log(`  ${chalk.green(String(value))}`);
          }
          console.log();
        }
      } catch (error) {
        logger.error('Failed to list configuration', error as Error);
        process.exit(1);
      }
    });

  return cmd;
}
