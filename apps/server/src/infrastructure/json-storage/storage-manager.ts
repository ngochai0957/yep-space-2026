import fs from 'node:fs/promises';
import path from 'node:path';
import type { z } from 'zod';
import { STORAGE_FILES } from '@vacif/contracts';
import { generateId, nowIso } from '@vacif/shared-utils';
import type {
  AdminAccountRecord,
  AuditLogEntry,
  BackupFileSummary,
  ChallengeRecord,
  CommandCenterMetrics,
  EventSummaryRecord,
  HeroAvatarAssetRecord,
  MediaAssetRecord,
  MiniGameRecord,
  MiniGameResultRecord,
  ParticipantRecord,
  PlayerSessionRecord,
  PresentationSnapshot,
  RewardRecord,
  RewardReservationRecord,
  StopChallengeResultRecord,
  SystemStateRecord,
} from '@vacif/types';
import {
  adminAccountRecordSchema,
  auditLogListSchema,
  challengeListSchema,
  eventSummaryRecordSchema,
  heroAvatarAssetListSchema,
  mediaAssetListSchema,
  miniGameListSchema,
  miniGameResultListSchema,
  participantListSchema,
  playerSessionListSchema,
  rewardListSchema,
  rewardReservationListSchema,
  stopChallengeResultListSchema,
  systemStateRecordSchema,
} from '@vacif/validators';
import { computeGlobalTop3 } from '../../core/scoring-engine/ranking-engine.js';
import { FileLockManager } from '../file-lock/file-lock.js';
import { TransactionJournal } from '../transaction-journal/transaction-journal.js';
import { DEFAULT_HERO_AVATARS } from './default-hero-avatars.js';
import { JsonFileRepository } from './json-file-repository.js';

export interface StorageManagerOptions {
  rootDir: string;
  lockTimeoutMs?: number;
  lockRetryMs?: number;
}

export class StorageManager {
  public readonly rootDir: string;
  public readonly dataDir: string;
  public readonly backupsDir: string;
  public readonly locksDir: string;
  public readonly lockManager: FileLockManager;
  public readonly journal: TransactionJournal;

  public readonly systemStateRepo: JsonFileRepository<SystemStateRecord>;
  public readonly adminRepo: JsonFileRepository<AdminAccountRecord>;
  public readonly eventRepo: JsonFileRepository<EventSummaryRecord>;
  public readonly participantsRepo: JsonFileRepository<ParticipantRecord[]>;
  public readonly challengesRepo: JsonFileRepository<ChallengeRecord[]>;
  public readonly rewardsRepo: JsonFileRepository<RewardRecord[]>;
  public readonly rewardReservationsRepo: JsonFileRepository<RewardReservationRecord[]>;
  public readonly playerSessionsRepo: JsonFileRepository<PlayerSessionRecord[]>;
  public readonly stopChallengeResultsRepo: JsonFileRepository<StopChallengeResultRecord[]>;
  public readonly miniGamesRepo: JsonFileRepository<MiniGameRecord[]>;
  public readonly miniGameResultsRepo: JsonFileRepository<MiniGameResultRecord[]>;
  public readonly mediaAssetsRepo: JsonFileRepository<MediaAssetRecord[]>;
  public readonly heroAvatarsRepo: JsonFileRepository<HeroAvatarAssetRecord[]>;
  public readonly auditLogsRepo: JsonFileRepository<AuditLogEntry[]>;

  constructor(options: StorageManagerOptions) {
    this.rootDir = options.rootDir;
    this.dataDir = path.join(options.rootDir, 'data');
    this.backupsDir = path.join(options.rootDir, 'backups');
    this.locksDir = path.join(options.rootDir, 'locks');

    this.lockManager = new FileLockManager({
      locksDir: this.locksDir,
      timeoutMs: options.lockTimeoutMs,
      retryMs: options.lockRetryMs,
    });

    this.journal = new TransactionJournal({
      locksDir: this.locksDir,
      dataDir: this.dataDir,
    });

    this.systemStateRepo = this.createRepository<SystemStateRecord>({
      fileName: STORAGE_FILES.SYSTEM_STATE,
      schemaVersion: 2,
      dataSchema: systemStateRecordSchema,
      initialDataFactory: () => ({
        stateVersion: 0,
        eventStatus: 'DRAFT',
        currentScene: 'MISSION_INITIALIZATION',
        activeEventCode: 'VACIF2026',
        activePlayerSessionId: null,
        activeMiniGameSessionId: null,
        lastCommandId: null,
        emergencyPaused: false,
        emergencyPauseSnapshot: null,
        processedCommandIds: [],
      }),
    });

    this.adminRepo = this.createRepository<AdminAccountRecord>({
      fileName: STORAGE_FILES.ADMIN,
      schemaVersion: 1,
      dataSchema: adminAccountRecordSchema,
      initialDataFactory: () => {
        const now = nowIso();
        return {
          username: 'admin',
          passwordHash: '__UNINITIALIZED__',
          passwordSalt: '__UNINITIALIZED__',
          createdAt: now,
          updatedAt: now,
          lastLoginAt: null,
        };
      },
    });

    this.eventRepo = this.createRepository<EventSummaryRecord>({
      fileName: STORAGE_FILES.EVENT,
      schemaVersion: 1,
      dataSchema: eventSummaryRecordSchema,
      initialDataFactory: () => {
        const now = nowIso();
        return {
          eventCode: 'VACIF2026',
          eventName: 'VACIF GALAXY HEROES 2026',
          status: 'DRAFT',
          theme: 'GALACTIC_SCIFI',
          createdAt: now,
          updatedAt: now,
        };
      },
    });

    this.participantsRepo = this.createRepository<ParticipantRecord[]>({
      fileName: STORAGE_FILES.PARTICIPANTS,
      schemaVersion: 1,
      dataSchema: participantListSchema,
      initialDataFactory: () => [],
    });

    this.challengesRepo = this.createRepository<ChallengeRecord[]>({
      fileName: STORAGE_FILES.CHALLENGES,
      schemaVersion: 1,
      dataSchema: challengeListSchema,
      initialDataFactory: () => [],
    });

    this.rewardsRepo = this.createRepository<RewardRecord[]>({
      fileName: STORAGE_FILES.REWARDS,
      schemaVersion: 1,
      dataSchema: rewardListSchema,
      initialDataFactory: () => [],
    });

    this.rewardReservationsRepo = this.createRepository<RewardReservationRecord[]>({
      fileName: STORAGE_FILES.REWARD_RESERVATIONS,
      schemaVersion: 1,
      dataSchema: rewardReservationListSchema,
      initialDataFactory: () => [],
    });

    this.playerSessionsRepo = this.createRepository<PlayerSessionRecord[]>({
      fileName: STORAGE_FILES.PLAYER_SESSIONS,
      schemaVersion: 1,
      dataSchema: playerSessionListSchema,
      initialDataFactory: () => [],
    });

    this.stopChallengeResultsRepo = this.createRepository<StopChallengeResultRecord[]>({
      fileName: STORAGE_FILES.STOP_CHALLENGE_RESULTS,
      schemaVersion: 1,
      dataSchema: stopChallengeResultListSchema,
      initialDataFactory: () => [],
    });

    this.miniGamesRepo = this.createRepository<MiniGameRecord[]>({
      fileName: STORAGE_FILES.MINI_GAMES,
      schemaVersion: 1,
      dataSchema: miniGameListSchema,
      initialDataFactory: () => [],
    });

    this.miniGameResultsRepo = this.createRepository<MiniGameResultRecord[]>({
      fileName: STORAGE_FILES.MINI_GAME_SESSIONS,
      schemaVersion: 1,
      dataSchema: miniGameResultListSchema,
      initialDataFactory: () => [],
    });

    this.mediaAssetsRepo = this.createRepository<MediaAssetRecord[]>({
      fileName: STORAGE_FILES.MEDIA_ASSETS,
      schemaVersion: 1,
      dataSchema: mediaAssetListSchema,
      initialDataFactory: () => [],
    });

    this.heroAvatarsRepo = this.createRepository<HeroAvatarAssetRecord[]>({
      fileName: STORAGE_FILES.HERO_AVATARS,
      schemaVersion: 1,
      dataSchema: heroAvatarAssetListSchema,
      initialDataFactory: () => DEFAULT_HERO_AVATARS.map((a) => ({ ...a })),
    });

    this.auditLogsRepo = this.createRepository<AuditLogEntry[]>({
      fileName: STORAGE_FILES.AUDIT_LOGS,
      schemaVersion: 1,
      dataSchema: auditLogListSchema,
      initialDataFactory: () => [],
    });
  }

  createRepository<TData>(params: {
    fileName: string;
    schemaVersion: number;
    dataSchema: z.ZodType<TData, z.ZodTypeDef, unknown>;
    initialDataFactory: () => TData;
  }): JsonFileRepository<TData> {
    return new JsonFileRepository<TData>({
      ...params,
      dataDir: this.dataDir,
      backupsDir: this.backupsDir,
      lockManager: this.lockManager,
      journal: this.journal,
    });
  }

  async initialize(): Promise<{ pendingRecovered: number; cleanedTempFiles: string[] }> {
    await Promise.all([
      fs.mkdir(this.dataDir, { recursive: true }),
      fs.mkdir(this.backupsDir, { recursive: true }),
      fs.mkdir(this.locksDir, { recursive: true }),
    ]);

    const recovery = await this.journal.recoverInterruptedTransactions();

    await Promise.all([
      this.systemStateRepo.read(),
      this.eventRepo.read(),
      this.participantsRepo.read(),
      this.challengesRepo.read(),
      this.rewardsRepo.read(),
      this.rewardReservationsRepo.read(),
      this.playerSessionsRepo.read(),
      this.stopChallengeResultsRepo.read(),
      this.miniGamesRepo.read(),
      this.miniGameResultsRepo.read(),
      this.mediaAssetsRepo.read(),
      this.heroAvatarsRepo.read(),
      this.auditLogsRepo.read(),
    ]);

    return {
      pendingRecovered: recovery.pendingCount,
      cleanedTempFiles: recovery.cleanedTempFiles,
    };
  }

  async appendAuditLog(entry: {
    actor: AuditLogEntry['actor'];
    action: string;
    commandId?: string | null;
    entityType?: string | null;
    entityId?: string | null;
    stateVersion?: number | null;
    metadata?: Record<string, unknown>;
  }): Promise<AuditLogEntry> {
    const record: AuditLogEntry = {
      id: generateId('aud'),
      timestamp: nowIso(),
      actor: entry.actor,
      action: entry.action,
      commandId: entry.commandId ?? null,
      entityType: entry.entityType ?? null,
      entityId: entry.entityId ?? null,
      stateVersion: entry.stateVersion ?? null,
      metadata: entry.metadata,
    };

    await this.auditLogsRepo.update((logs) => {
      const next = [record, ...logs];
      return next.slice(0, 500);
    });

    return record;
  }

  async getCommandCenterMetrics(): Promise<CommandCenterMetrics> {
    const [participantsDoc, challengesDoc, rewardsDoc, stopResultsDoc, miniGamesDoc] =
      await Promise.all([
        this.participantsRepo.read(),
        this.challengesRepo.read(),
        this.rewardsRepo.read(),
        this.stopChallengeResultsRepo.read(),
        this.miniGamesRepo.read(),
      ]);

    const participants = participantsDoc.data;
    const completedHeroes = participants.filter((p) => p.participationStatus === 'COMPLETED').length;
    const totalHeroes = participants.length;

    const rewards = rewardsDoc.data;
    const availableRewards = rewards.reduce((sum, r) => sum + r.availableQuantity, 0);
    const reservedRewards = rewards.reduce(
      (sum, r) => sum + r.reservedQuantity + r.revealedQuantity,
      0,
    );
    const awardedRewards = rewards.reduce((sum, r) => sum + r.awardedQuantity, 0);

    const activeMiniGames = miniGamesDoc.data.filter((g) => g.active).length;

    return {
      totalHeroes,
      completedHeroes,
      remainingHeroes: Math.max(0, totalHeroes - completedHeroes),
      totalMissions: challengesDoc.data.length,
      availableRewards,
      reservedRewards,
      awardedRewards,
      stopChallengeResults: stopResultsDoc.data.filter((r) => r.finalized && r.isValid).length,
      activeMiniGames,
    };
  }

  async getPresentationSnapshot(eventCode: string): Promise<PresentationSnapshot> {
    const [
      eventDoc,
      stateDoc,
      sessionsDoc,
      participantsDoc,
      challengesDoc,
      rewardsDoc,
      reservationsDoc,
      stopResultsDoc,
      heroAvatarsDoc,
    ] = await Promise.all([
      this.eventRepo.read(),
      this.systemStateRepo.read(),
      this.playerSessionsRepo.read(),
      this.participantsRepo.read(),
      this.challengesRepo.read(),
      this.rewardsRepo.read(),
      this.rewardReservationsRepo.read(),
      this.stopChallengeResultsRepo.read(),
      this.heroAvatarsRepo.read(),
    ]);

    const state = stateDoc.data;
    const activeSession = state.activePlayerSessionId
      ? (sessionsDoc.data.find((s) => s.id === state.activePlayerSessionId) ?? null)
      : null;

    const activePlayer = activeSession
      ? (participantsDoc.data.find((p) => p.id === activeSession.participantId) ?? null)
      : null;

    const activeChallenge = activeSession?.challengeId
      ? (challengesDoc.data.find((c) => c.id === activeSession.challengeId) ?? null)
      : null;

    const activeReward = activeSession?.rewardId
      ? (rewardsDoc.data.find((r) => r.id === activeSession.rewardId) ?? null)
      : null;

    const activeReservation = activeSession?.rewardReservationId
      ? (reservationsDoc.data.find((res) => res.id === activeSession.rewardReservationId) ?? null)
      : null;

    const activeStopChallenge = activeSession
      ? (stopResultsDoc.data.find((r) => r.sessionId === activeSession.id) ?? null)
      : null;

    return {
      eventCode: eventCode || eventDoc.data.eventCode,
      eventName: eventDoc.data.eventName,
      eventStatus: state.eventStatus,
      currentScene: state.currentScene,
      stateVersion: state.stateVersion,
      emergencyPaused: state.emergencyPaused,
      emergencyPauseReason: state.emergencyPauseSnapshot?.reason ?? null,
      activePlayerSessionId: activeSession?.id ?? null,
      activePlayerId: activePlayer?.id ?? null,
      activePlayerEmployeeCode: activePlayer?.employeeCode ?? null,
      activePlayerName: activePlayer?.fullName ?? null,
      activePlayerDepartment: activePlayer?.department ?? null,
      activePlayerAvatarUrl: activePlayer?.avatarUrl ?? null,
      activePlayerAvatarAssetId: activePlayer?.avatarAssetId ?? null,
      heroAvatars: heroAvatarsDoc.data.filter((a) => a.active),
      eligibleParticipants: participantsDoc.data
        .filter((p) => p.active && (p.participationStatus === 'ELIGIBLE' || p.id === activePlayer?.id))
        .map((p) => ({
          id: p.id,
          employeeCode: p.employeeCode,
          fullName: p.fullName,
          department: p.department,
          avatarUrl: p.avatarUrl,
          avatarAssetId: p.avatarAssetId ?? null,
        })),
      totalParticipantsCount: participantsDoc.data.length,
      activeMissionId: activeChallenge?.id ?? null,
      activeMissionCode: activeChallenge?.missionCode ?? null,
      activeMissionName: activeChallenge?.name ?? null,
      activeMissionDescription: activeChallenge?.description ?? null,
      activeMissionInstructions: activeChallenge?.instructions ?? null,
      activeMissionDurationSeconds: activeChallenge?.durationSeconds ?? null,
      activeMissionDifficulty: activeChallenge?.difficulty ?? null,
      activeMissionIconName: activeChallenge?.iconName ?? null,
      activeMissionThumbnailUrl: activeChallenge?.thumbnailUrl ?? null,
      activeRewardName: activeReward?.name ?? null,
      activeRewardStatus: activeReservation?.status ?? null,
      activeReward: activeReward ?? null,
      availableChallenges: challengesDoc.data
        .filter((c) => c.active)
        .sort((a, b) => a.displayOrder - b.displayOrder),
      availableRewards: rewardsDoc.data.filter((r) => r.active),
      top3Ranking: computeGlobalTop3(stopResultsDoc.data),
      activeStopChallenge,
      serverTime: nowIso(),
    };
  }

  async createFullBackup(label = 'manual'): Promise<{
    timestamp: string;
    filesBackedUp: string[];
  }> {
    const repos = [
      this.systemStateRepo,
      this.eventRepo,
      this.participantsRepo,
      this.challengesRepo,
      this.rewardsRepo,
      this.rewardReservationsRepo,
      this.playerSessionsRepo,
      this.stopChallengeResultsRepo,
      this.miniGamesRepo,
      this.mediaAssetsRepo,
      this.heroAvatarsRepo,
      this.auditLogsRepo,
    ];

    const filesBackedUp = await Promise.all(repos.map((repo) => repo.backup(label)));
    const timestamp = nowIso();

    await this.appendAuditLog({
      actor: 'ADMIN',
      action: 'STORAGE_BACKUP_CREATED',
      entityType: 'storage',
      metadata: { label, count: filesBackedUp.length },
    });

    return { timestamp, filesBackedUp };
  }

  async listBackups(): Promise<BackupFileSummary[]> {
    try {
      const files = await fs.readdir(this.backupsDir);
      const backupFiles = files.filter((f) => f.endsWith('.bak.json'));
      const stats = await Promise.all(
        backupFiles.map(async (fileName) => {
          const stat = await fs.stat(path.join(this.backupsDir, fileName));
          return {
            fileName,
            sizeBytes: stat.size,
            createdAt: new Date(stat.mtimeMs).toISOString(),
          };
        }),
      );
      return stats.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
    } catch {
      return [];
    }
  }

  async getLastBackupAt(): Promise<string | null> {
    try {
      const files = await fs.readdir(this.backupsDir);
      const backupFiles = files.filter((f) => f.endsWith('.bak.json'));
      if (backupFiles.length === 0) return null;

      let latestMs = 0;
      for (const file of backupFiles) {
        const stat = await fs.stat(path.join(this.backupsDir, file));
        if (stat.mtimeMs > latestMs) {
          latestMs = stat.mtimeMs;
        }
      }
      return latestMs > 0 ? new Date(latestMs).toISOString() : null;
    } catch {
      return null;
    }
  }

  async checkHealth(): Promise<{
    ok: boolean;
    root: string;
    journalPendingCount: number;
    lastBackupAt: string | null;
  }> {
    try {
      await fs.access(this.dataDir);
      await fs.access(this.backupsDir);
      await fs.access(this.locksDir);
      const [pending, lastBackupAt] = await Promise.all([
        this.journal.getPendingEntries(),
        this.getLastBackupAt(),
      ]);
      return {
        ok: true,
        root: this.rootDir,
        journalPendingCount: pending.length,
        lastBackupAt,
      };
    } catch {
      return {
        ok: false,
        root: this.rootDir,
        journalPendingCount: -1,
        lastBackupAt: null,
      };
    }
  }
}
