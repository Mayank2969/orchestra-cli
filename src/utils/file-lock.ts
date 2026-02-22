import fs from 'node:fs/promises';
import path from 'node:path';
import lockfile from 'proper-lockfile';

export interface LockOptions {
  retries?: number;
  stale?: number;
  update?: number;
}

export class FileLock {
  private readonly filePath: string;
  private readonly lockOptions: LockOptions;
  private release: (() => Promise<void>) | null = null;

  constructor(filePath: string, options: LockOptions = {}) {
    this.filePath = filePath;
    this.lockOptions = {
      retries: options.retries ?? 10,
      stale: options.stale ?? 30000,
      update: options.update ?? 2000,
    };
  }

  async acquire(): Promise<void> {
    try {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      const fileExists = await fs.access(this.filePath).then(
        () => true,
        () => false
      );
      if (!fileExists) {
        await fs.writeFile(this.filePath, '', 'utf-8');
      }
      this.release = await lockfile.lock(this.filePath, this.lockOptions);
    } catch (error) {
      throw new Error(`Failed to acquire lock for ${this.filePath}: ${(error as Error).message}`);
    }
  }

  async releaseLock(): Promise<void> {
    if (this.release) {
      await this.release();
      this.release = null;
    }
  }

  async withLock<T>(fn: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await fn();
    } finally {
      await this.releaseLock();
    }
  }
}

export async function withFileLock<T>(
  filePath: string,
  fn: () => Promise<T>,
  options?: LockOptions
): Promise<T> {
  const lock = new FileLock(filePath, options);
  return lock.withLock(fn);
}
