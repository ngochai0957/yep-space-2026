import fs from 'node:fs/promises';
import path from 'node:path';
import { ERROR_CODES } from '@vacif/contracts';
import { nowIso, sleep } from '@vacif/shared-utils';
import { StorageError } from '../../shared/errors.js';

export interface FileLockOptions {
  locksDir: string;
  timeoutMs?: number;
  retryMs?: number;
  staleMs?: number;
}

/**
 * Combines an in-process FIFO async queue with an OS-level exclusive lockfile (`wx`)
 * to prevent concurrent writes within a process or across accidental multi-process starts.
 */
export class FileLockManager {
  private readonly locksDir: string;
  private readonly timeoutMs: number;
  private readonly retryMs: number;
  private readonly staleMs: number;
  private readonly inProcessChains = new Map<string, Promise<void>>();

  constructor(options: FileLockOptions) {
    this.locksDir = options.locksDir;
    this.timeoutMs = options.timeoutMs ?? 5000;
    this.retryMs = options.retryMs ?? 25;
    this.staleMs = options.staleMs ?? 30_000;
  }

  async ensureDir(): Promise<void> {
    await fs.mkdir(this.locksDir, { recursive: true });
  }

  async withLock<T>(resourceKey: string, task: () => Promise<T>): Promise<T> {
    const safeKey = resourceKey.replace(/[^a-zA-Z0-9._-]/g, '_');
    const previous = this.inProcessChains.get(safeKey) ?? Promise.resolve();

    let releaseQueue!: () => void;
    const currentTurn = new Promise<void>((resolve) => {
      releaseQueue = resolve;
    });

    const tail = previous.then(() => currentTurn);
    this.inProcessChains.set(safeKey, tail);

    await previous;

    try {
      return await this.withOsLockFile(safeKey, task);
    } finally {
      releaseQueue();
      if (this.inProcessChains.get(safeKey) === tail) {
        this.inProcessChains.delete(safeKey);
      }
    }
  }

  private async withOsLockFile<T>(safeKey: string, task: () => Promise<T>): Promise<T> {
    await this.ensureDir();
    const lockPath = path.join(this.locksDir, `${safeKey}.lock`);
    const deadline = Date.now() + this.timeoutMs;
    let acquired = false;

    while (Date.now() <= deadline) {
      try {
        const handle = await fs.open(lockPath, 'wx');
        try {
          await handle.writeFile(
            JSON.stringify({ pid: process.pid, resource: safeKey, acquiredAt: nowIso() }),
            'utf8',
          );
        } finally {
          await handle.close();
        }
        acquired = true;
        break;
      } catch (err) {
        const nodeErr = err as NodeJS.ErrnoException;
        if (nodeErr.code !== 'EEXIST') {
          throw new StorageError(
            `Failed to acquire lock for ${safeKey}: ${nodeErr.message}`,
            ERROR_CODES.STORAGE_LOCK_TIMEOUT,
          );
        }

        // Check if existing lockfile is stale (e.g. process crashed without releasing)
        try {
          const stat = await fs.stat(lockPath);
          if (Date.now() - stat.mtimeMs > this.staleMs) {
            await fs.unlink(lockPath).catch(() => undefined);
            continue;
          }
        } catch {
          // Lock disappeared between EEXIST and stat; retry immediately
          continue;
        }

        await sleep(this.retryMs);
      }
    }

    if (!acquired) {
      throw new StorageError(
        `Timed out waiting for file lock on ${safeKey} after ${this.timeoutMs}ms`,
        ERROR_CODES.STORAGE_LOCK_TIMEOUT,
      );
    }

    try {
      return await task();
    } finally {
      await fs.unlink(lockPath).catch(() => undefined);
    }
  }
}
