import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileLock, withFileLock } from '../../src/utils/file-lock.js';

describe('FileLock', () => {
  let tempDir: string;
  let testFilePath: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'orchestra-test-'));
    testFilePath = path.join(tempDir, 'test.lock');
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('should acquire and release lock', async () => {
    const lock = new FileLock(testFilePath);
    await lock.acquire();
    const fileExists = await fs.access(testFilePath).then(
      () => true,
      () => false
    );
    expect(fileExists).toBe(true);
    await lock.releaseLock();
  });

  it('should execute function with lock', async () => {
    let executed = false;
    await withFileLock(testFilePath, async () => {
      executed = true;
      return 'result';
    });
    expect(executed).toBe(true);
  });

  it('should release lock after function execution', async () => {
    await withFileLock(testFilePath, async () => {
      return 'result';
    });

    await withFileLock(testFilePath, async () => {
      return 'second-call';
    });
  });

  it('should release lock even if function throws', async () => {
    await expect(
      withFileLock(testFilePath, async () => {
        throw new Error('test error');
      })
    ).rejects.toThrow('test error');

    await withFileLock(testFilePath, async () => {
      return 'success';
    });
  });

  it('should return function result', async () => {
    const result = await withFileLock(testFilePath, async () => {
      return 'test-result';
    });
    expect(result).toBe('test-result');
  });

  it('should create parent directory if it does not exist', async () => {
    const nestedPath = path.join(tempDir, 'nested', 'dir', 'file.lock');
    const lock = new FileLock(nestedPath);
    await lock.acquire();
    const fileExists = await fs.access(nestedPath).then(
      () => true,
      () => false
    );
    expect(fileExists).toBe(true);
    await lock.releaseLock();
  });
});
