import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { API_ROUTES, type StopChallengeEngine } from '@vacif/contracts';
import { generateId, nowIso } from '@vacif/shared-utils';
import type {
  AdminSessionInfo,
  ApiSuccessResponse,
  CommandCenterSnapshot,
  HealthCheckData,
  MediaAssetRecord,
  PresentationSnapshot,
  ReportsSummary,
  SystemStateRecord,
} from '@vacif/types';
import {
  adminLoginRequestSchema,
  changePasswordSchema,
  createChallengeSchema,
  createMediaAssetSchema,
  createMiniGameSchema,
  createParticipantSchema,
  createRewardSchema,
  emergencyPauseCommandSchema,
  eventCodeSchema,
  importParticipantsCsvSchema,
  recordMiniGameResultSchema,
  reserveRewardCommandSchema,
  resumeCommandSchema,
  selectChallengeCommandSchema,
  skipSceneCommandSchema,
  stageCommandSchema,
  stopChallengeStartSchema,
  stopChallengeStopSchema,
  updateChallengeSchema,
  updateEventConfigSchema,
  updateParticipantSchema,
  updateRewardSchema,
  uploadChallengeImageSchema,
} from '@vacif/validators';
import type { AppEnv } from './config/env.js';
import { CommandBus } from './core/command-bus/command-bus.js';
import { MiniGameService } from './core/game-engine/mini-game-service.js';
import { computeGlobalTop3 } from './core/scoring-engine/ranking-engine.js';
import { StopChallengeService } from './core/scoring-engine/stop-challenge-engine.js';
import type { StorageManager } from './infrastructure/json-storage/storage-manager.js';
import type { RealtimeStats } from './infrastructure/websocket/socket-server.js';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createRequestContextMiddleware } from './middleware/request-context.js';
import {
  clearAdminSessionCookie,
  createRequireAdminAuth,
  requireCsrfToken,
  setAdminSessionCookie,
} from './modules/auth/auth-middleware.js';
import type { AuthService } from './modules/auth/auth-service.js';
import { ChallengeService } from './modules/challenges/challenge-service.js';
import {
  ParticipantService,
  type RealtimeBroadcaster,
} from './modules/participants/participant-service.js';
import { RewardService } from './modules/rewards/reward-service.js';
import { StorylineService } from './modules/storyline/storyline-service.js';
import { asyncHandler } from './shared/async-handler.js';
import type { Logger } from './shared/logger.js';

export interface CreateAppOptions {
  env: AppEnv;
  logger: Logger;
  storage: StorageManager;
  authService: AuthService;
  getRealtimeStats?: () => RealtimeStats;
  broadcaster?: RealtimeBroadcaster;
  stopChallengeEngine?: StopChallengeEngine;
}

export function createApp(options: CreateAppOptions) {
  const app = express();
  const startedAtMs = Date.now();
  const isProduction = options.env.NODE_ENV === 'production';
  const requireAdminAuth = createRequireAdminAuth(options.authService);

  const commandBus = new CommandBus(options.storage);
  const participantService = new ParticipantService({
    storage: options.storage,
    commandBus,
    broadcaster: options.broadcaster,
  });
  const challengeService = new ChallengeService({
    storage: options.storage,
    commandBus,
    broadcaster: options.broadcaster,
  });
  const rewardService = new RewardService({
    storage: options.storage,
    commandBus,
    broadcaster: options.broadcaster,
  });
  const storylineService = new StorylineService({
    storage: options.storage,
    commandBus,
    broadcaster: options.broadcaster,
  });
  const stopChallengeService = new StopChallengeService({
    storage: options.storage,
    commandBus,
    engine: options.stopChallengeEngine,
    broadcaster: options.broadcaster,
  });
  const miniGameService = new MiniGameService(options.storage);

  const buildHealthData = async (): Promise<HealthCheckData> => {
    const storageHealth = await options.storage.checkHealth();
    const realtimeStats = options.getRealtimeStats?.() ?? {
      connectedClients: 0,
      presentationClients: 0,
      adminClients: 0,
    };

    return {
      service: 'vacif-galaxy-heroes-server',
      status: storageHealth.ok ? 'healthy' : 'degraded',
      phase: 'PHASE_2_BACKEND_CORE',
      version: '0.2.0',
      uptimeSeconds: Math.floor((Date.now() - startedAtMs) / 1000),
      timestamp: nowIso(),
      storage: storageHealth,
      realtime: {
        ok: true,
        ...realtimeStats,
      },
      mediaCdn: {
        driver: options.env.MEDIA_STORAGE_DRIVER,
        status: options.env.MEDIA_STORAGE_DRIVER === 'local' ? 'ready' : 'unconfigured',
      },
    };
  };

  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: options.env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '6mb' }));
  app.use('/uploads', express.static(path.join(options.storage.rootDir, 'uploads')));
  app.use(createRequestContextMiddleware(options.logger));

  // --- Public System & Presentation Read Endpoints ---

  app.get(
    API_ROUTES.HEALTH,
    asyncHandler(async (req, res) => {
      const healthData = await buildHealthData();
      const body: ApiSuccessResponse<HealthCheckData> = {
        ok: true,
        data: healthData,
        meta: {
          requestId: req.requestId,
          timestamp: nowIso(),
        },
      };
      res.status(healthData.storage.ok ? 200 : 503).json(body);
    }),
  );

  app.get(
    API_ROUTES.SYSTEM_STATE,
    asyncHandler(async (req, res) => {
      const envelope = await options.storage.systemStateRepo.read();
      const body: ApiSuccessResponse<SystemStateRecord> = {
        ok: true,
        data: envelope.data,
        meta: {
          requestId: req.requestId,
          stateVersion: envelope.data.stateVersion,
          timestamp: nowIso(),
        },
      };
      res.status(200).json(body);
    }),
  );

  app.get(
    API_ROUTES.HERO_AVATARS,
    asyncHandler(async (req, res) => {
      const doc = await options.storage.heroAvatarsRepo.read();
      res.status(200).json({
        ok: true,
        data: doc.data.filter((a) => a.active),
        meta: {
          requestId: req.requestId,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.get(
    API_ROUTES.PRESENTATION_SNAPSHOT,
    asyncHandler(async (req, res) => {
      const eventCode = eventCodeSchema.parse(req.params['eventCode']);
      const snapshot = await options.storage.getPresentationSnapshot(eventCode);
      const body: ApiSuccessResponse<PresentationSnapshot> = {
        ok: true,
        data: snapshot,
        meta: {
          requestId: req.requestId,
          stateVersion: snapshot.stateVersion,
          timestamp: nowIso(),
        },
      };
      res.status(200).json(body);
    }),
  );

  // --- Presentation Player Stage Commands (Guarded by Scene, Session & Emergency Pause) ---

  app.post(
    API_ROUTES.CHALLENGE_SELECT,
    asyncHandler(async (req, res) => {
      eventCodeSchema.parse(req.params['eventCode']);
      const payload = selectChallengeCommandSchema.parse(req.body);
      const result = await challengeService.selectChallenge(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.REWARD_RESERVE,
    asyncHandler(async (req, res) => {
      eventCodeSchema.parse(req.params['eventCode']);
      const payload = reserveRewardCommandSchema.parse(req.body);
      const result = await rewardService.reserveReward(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  // --- Admin Authentication Endpoints ---

  app.post(
    API_ROUTES.AUTH_LOGIN,
    asyncHandler(async (req, res) => {
      const credentials = adminLoginRequestSchema.parse(req.body);
      const clientKey = req.ip ?? req.socket.remoteAddress ?? 'unknown';
      const session = await options.authService.login({
        username: credentials.username,
        password: credentials.password,
        clientKey,
      });

      setAdminSessionCookie(res, session.sessionId, {
        isProduction,
        ttlMs: options.env.ADMIN_SESSION_TTL_MS,
      });

      const body: ApiSuccessResponse<AdminSessionInfo> = {
        ok: true,
        data: options.authService.toSessionInfo(session),
        meta: {
          requestId: req.requestId,
          timestamp: nowIso(),
        },
      };
      res.status(200).json(body);
    }),
  );

  app.get(
    API_ROUTES.AUTH_ME,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const body: ApiSuccessResponse<AdminSessionInfo> = {
        ok: true,
        data: options.authService.toSessionInfo(req.adminSession!),
        meta: {
          requestId: req.requestId,
          timestamp: nowIso(),
        },
      };
      res.status(200).json(body);
    }),
  );

  app.post(
    API_ROUTES.AUTH_LOGOUT,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      await options.authService.logout(req.adminSession!.sessionId);
      clearAdminSessionCookie(res, isProduction);
      res.status(200).json({
        ok: true,
        data: { loggedOut: true },
        meta: {
          requestId: req.requestId,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.AUTH_CHANGE_PASSWORD,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = changePasswordSchema.parse(req.body);
      await options.authService.changePassword(payload);
      res.status(200).json({
        ok: true,
        data: { changed: true },
        meta: { requestId: req.requestId, timestamp: nowIso() },
      });
    }),
  );

  // --- Admin Command Center & System Operations ---

  app.get(
    API_ROUTES.COMMAND_CENTER_SNAPSHOT,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const [eventDoc, stateDoc, metrics, health, auditLogsDoc] = await Promise.all([
        options.storage.eventRepo.read(),
        options.storage.systemStateRepo.read(),
        options.storage.getCommandCenterMetrics(),
        buildHealthData(),
        options.storage.auditLogsRepo.read(),
      ]);

      const snapshot: CommandCenterSnapshot = {
        event: eventDoc.data,
        systemState: stateDoc.data,
        metrics,
        health,
        recentActivity: auditLogsDoc.data.slice(0, 15),
        skipAllowlist: storylineService.getSkipAllowlist(),
      };

      const body: ApiSuccessResponse<CommandCenterSnapshot> = {
        ok: true,
        data: snapshot,
        meta: {
          requestId: req.requestId,
          stateVersion: stateDoc.data.stateVersion,
          timestamp: nowIso(),
        },
      };
      res.status(200).json(body);
    }),
  );

  app.post(
    API_ROUTES.SYSTEM_BACKUP,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const result = await options.storage.createFullBackup('admin-trigger');
      res.status(200).json({
        ok: true,
        data: {
          timestamp: result.timestamp,
          fileCount: result.filesBackedUp.length,
        },
        meta: {
          requestId: req.requestId,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.get(
    API_ROUTES.SYSTEM_BACKUPS,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const data = await options.storage.listBackups();
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.SYSTEM_RESET,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      // Auto-backup before resetting event progress
      const backup = await options.storage.createFullBackup('pre-reset');
      const now = nowIso();

      await options.storage.lockManager.withLock('global-command-bus', async () => {
        const evDoc = await options.storage.eventRepo.read();
        await options.storage.eventRepo.write({
          ...evDoc.data,
          status: 'DRAFT',
          updatedAt: now,
        });

        await options.storage.participantsRepo.update((list) =>
          list.map((p) => ({
            ...p,
            participationStatus: 'ELIGIBLE',
            completedSessionId: null,
            updatedAt: now,
          })),
        );

        await options.storage.rewardsRepo.update((list) =>
          list.map((r) => ({
            ...r,
            availableQuantity: r.totalQuantity,
            reservedQuantity: 0,
            revealedQuantity: 0,
            awardedQuantity: 0,
            updatedAt: now,
          })),
        );

        await Promise.all([
          options.storage.playerSessionsRepo.write([]),
          options.storage.rewardReservationsRepo.write([]),
          options.storage.stopChallengeResultsRepo.write([]),
        ]);

        await options.storage.systemStateRepo.write({
          stateVersion: 0,
          eventStatus: 'DRAFT',
          currentScene: 'MISSION_INITIALIZATION',
          activeEventCode: evDoc.data.eventCode,
          activePlayerSessionId: null,
          activeMiniGameSessionId: null,
          lastCommandId: null,
          emergencyPaused: false,
          emergencyPauseSnapshot: null,
          processedCommandIds: [],
        });

        await options.storage.appendAuditLog({
          actor: 'ADMIN',
          action: 'EVENT_RESET_BY_ADMIN',
          entityType: 'event',
          stateVersion: 0,
          metadata: { backupFileCount: backup.filesBackedUp.length },
        });
      });

      const evDoc = await options.storage.eventRepo.read();
      const snapshot = await options.storage.getPresentationSnapshot(evDoc.data.eventCode);
      options.broadcaster?.emitEvent('event:state_updated', snapshot);

      res.status(200).json({
        ok: true,
        data: { reset: true, backupTimestamp: backup.timestamp },
        meta: { requestId: req.requestId, stateVersion: 0, timestamp: nowIso() },
      });
    }),
  );

  app.patch(
    API_ROUTES.EVENT_CONFIG,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const patch = updateEventConfigSchema.parse(req.body);
      const updated = await options.storage.eventRepo.update((ev) => ({
        ...ev,
        ...patch,
        updatedAt: nowIso(),
      }));
      if (patch.eventCode) {
        await options.storage.systemStateRepo.update((s) => ({
          ...s,
          activeEventCode: patch.eventCode!,
        }));
      }
      await options.storage.appendAuditLog({
        actor: 'ADMIN',
        action: 'EVENT_CONFIG_UPDATED',
        entityType: 'event',
        metadata: patch,
      });
      res.status(200).json({
        ok: true,
        data: updated.data,
        meta: { requestId: req.requestId, timestamp: nowIso() },
      });
    }),
  );

  // --- Admin Event Lifecycle, Emergency Pause (Rule 1) & Skip Allowlist (Rule 2) ---

  app.get(
    API_ROUTES.STORYLINE_SKIP_ALLOWLIST,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      res.status(200).json({
        ok: true,
        data: storylineService.getSkipAllowlist(),
        meta: { requestId: req.requestId, timestamp: nowIso() },
      });
    }),
  );

  app.post(
    API_ROUTES.EVENT_START,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = stageCommandSchema.parse(req.body);
      const result = await storylineService.startEvent(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.EVENT_EMERGENCY_PAUSE,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = emergencyPauseCommandSchema.parse(req.body);
      const result = await storylineService.emergencyPause({
        commandId: payload.commandId,
        adminUsername: req.adminSession!.username,
        reason: payload.reason,
        expectedStateVersion: payload.expectedStateVersion,
      });
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.EVENT_RESUME,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = resumeCommandSchema.parse(req.body);
      const result = await storylineService.resumeEvent(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.EVENT_END,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = stageCommandSchema.parse(req.body);
      const result = await storylineService.endEvent(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.STORYLINE_CONTINUE,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = stageCommandSchema.parse(req.body);
      const result = await storylineService.continueScene(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.STORYLINE_SKIP,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = skipSceneCommandSchema.parse(req.body);
      const result = await storylineService.skipScene(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  // --- Admin Participants & Hero Summoning ---

  app.get(
    API_ROUTES.PARTICIPANTS,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const data = await participantService.list();
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.PARTICIPANTS,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = createParticipantSchema.parse(req.body);
      const data = await participantService.create(payload);
      res.status(201).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.patch(
    API_ROUTES.PARTICIPANT_BY_ID,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = updateParticipantSchema.parse(req.body);
      const data = await participantService.update(String(req.params['id']), payload);
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.delete(
    API_ROUTES.PARTICIPANT_BY_ID,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      await participantService.remove(String(req.params['id']));
      res.status(200).json({
        ok: true,
        data: { deleted: true },
        meta: { requestId: req.requestId, timestamp: nowIso() },
      });
    }),
  );

  app.post(
    API_ROUTES.PARTICIPANTS_IMPORT_CSV,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const { csvText } = importParticipantsCsvSchema.parse(req.body);
      const data = await participantService.importCsv(csvText);
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.get(
    API_ROUTES.PARTICIPANTS_EXPORT_CSV,
    requireAdminAuth,
    asyncHandler(async (_req, res) => {
      const csv = await participantService.exportCsv();
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="vacif-participants.csv"');
      res.status(200).send(csv);
    }),
  );

  app.post(
    API_ROUTES.PARTICIPANTS_SUMMON,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = stageCommandSchema.parse(req.body);
      const result = await participantService.summonNextHero(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.get(
    API_ROUTES.PLAYER_SESSIONS,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const data = await participantService.listSessions();
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  // --- Admin Challenges ---

  app.get(
    API_ROUTES.CHALLENGES,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const data = await challengeService.list();
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.CHALLENGES,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = createChallengeSchema.parse(req.body);
      const data = await challengeService.create(payload);
      res.status(201).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.patch(
    API_ROUTES.CHALLENGE_BY_ID,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = updateChallengeSchema.parse(req.body);
      const data = await challengeService.update(String(req.params['id']), payload);
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.CHALLENGE_UPLOAD_IMAGE,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = uploadChallengeImageSchema.parse(req.body);
      const extMap: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
      };
      const ext = extMap[payload.mimeType] ?? 'png';
      const cleanedBase64 = payload.dataBase64.replace(/^data:image\/[a-z+]+;base64,/i, '');
      const buffer = Buffer.from(cleanedBase64, 'base64');
      if (buffer.byteLength === 0 || buffer.byteLength > 3 * 1024 * 1024) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Mission image must be between 1 byte and 3 MB',
          },
          meta: { requestId: req.requestId, timestamp: nowIso() },
        });
        return;
      }

      const missionsDir = path.join(options.storage.rootDir, 'uploads', 'missions');
      await fs.mkdir(missionsDir, { recursive: true });
      const fileName = `${generateId('img')}.${ext}`;
      await fs.writeFile(path.join(missionsDir, fileName), buffer);

      const url = `/uploads/missions/${fileName}`;
      res.status(201).json({
        ok: true,
        data: { url, sizeBytes: buffer.byteLength, mimeType: payload.mimeType },
        meta: { requestId: req.requestId, timestamp: nowIso() },
      });
    }),
  );

  app.post(
    API_ROUTES.CHALLENGE_COMPLETE,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = stageCommandSchema.parse(req.body);
      const result = await challengeService.completeChallenge(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  // --- Admin Rewards & Inventory ---

  app.get(
    API_ROUTES.REWARDS,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const data = await rewardService.list();
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.REWARDS,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = createRewardSchema.parse(req.body);
      const data = await rewardService.create(payload);
      res.status(201).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.patch(
    API_ROUTES.REWARD_BY_ID,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = updateRewardSchema.parse(req.body);
      const data = await rewardService.update(String(req.params['id']), payload);
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.get(
    API_ROUTES.REWARD_RESERVATIONS,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const data = await rewardService.listReservations();
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.REWARD_REVEAL,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = stageCommandSchema.parse(req.body);
      const result = await rewardService.revealReward(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.REWARD_AWARD,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = stageCommandSchema.parse(req.body);
      const result = await rewardService.awardReward(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  // --- Admin Media Library & Reports ---

  app.get(
    API_ROUTES.MEDIA_ASSETS,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const doc = await options.storage.mediaAssetsRepo.read();
      res.status(200).json({ ok: true, data: doc.data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.MEDIA_ASSETS,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = createMediaAssetSchema.parse(req.body);
      const asset: MediaAssetRecord = {
        id: generateId('med'),
        ...payload,
        createdAt: nowIso(),
      };
      await options.storage.mediaAssetsRepo.update((list) => [asset, ...list]);
      await options.storage.appendAuditLog({
        actor: 'ADMIN',
        action: 'MEDIA_ASSET_REGISTERED',
        entityType: 'media',
        entityId: asset.id,
        metadata: { category: asset.category, objectKey: asset.objectKey },
      });
      res.status(201).json({ ok: true, data: asset, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.delete(
    API_ROUTES.MEDIA_ASSET_BY_ID,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const id = String(req.params['id']);
      await options.storage.mediaAssetsRepo.update((list) => list.filter((a) => a.id !== id));
      res.status(200).json({ ok: true, data: { deleted: true }, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.get(
    API_ROUTES.REPORTS_SUMMARY,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const [metrics, participantsDoc, rewardsDoc, reservationsDoc, auditLogsDoc] =
        await Promise.all([
          options.storage.getCommandCenterMetrics(),
          options.storage.participantsRepo.read(),
          options.storage.rewardsRepo.read(),
          options.storage.rewardReservationsRepo.read(),
          options.storage.auditLogsRepo.read(),
        ]);

      const data: ReportsSummary = {
        generatedAt: nowIso(),
        metrics,
        participants: participantsDoc.data,
        rewards: rewardsDoc.data,
        reservations: reservationsDoc.data,
        recentAuditLogs: auditLogsDoc.data.slice(0, 100),
      };

      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.STOP_CHALLENGE_START,
    asyncHandler(async (req, res) => {
      eventCodeSchema.parse(req.params['eventCode']);
      const payload = stopChallengeStartSchema.parse(req.body);
      const result = await stopChallengeService.start(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.post(
    API_ROUTES.STOP_CHALLENGE_STOP,
    asyncHandler(async (req, res) => {
      eventCodeSchema.parse(req.params['eventCode']);
      const payload = stopChallengeStopSchema.parse(req.body);
      const result = await stopChallengeService.stop(payload);
      res.status(200).json({
        ok: true,
        data: result.data,
        meta: {
          requestId: req.requestId,
          stateVersion: result.state.stateVersion,
          idempotentReplay: result.idempotentReplay,
          timestamp: nowIso(),
        },
      });
    }),
  );

  app.get(
    API_ROUTES.STOP_CHALLENGE_CONFIG,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      res.status(200).json({
        ok: true,
        data: stopChallengeService.getConfig(),
        meta: { requestId: req.requestId, timestamp: nowIso() },
      });
    }),
  );

  app.get(
    API_ROUTES.STOP_CHALLENGE_RESULTS,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const data = await stopChallengeService.listResults();
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.get(
    API_ROUTES.RANKINGS_TOP3,
    asyncHandler(async (req, res) => {
      const results = await stopChallengeService.listResults();
      const data = computeGlobalTop3(results);
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.get(
    API_ROUTES.MINI_GAMES,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const data = await miniGameService.listGames();
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.MINI_GAMES,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = createMiniGameSchema.parse(req.body);
      const data = await miniGameService.createGame(payload);
      res.status(201).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.get(
    API_ROUTES.MINI_GAME_RESULTS,
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const miniGameId =
        typeof req.query['miniGameId'] === 'string' ? req.query['miniGameId'] : undefined;
      const data = await miniGameService.listResults(miniGameId);
      res.status(200).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.post(
    API_ROUTES.MINI_GAME_RESULTS,
    requireAdminAuth,
    requireCsrfToken,
    asyncHandler(async (req, res) => {
      const payload = recordMiniGameResultSchema.parse(req.body);
      const data = await miniGameService.recordResult(payload);
      res.status(201).json({ ok: true, data, meta: { requestId: req.requestId, timestamp: nowIso() } });
    }),
  );

  app.use(notFoundHandler);
  app.use(createErrorHandler(options.logger));

  return app;
}
