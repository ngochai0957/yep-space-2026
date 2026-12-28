import { ERROR_CODES } from '@vacif/contracts';
import { generateId, nowIso } from '@vacif/shared-utils';
import type { MiniGameRecord, MiniGameResultRecord } from '@vacif/types';
import type { StorageManager } from '../../infrastructure/json-storage/storage-manager.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';

/**
 * Independent Mini-Games Framework.
 * Isolated catalog, results, and per-game leaderboards — NEVER alters Stop Challenge Top 3.
 */
export class MiniGameService {
  private readonly storage: StorageManager;

  constructor(storage: StorageManager) {
    this.storage = storage;
  }

  async listGames(): Promise<MiniGameRecord[]> {
    const doc = await this.storage.miniGamesRepo.read();
    return doc.data;
  }

  async createGame(input: {
    code: string;
    name: string;
    description?: string;
    active?: boolean;
  }): Promise<MiniGameRecord> {
    let created!: MiniGameRecord;
    await this.storage.miniGamesRepo.update((list) => {
      if (list.some((g) => g.code.toLowerCase() === input.code.toLowerCase())) {
        throw new ConflictError(`Mini-game with code ${input.code} already exists`, ERROR_CODES.CONFLICT);
      }
      created = {
        id: generateId('mg'),
        code: input.code,
        name: input.name,
        description: input.description ?? '',
        active: input.active ?? true,
        createdAt: nowIso(),
      };
      return [...list, created];
    });
    return created;
  }

  async listResults(miniGameId?: string): Promise<MiniGameResultRecord[]> {
    const doc = await this.storage.miniGameResultsRepo.read();
    const filtered = miniGameId ? doc.data.filter((r) => r.miniGameId === miniGameId) : doc.data;
    return [...filtered].sort((a, b) => b.score - a.score);
  }

  async recordResult(input: {
    miniGameId: string;
    participantName: string;
    score: number;
  }): Promise<MiniGameResultRecord> {
    const gamesDoc = await this.storage.miniGamesRepo.read();
    const game = gamesDoc.data.find((g) => g.id === input.miniGameId);
    if (!game) {
      throw new NotFoundError(`Mini-game ${input.miniGameId} not found`);
    }

    const record: MiniGameResultRecord = {
      id: generateId('mgr'),
      miniGameId: input.miniGameId,
      participantName: input.participantName,
      score: input.score,
      recordedAt: nowIso(),
    };

    await this.storage.miniGameResultsRepo.update((list) => [...list, record]);
    await this.storage.appendAuditLog({
      actor: 'ADMIN',
      action: 'MINI_GAME_RESULT_RECORDED',
      entityType: 'mini_game',
      entityId: game.id,
      metadata: { participantName: input.participantName, score: input.score },
    });

    return record;
  }
}
