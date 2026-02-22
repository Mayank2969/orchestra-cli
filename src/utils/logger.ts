import chalk from 'chalk';
import ora, { type Ora } from 'ora';

export type LogLevel = 'debug' | 'info' | 'success' | 'warn' | 'error';

export interface LoggerOptions {
  prefix?: string;
  level?: LogLevel;
}

class Logger {
  private prefix: string;
  private minLevel: LogLevel;
  private spinner: Ora | null = null;

  constructor(options: LoggerOptions = {}) {
    this.prefix = options.prefix || 'orchestra';
    this.minLevel = options.level || 'info';
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'success', 'warn', 'error'];
    const minIndex = levels.indexOf(this.minLevel);
    const currentIndex = levels.indexOf(level);
    return currentIndex >= minIndex;
  }

  private formatMessage(message: string, level: LogLevel): string {
    const timestamp = new Date().toISOString();
    const levelStr = level.toUpperCase().padEnd(7);
    return `[${timestamp}] ${this.prefix} ${levelStr} ${message}`;
  }

  debug(message: string): void {
    if (!this.shouldLog('debug')) return;
    console.log(chalk.gray(this.formatMessage(message, 'debug')));
  }

  info(message: string): void {
    if (!this.shouldLog('info')) return;
    console.log(chalk.blue(this.formatMessage(message, 'info')));
  }

  success(message: string): void {
    if (!this.shouldLog('success')) return;
    console.log(chalk.green(`✓ ${message}`));
  }

  warn(message: string): void {
    if (!this.shouldLog('warn')) return;
    console.log(chalk.yellow(`⚠ ${message}`));
  }

  error(message: string, error?: Error): void {
    if (!this.shouldLog('error')) return;
    console.error(chalk.red(`✗ ${message}`));
    if (error?.stack) {
      console.error(chalk.gray(error.stack));
    }
  }

  startSpinner(text: string): Ora {
    if (this.spinner) {
      this.spinner.stop();
    }
    this.spinner = ora(text).start();
    return this.spinner;
  }

  stopSpinner(success: boolean, text?: string): void {
    if (!this.spinner) return;
    if (success) {
      this.spinner.succeed(text);
    } else {
      this.spinner.fail(text);
    }
    this.spinner = null;
  }

  updateSpinner(text: string): void {
    if (this.spinner) {
      this.spinner.text = text;
    }
  }
}

export const createLogger = (options?: LoggerOptions): Logger => {
  return new Logger(options);
};

export const logger = createLogger();
