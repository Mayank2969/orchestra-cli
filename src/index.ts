#!/usr/bin/env node

import { Command } from 'commander';
import { createConfigCommand } from './commands/config.js';
import { createInitCommand } from './commands/init.js';
import { createRunCommand } from './commands/run.js';
import { createStatusCommand } from './commands/status.js';

const program = new Command();

program
  .name('orch')
  .description('Orchestra CLI - Local orchestration layer for Claude Code')
  .version('0.1.0');

program.addCommand(createInitCommand());
program.addCommand(createRunCommand());
program.addCommand(createConfigCommand());
program.addCommand(createStatusCommand());

program.parse();
