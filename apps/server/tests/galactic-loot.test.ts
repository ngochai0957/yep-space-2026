import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  API_ROUTES,
  SOCKET_EVENTS,
  presentationChallengeSelectPath,
  presentationRewardReservePath,
  presentationSnapshotPath,
} from '@vacif/contracts';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { StorageManager } from '../src/infrastructure/json-storage/storage-manager.js';
import { AuthService } from '../src/modules/auth/auth-service.js';
import { createLogger } from '../src/shared/logger.js';

describe('Phase 2+ — Galactic Loot Experience Acceptance Tests', () => {
  let tempRoot: string;
  let storage: StorageManager;
  let csrfToken: string;
  let agent: ReturnType<typeof request.agent>;
  let emittedEvents: Array<{ eventName: string; payload: unknown }>;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-galactic-loot-'));
    storage = new StorageManager({ rootDir: tempRoot });
    await storage.initialize();
    emittedEvents = [];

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
      broadcaster: {
        emitEvent(eventName, payload) {
          emittedEvents.push({ eventName, payload });
        },
        getConnectedCounts() {
          return { presentationClients: 1, adminClients: 1, totalClients: 2 };
        },
      },
    });

    agent = request.agent(app);
    const loginRes = await agent.post(API_ROUTES.AUTH_LOGIN).send({
      username: 'admin',
      password: 'TestPassword2026!',
    });
    expect(loginRes.status).toBe(200);
    csrfToken = loginRes.body.data.csrfToken;
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  async function reachLootSelectionScene(cmdPrefix: string) {
    await agent
      .post(API_ROUTES.PARTICIPANTS)
      .set('x-csrf-token', csrfToken)
      .send({ employeeCode: 'H001', fullName: 'Hero Alpha', department: 'Engineering' });

    const mRes = await agent
      .post(API_ROUTES.CHALLENGES)
      .set('x-csrf-token', csrfToken)
      .send({ name: 'Mission One', description: 'Test mission', active: true });
    const challengeId = mRes.body.data.id as string;

    await agent.post(API_ROUTES.EVENT_START).set('x-csrf-token', csrfToken).send({ commandId: `${cmdPrefix}-start` }).expect(200);
    await agent.post(API_ROUTES.STORYLINE_CONTINUE).set('x-csrf-token', csrfToken).send({ commandId: `${cmdPrefix}-c1` }).expect(200);
    await agent.post(API_ROUTES.PARTICIPANTS_SUMMON).set('x-csrf-token', csrfToken).send({ commandId: `${cmdPrefix}-summon` }).expect(200);
    await agent.post(API_ROUTES.STORYLINE_CONTINUE).set('x-csrf-token', csrfToken).send({ commandId: `${cmdPrefix}-confirm` }).expect(200);
    await agent.post(presentationChallengeSelectPath('VACIF2026')).send({ commandId: `${cmdPrefix}-msel`, challengeId }).expect(200);
    await agent.post(API_ROUTES.CHALLENGE_COMPLETE).set('x-csrf-token', csrfToken).send({ commandId: `${cmdPrefix}-mcomp` }).expect(200);
  }

  it('supports 15 configured rewards with optional metadata, rejects zero-stock, and enforces RESERVED -> REVEALED -> AWARDED lifecycle', async () => {
    // Seed 15 rewards (last one has 1 stock, and we also test 0-stock after reservation)
    const rewardIds: string[] = [];
    for (let i = 1; i <= 15; i++) {
      const res = await agent
        .post(API_ROUTES.REWARDS)
        .set('x-csrf-token', csrfToken)
        .send({
          name: `Artifact #${i}`,
          description: `Cosmic reward ${i}`,
          imageUrl: i % 2 === 0 ? '/assets/hero-avatars/v1/cyber-hero-01.jpg' : null,
          rarity: i === 1 ? 'LEGENDARY' : i <= 4 ? 'EPIC' : null,
          rewardCode: i === 1 ? 'GALAXY-001' : null,
          deliveryInstructions: i === 1 ? 'Claim at Stage Desk A' : null,
          revealDurationMs: 2400,
          totalQuantity: 1,
          active: true,
        });
      expect(res.status).toBe(201);
      rewardIds.push(res.body.data.id as string);
    }

    await reachLootSelectionScene('loot1');

    // Snapshot exposes all 15 dynamic rewards
    const snap1 = await agent.get(presentationSnapshotPath('VACIF2026'));
    expect(snap1.status).toBe(200);
    expect(snap1.body.data.currentScene).toBe('GALACTIC_LOOT_SELECTION');
    expect(snap1.body.data.availableRewards).toHaveLength(15);

    const targetRewardId = rewardIds[0]!;

    // Concurrent reservation attempts: 1 succeeds, duplicate/concurrent with different commandId fails
    const [r1, r2] = await Promise.all([
      agent.post(presentationRewardReservePath('VACIF2026')).send({
        commandId: 'resv-concurrent-a',
        rewardId: targetRewardId,
      }),
      agent.post(presentationRewardReservePath('VACIF2026')).send({
        commandId: 'resv-concurrent-b',
        rewardId: targetRewardId,
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Duplicate confirmation with same commandId replays idempotently
    const replay = await agent.post(presentationRewardReservePath('VACIF2026')).send({
      commandId: r1.status === 200 ? 'resv-concurrent-a' : 'resv-concurrent-b',
      rewardId: targetRewardId,
    });
    expect(replay.status).toBe(200);

    // Snapshot is now REWARD_REVEAL with status RESERVED (NOT REVEALED or AWARDED)
    const snapReserved = await agent.get(presentationSnapshotPath('VACIF2026'));
    expect(snapReserved.body.data.currentScene).toBe('REWARD_REVEAL');
    expect(snapReserved.body.data.activeRewardStatus).toBe('RESERVED');
    expect(snapReserved.body.data.activeReward?.rewardCode).toBe('GALAXY-001');
    expect(snapReserved.body.data.activeReward?.rarity).toBe('LEGENDARY');

    // Cannot AWARD before REVEAL
    const premAward = await agent
      .post(API_ROUTES.REWARD_AWARD)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'premature-award' });
    expect(premAward.status).toBe(409);

    // Admin triggers REVEAL -> status becomes REVEALED (NOT AWARDED!)
    const revRes = await agent
      .post(API_ROUTES.REWARD_REVEAL)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'admin-reveal-1' });
    expect(revRes.status).toBe(200);
    expect(revRes.body.data.reservation.status).toBe('REVEALED');

    // Emergency Pause during REVEALED preserves scene & activeRewardStatus
    const pauseRes = await agent
      .post(API_ROUTES.EVENT_EMERGENCY_PAUSE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'pause-during-reveal', reason: 'Stage check' });
    expect(pauseRes.status).toBe(200);

    const snapPaused = await agent.get(presentationSnapshotPath('VACIF2026'));
    expect(snapPaused.body.data.emergencyPaused).toBe(true);
    expect(snapPaused.body.data.currentScene).toBe('REWARD_REVEAL');
    expect(snapPaused.body.data.activeRewardStatus).toBe('REVEALED');

    await agent
      .post(API_ROUTES.EVENT_RESUME)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'resume-after-reveal' });

    // Admin explicitly confirms AWARDED
    const awardRes = await agent
      .post(API_ROUTES.REWARD_AWARD)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'admin-award-1' });
    expect(awardRes.status).toBe(200);
    expect(awardRes.body.data.reservation.status).toBe('AWARDED');

    // Verify inventory counters & realtime broadcasts
    const rewardsList = await agent.get(API_ROUTES.REWARDS);
    const updatedTarget = (rewardsList.body.data as Array<{ id: string; availableQuantity: number; awardedQuantity: number }>).find(
      (r) => r.id === targetRewardId,
    );
    expect(updatedTarget?.availableQuantity).toBe(0);
    expect(updatedTarget?.awardedQuantity).toBe(1);

    const eventNames = emittedEvents.map((e) => e.eventName);
    expect(eventNames).toContain(SOCKET_EVENTS.SERVER_REWARD_RESERVED);
    expect(eventNames).toContain(SOCKET_EVENTS.SERVER_REWARD_REVEALED);
    expect(eventNames).toContain(SOCKET_EVENTS.SERVER_REWARD_AWARDED);
  });
});
