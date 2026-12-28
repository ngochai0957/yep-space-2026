import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  API_ROUTES,
  presentationStopStartPath,
  presentationStopStopPath,
  type StopChallengeEngine,
} from '@vacif/contracts';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { ConfigurableStopChallengeEngine } from '../src/core/scoring-engine/stop-challenge-engine.js';
import { StorageManager } from '../src/infrastructure/json-storage/storage-manager.js';
import { AuthService } from '../src/modules/auth/auth-service.js';
import { createLogger } from '../src/shared/logger.js';

describe('Phase 5 Game Engine — StopChallengeEngine, Top 3 Ranking & Independent Mini-Games', () => {
  let tempRoot: string;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-game-test-'));
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  async function setupApp(customEngine?: StopChallengeEngine) {
    const storage = new StorageManager({ rootDir: tempRoot });
    await storage.initialize();
    const authService = new AuthService({
      storage,
      initialUsername: 'admin',
      initialPassword: 'TestPassword2026!',
      sessionTtlMs: 60 * 60 * 1000,
      rateLimitMax: 20,
      rateLimitWindowMs: 60 * 1000,
    });
    await authService.ensureAdminAccount();

    const app = createApp({
      env: loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }),
      logger: createLogger('silent'),
      storage,
      authService,
      stopChallengeEngine: customEngine,
    });

    const agent = request.agent(app);
    const loginRes = await agent
      .post(API_ROUTES.AUTH_LOGIN)
      .send({ username: 'admin', password: 'TestPassword2026!' })
      .expect(200);

    return { storage, agent, csrfToken: loginRes.body.data.csrfToken as string };
  }

  it('evaluates precision scores accurately including exact hit, near hit, and timeout invalidity', () => {
    const engine = new ConfigurableStopChallengeEngine({
      targetSeconds: 10.0,
      maxSeconds: 20.0,
      maxScore: 10_000,
    });

    const exact = engine.evaluate({
      sessionId: 's1',
      participantId: 'p1',
      startedAt: '2026-12-27T00:00:00.000Z',
      stoppedAt: '2026-12-27T00:00:10.000Z',
      serverElapsedMs: 10_000,
    });
    expect(exact.isValid).toBe(true);
    expect(exact.score).toBe(10_000);
    expect(exact.displayValue).toBe(10);

    const near = engine.evaluate({
      sessionId: 's2',
      participantId: 'p2',
      startedAt: '2026-12-27T00:00:00.000Z',
      stoppedAt: '2026-12-27T00:00:09.850Z',
      serverElapsedMs: 9_850,
    });
    expect(near.isValid).toBe(true);
    expect(near.score).toBe(9_850);
    expect(near.displayValue).toBe(9.85);

    const timedOut = engine.evaluate({
      sessionId: 's3',
      participantId: 'p3',
      startedAt: '2026-12-27T00:00:00.000Z',
      stoppedAt: '2026-12-27T00:00:25.000Z',
      serverElapsedMs: 25_000,
    });
    expect(timedOut.isValid).toBe(false);
    expect(timedOut.score).toBe(0);
  });

  it('executes default ENERGY_REACTOR_PRECISION_v1 end-to-end, rejects duplicate Stop, and keeps Mini-Games isolated from Top 3', async () => {
    const { storage, agent, csrfToken } = await setupApp();

    const cfgRes = await agent.get(API_ROUTES.STOP_CHALLENGE_CONFIG).expect(200);
    expect(cfgRes.body.data.specConfirmed).toBe(true);
    expect(cfgRes.body.data.algorithmVersion).toBe('ENERGY_REACTOR_PRECISION_v1');
    expect(cfgRes.body.data.targetValue).toBe(10);

    const pRes = await agent
      .post(API_ROUTES.PARTICIPANTS)
      .set('x-csrf-token', csrfToken)
      .send({ employeeCode: 'S02', fullName: 'Champion Vega', department: 'Space' })
      .expect(201);

    await storage.playerSessionsRepo.write([
      {
        id: 'sess_stop_2',
        participantId: pRes.body.data.id,
        status: 'STOP_CHALLENGE_READY',
        challengeId: null,
        challengeSelectedAt: null,
        challengeCompletedAt: null,
        rewardReservationId: null,
        rewardId: null,
        stopChallengeResultId: null,
        summonedAt: new Date().toISOString(),
        completedAt: null,
        updatedAt: new Date().toISOString(),
      },
    ]);

    await storage.systemStateRepo.write({
      stateVersion: 1,
      eventStatus: 'RUNNING',
      currentScene: 'STOP_CHALLENGE',
      activeEventCode: 'VACIF2026',
      activePlayerSessionId: 'sess_stop_2',
      activeMiniGameSessionId: null,
      lastCommandId: null,
      emergencyPaused: false,
      emergencyPauseSnapshot: null,
      processedCommandIds: [],
    });

    await agent
      .post(presentationStopStartPath('VACIF2026'))
      .send({ commandId: 'cmd_live_start' })
      .expect(200);

    const stop1 = await agent
      .post(presentationStopStopPath('VACIF2026'))
      .send({ commandId: 'cmd_live_stop_1' })
      .expect(200);
    expect(stop1.body.data.result.finalized).toBe(true);
    expect(stop1.body.data.result.isValid).toBe(true);
    expect(typeof stop1.body.data.result.score).toBe('number');
    expect(stop1.body.data.result.algorithmVersion).toBe('ENERGY_REACTOR_PRECISION_v1');

    // Second Stop command with new commandId is rejected (cannot alter finalized score)
    await agent
      .post(presentationStopStopPath('VACIF2026'))
      .send({ commandId: 'cmd_live_stop_2' })
      .expect(409);

    // Record a higher score in an independent Mini-Game
    const mgRes = await agent
      .post(API_ROUTES.MINI_GAMES)
      .set('x-csrf-token', csrfToken)
      .send({ code: 'COSMIC_QUIZ', name: 'Cosmic Quiz' })
      .expect(201);

    await agent
      .post(API_ROUTES.MINI_GAME_RESULTS)
      .set('x-csrf-token', csrfToken)
      .send({ miniGameId: mgRes.body.data.id, participantName: 'Mini Game Winner', score: 99999 })
      .expect(201);

    // Global Top 3 contains ONLY Stop Challenge results, NEVER Mini-Game results
    const top3Res = await agent.get(API_ROUTES.RANKINGS_TOP3).expect(200);
    expect(top3Res.body.data).toHaveLength(1);
    expect(top3Res.body.data[0].participantName).toBe('Champion Vega');
  });
});
