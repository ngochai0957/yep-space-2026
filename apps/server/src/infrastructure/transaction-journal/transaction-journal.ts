import fs from 'node:fs/promises';
import path from 'node:path';
import { generateId, nowIso } from '@vacif/shared-utils';

export type JournalStatus = 'PENDING' | 'COMMITTED' | 'FAILED';

export interface JournalEntry {
  txId: string;
  fileName: string;
  tempFileName: string;
  status: JournalStatus;
  timestamp: string;
  errorMessage?: string;
}

export class TransactionJournal {
  private readonly journalPath: string;
  private readonly dataDir: string;

  constructor(options: { locksDir: string; dataDir: string }) {
    this.journalPath = path.join(options.locksDir, 'transaction-journal.jsonl');
    this.dataDir = options.dataDir;
  }

  async begin(fileName: string, tempFileName: string): Promise<JournalEntry> {
    const entry: JournalEntry = {
      txId: generateId('tx'),
      fileName,
      tempFileName,
      status: 'PENDING',
      timestamp: nowIso(),
    };
    await this.append(entry);
    return entry;
  }

  async commit(entry: JournalEntry): Promise<void> {
    await this.append({
      ...entry,
      status: 'COMMITTED',
      timestamp: nowIso(),
    });
  }

  async fail(entry: JournalEntry, errorMessage: string): Promise<void> {
    await this.append({
      ...entry,
      status: 'FAILED',
      timestamp: nowIso(),
      errorMessage,
    });
  }

  async getPendingEntries(): Promise<JournalEntry[]> {
    try {
      const content = await fs.readFile(this.journalPath, 'utf8');
      const lines = content
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const latestByTx = new Map<string, JournalEntry>();
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line) as JournalEntry;
          latestByTx.set(parsed.txId, parsed);
        } catch {
          // Ignore partially written trailing line from a hard crash
        }
      }

      return Array.from(latestByTx.values()).filter((e) => e.status === 'PENDING');
    } catch (err) {
      const nodeErr = err as NodeJS.ErrnoException;
      if (nodeErr.code === 'ENOENT') {
        return [];
      }
      throw err;
    }
  }

  /**
   * Cleans up orphaned temporary files from interrupted writes during startup.
   */
  async recoverInterruptedTransactions(): Promise<{
    pendingCount: number;
    cleanedTempFiles: string[];
  }> {
    const pending = await this.getPendingEntries();
    const cleanedTempFiles: string[] = [];

    for (const entry of pending) {
      const tempPath = path.join(this.dataDir, entry.tempFileName);
      try {
        await fs.unlink(tempPath);
        cleanedTempFiles.push(entry.tempFileName);
      } catch (err) {
        const nodeErr = err as NodeJS.ErrnoException;
        if (nodeErr.code !== 'ENOENT') {
          throw err;
        }
      }
      await this.fail(entry, 'Recovered orphaned pending transaction on startup');
    }

    return {
      pendingCount: pending.length,
      cleanedTempFiles,
    };
  }

  private async append(entry: JournalEntry): Promise<void> {
    await fs.mkdir(path.dirname(this.journalPath), { recursive: true });
    await fs.appendFile(this.journalPath, `${JSON.stringify(entry)}\n`, 'utf8');
  }
}
