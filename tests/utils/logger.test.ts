import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLogger } from '../../src/utils/logger.js';

describe('Logger', () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it('should create logger with default options', () => {
    const logger = createLogger();
    logger.info('test message');
    expect(consoleLogSpy).toHaveBeenCalled();
  });

  it('should respect log level filtering', () => {
    const logger = createLogger({ level: 'warn' });
    logger.debug('debug message');
    logger.info('info message');
    expect(consoleLogSpy).not.toHaveBeenCalled();
  });

  it('should log warnings when level is warn or higher', () => {
    const logger = createLogger({ level: 'warn' });
    logger.warn('warning message');
    expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('warning message'));
  });

  it('should log errors with stack traces', () => {
    const logger = createLogger();
    const error = new Error('test error');
    logger.error('error message', error);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(2);
  });

  it('should format success messages with checkmark', () => {
    const logger = createLogger();
    logger.success('success message');
    expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('✓'));
  });

  it('should support custom prefix', () => {
    const logger = createLogger({ prefix: 'custom' });
    logger.info('test');
    expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('custom'));
  });
});
