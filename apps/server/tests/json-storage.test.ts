import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { StorageManager } from '../src/infrastructure/json-storage/storage-manager.js';

const counterSchema = z.object({
  count: z.number().int().nonnegative(),
  items: z.array(z.string()),
});

type CounterDoc = z.infer<typeof counterSchema>;

describe('JSON Storage Layer', () => {
  let tempRoot: string;
  let storage: StorageManager;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-storage-test-'));
    storage = new StorageManager({ rootDir: tempRoot });
    await storage.initialize();
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  it('creates initial envelope on first read and increments dataVersion on writes', async () => {
    const repo = storage.createRepository<CounterDoc>({
      fileName: 'counter.json',
      schemaVersion: 1,
      dataSchema: counterSchema,
      initialDataFactory: () => ({ count: 0, items: [] }),
    });

    const initial = await repo.read();
    expect(initial.schemaVersion).toBe(1);
    expect(initial.dataVersion).toBe(0);
    expect(initial.data).toEqual({ count: 0, items: [] });

    const updated = await repo.write({ count: 1, items: ['alpha'] });
    expect(updated.dataVersion).toBe(1);
    expect(updated.data).toEqual({ count: 1, items: ['alpha'] });

    const reloaded = await repo.read();
    expect(reloaded.dataVersion).toBe(1);
    expect(reloaded.data).toEqual({ count: 1, items: ['alpha'] });
  });

  it('serializes concurrent updates without lost updates', async () => {
    const repo = storage.createRepository<CounterDoc>({
      fileName: 'concurrent.json',
      schemaVersion: 1,
      dataSchema: counterSchema,
      initialDataFactory: () => ({ count: 0, items: [] }),
    });

    await repo.read();

    const totalWorkers = 15;
    await Promise.all(
      Array.from({ length: totalWorkers }, (_, idx) =>
        repo.update((current) => ({
          count: current.count + 1,
          items: [...current.items, `worker-${idx}`],
        })),
      ),
    );

    const finalDoc = await repo.read();
    expect(finalDoc.data.count).toBe(totalWorkers);
    expect(finalDoc.data.items).toHaveLength(totalWorkers);
    expect(finalDoc.dataVersion).toBe(totalWorkers);

    // No pending journal entries left after clean commits
    const pending = await storage.journal.getPendingEntries();
    expect(pending).toHaveLength(0);
  });

  it('rejects invalid data before touching the persisted file', async () => {
    const repo = storage.createRepository<CounterDoc>({
      fileName: 'validated.json',
      schemaVersion: 1,
      dataSchema: counterSchema,
      initialDataFactory: () => ({ count: 5, items: ['ok'] }),
    });

    await repo.read();

    await expect(
      repo.write({ count: -10, items: ['bad'] }),
    ).rejects.toThrow(/Pre-write validation failed/);

    const intact = await repo.read();
    expect(intact.data.count).toBe(5);
    expect(intact.dataVersion).toBe(0);
  });

  it('creates verifiable backup files in backups directory', async () => {
    const repo = storage.createRepository<CounterDoc>({
      fileName: 'backup-test.json',
      schemaVersion: 1,
      dataSchema: counterSchema,
      initialDataFactory: () => ({ count: 2, items: ['hero'] }),
    });

    await repo.write({ count: 3, items: ['hero', 'nova'] });
    const backupPath = await repo.backup('unit-test');
    const rawBackup = await fs.readFile(backupPath, 'utf8');
    const parsed = JSON.parse(rawBackup) as { data: CounterDoc; dataVersion: number };

    expect(parsed.dataVersion).toBe(1);
    expect(parsed.data.count).toBe(3);
  });

  it('recovers orphaned pending transactions on startup', async () => {
    const orphanTemp = 'orphan.json.tmp_test.tmp';
    await fs.writeFile(path.join(storage.dataDir, orphanTemp), '{"partial":', 'utf8');
    await storage.journal.begin('orphan.json', orphanTemp);

    const pendingBefore = await storage.journal.getPendingEntries();
    expect(pendingBefore).toHaveLength(1);

    const recovery = await storage.initialize();
    expect(recovery.pendingRecovered).toBe(1);
    expect(recovery.cleanedTempFiles).toContain(orphanTemp);

    const pendingAfter = await storage.journal.getPendingEntries();
    expect(pendingAfter).toHaveLength(0);
  });
});
