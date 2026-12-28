import fs from 'node:fs/promises';
import path from 'node:path';
import type { z } from 'zod';
import { ERROR_CODES } from '@vacif/contracts';
import { generateId, nowIso } from '@vacif/shared-utils';
import type { JsonDocumentEnvelope } from '@vacif/types';
import { createJsonDocumentEnvelopeSchema } from '@vacif/validators';
import { StorageError, ValidationError } from '../../shared/errors.js';
import type { FileLockManager } from '../file-lock/file-lock.js';
import type { TransactionJournal } from '../transaction-journal/transaction-journal.js';
import type { DocumentRepository } from './repository.js';

export interface JsonFileRepositoryOptions<TData> {
  fileName: string;
  schemaVersion: number;
  dataSchema: z.ZodType<TData, z.ZodTypeDef, unknown>;
  initialDataFactory: () => TData;
  dataDir: string;
  backupsDir: string;
  lockManager: FileLockManager;
  journal: TransactionJournal;
}

export class JsonFileRepository<TData> implements DocumentRepository<TData> {
  public readonly fileName: string;
  public readonly schemaVersion: number;

  private readonly dataSchema: z.ZodType<TData, z.ZodTypeDef, unknown>;
  private readonly envelopeSchema: z.ZodType<JsonDocumentEnvelope<TData>, z.ZodTypeDef, unknown>;
  private readonly initialDataFactory: () => TData;
  private readonly dataDir: string;
  private readonly backupsDir: string;
  private readonly filePath: string;
  private readonly lockManager: FileLockManager;
  private readonly journal: TransactionJournal;

  constructor(options: JsonFileRepositoryOptions<TData>) {
    this.fileName = options.fileName;
    this.schemaVersion = options.schemaVersion;
    this.dataSchema = options.dataSchema;
    this.envelopeSchema = createJsonDocumentEnvelopeSchema(
      options.dataSchema,
    ) as unknown as z.ZodType<JsonDocumentEnvelope<TData>>;
    this.initialDataFactory = options.initialDataFactory;
    this.dataDir = options.dataDir;
    this.backupsDir = options.backupsDir;
    this.filePath = path.join(options.dataDir, options.fileName);
    this.lockManager = options.lockManager;
    this.journal = options.journal;
  }

  async read(): Promise<JsonDocumentEnvelope<TData>> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      return this.parseAndValidateEnvelope(raw, this.fileName);
    } catch (err) {
      const nodeErr = err as NodeJS.ErrnoException;
      if (nodeErr.code === 'ENOENT') {
        return this.lockManager.withLock(this.fileName, async () => {
          try {
            const existing = await fs.readFile(this.filePath, 'utf8');
            return this.parseAndValidateEnvelope(existing, this.fileName);
          } catch (innerErr) {
            const innerNodeErr = innerErr as NodeJS.ErrnoException;
            if (innerNodeErr.code !== 'ENOENT') {
              throw innerErr;
            }
            const initialEnvelope: JsonDocumentEnvelope<TData> = {
              schemaVersion: this.schemaVersion,
              dataVersion: 0,
              updatedAt: nowIso(),
              data: this.validateData(this.initialDataFactory()),
            };
            await this.atomicWriteUnlocked(initialEnvelope);
            return initialEnvelope;
          }
        });
      }
      throw err;
    }
  }

  async write(data: TData): Promise<JsonDocumentEnvelope<TData>> {
    return this.lockManager.withLock(this.fileName, async () => {
      const validated = this.validateData(data);
      const current = await this.readUnlockedOrDefault();
      const nextEnvelope: JsonDocumentEnvelope<TData> = {
        schemaVersion: this.schemaVersion,
        dataVersion: current.dataVersion + 1,
        updatedAt: nowIso(),
        data: validated,
      };
      await this.atomicWriteUnlocked(nextEnvelope);
      return nextEnvelope;
    });
  }

  async update(
    updater: (current: TData, envelope: JsonDocumentEnvelope<TData>) => TData | Promise<TData>,
  ): Promise<JsonDocumentEnvelope<TData>> {
    return this.lockManager.withLock(this.fileName, async () => {
      const current = await this.readUnlockedOrDefault();
      const nextData = await updater(structuredClone(current.data), current);
      const validated = this.validateData(nextData);
      const nextEnvelope: JsonDocumentEnvelope<TData> = {
        schemaVersion: this.schemaVersion,
        dataVersion: current.dataVersion + 1,
        updatedAt: nowIso(),
        data: validated,
      };
      await this.atomicWriteUnlocked(nextEnvelope);
      return nextEnvelope;
    });
  }

  async backup(label = 'manual'): Promise<string> {
    return this.lockManager.withLock(this.fileName, async () => {
      const current = await this.readUnlockedOrDefault();
      await fs.mkdir(this.backupsDir, { recursive: true });
      const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_');
      const stamp = nowIso().replace(/[:.]/g, '-');
      const backupFileName = `${this.fileName}.${stamp}.${safeLabel}.bak.json`;
      const backupPath = path.join(this.backupsDir, backupFileName);
      await fs.writeFile(backupPath, `${JSON.stringify(current, null, 2)}\n`, 'utf8');
      return backupPath;
    });
  }

  private async readUnlockedOrDefault(): Promise<JsonDocumentEnvelope<TData>> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      return this.parseAndValidateEnvelope(raw, this.fileName);
    } catch (err) {
      const nodeErr = err as NodeJS.ErrnoException;
      if (nodeErr.code === 'ENOENT') {
        return {
          schemaVersion: this.schemaVersion,
          dataVersion: 0,
          updatedAt: nowIso(),
          data: this.validateData(this.initialDataFactory()),
        };
      }
      throw err;
    }
  }

  private validateData(data: TData): TData {
    const parsed = this.dataSchema.safeParse(data);
    if (!parsed.success) {
      throw new ValidationError(
        `Pre-write validation failed for ${this.fileName}`,
        parsed.error.flatten(),
      );
    }
    return parsed.data;
  }

  private parseAndValidateEnvelope(raw: string, sourceName: string): JsonDocumentEnvelope<TData> {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch (err) {
      throw new StorageError(
        `Corrupted JSON in ${sourceName}: ${(err as Error).message}`,
        ERROR_CODES.STORAGE_CORRUPTION,
      );
    }

    const validated = this.envelopeSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new StorageError(
        `Schema validation failed for ${sourceName}`,
        ERROR_CODES.STORAGE_CORRUPTION,
        validated.error.flatten(),
      );
    }
    return validated.data;
  }

  private async atomicWriteUnlocked(envelope: JsonDocumentEnvelope<TData>): Promise<void> {
    // 1. Pre-write envelope validation
    const preCheck = this.envelopeSchema.safeParse(envelope);
    if (!preCheck.success) {
      throw new ValidationError(
        `Pre-write envelope validation failed for ${this.fileName}`,
        preCheck.error.flatten(),
      );
    }

    await fs.mkdir(this.dataDir, { recursive: true });
    const tempFileName = `${this.fileName}.${generateId('tmp')}.tmp`;
    const tempPath = path.join(this.dataDir, tempFileName);
    const serialized = `${JSON.stringify(preCheck.data, null, 2)}\n`;

    // 2. Journal PENDING
    const tx = await this.journal.begin(this.fileName, tempFileName);

    try {
      // 3. Write & fsync temporary file
      const handle = await fs.open(tempPath, 'w');
      try {
        await handle.writeFile(serialized, 'utf8');
        await handle.sync();
      } finally {
        await handle.close();
      }

      // 4. Post-write verification on temporary file before replacing live file
      const readBack = await fs.readFile(tempPath, 'utf8');
      this.parseAndValidateEnvelope(readBack, tempFileName);

      // 5. Atomic rename
      await fs.rename(tempPath, this.filePath);

      // 6. Journal COMMITTED
      await this.journal.commit(tx);
    } catch (err) {
      await fs.unlink(tempPath).catch(() => undefined);
      await this.journal.fail(tx, (err as Error).message).catch(() => undefined);
      throw err;
    }
  }
}
