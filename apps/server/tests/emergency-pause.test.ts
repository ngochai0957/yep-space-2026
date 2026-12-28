import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  API_ROUTES,
  ERROR_CODES,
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

describe('RULE 1 — Emergency Pause Overlay & Restart Recovery', () => {
  let tempRoot: string;
  let emittedEvents: Array<{ eventName: string; payload: unknown }>;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-epause-test-'));
    emittedEvents = [];
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  async function bootServerInstance() {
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
      broadcaster: {
        emitEvent: (eventName, payload) => {
          emittedEvents.push({ eventName, payload });
        },
      },
    });

    const agent = request.agent(app);
    const loginRes = await agent
      .post(API_ROUTES.AUTH_LOGIN)
      .send({ username: 'admin', password: 'TestPassword2026!' })
      .expect(200);

    return {
      app,
      agent,
      storage,
      csrfToken: loginRes.body.data.csrfToken as string,
    };
  }

  it('preserves scene, player session, challenge, reward reservation across pause & backend restart, blocks commands, and resumes cleanly', async () => {
    const server1 = await bootServerInstance();
    const { agent, csrfToken } = server1;

    // Seed participant, challenge, and reward
    await agent
      .post(API_ROUTES.PARTICIPANTS)
      .set('x-csrf-token', csrfToken)
      .send({ employeeCode: 'EMP001', fullName: 'Captain Nova', department: 'Engineering' })
      .expect(201);

    const challengeRes = await agent
      .post(API_ROUTES.CHALLENGES)
      .set('x-csrf-token', csrfToken)
      .send({ name: 'Nebula Trivia', description: 'Answer cosmic questions' })
      .expect(201);
    const challengeId = challengeRes.body.data.id as string;

    const rewardRes = await agent
      .post(API_ROUTES.REWARDS)
      .set('x-csrf-token', csrfToken)
      .send({ name: 'Quantum Core Artifact', totalQuantity: 1 })
      .expect(201);
    const rewardId = rewardRes.body.data.id as string;

    // Progress stage: Start -> Continue to HERO_SUMMONING -> Summon -> Continue to MISSION_SELECTION -> Select -> Complete -> Reserve Reward
    await agent
      .post(API_ROUTES.EVENT_START)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_start_1' })
      .expect(200);

    await agent
      .post(API_ROUTES.STORYLINE_CONTINUE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_cont_1' })
      .expect(200);

    const summonRes = await agent
      .post(API_ROUTES.PARTICIPANTS_SUMMON)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_summon_1' })
      .expect(200);
    const sessionId = summonRes.body.data.session.id as string;

    await agent
      .post(API_ROUTES.STORYLINE_CONTINUE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_cont_2' })
      .expect(200);

    await agent
      .post(presentationChallengeSelectPath('VACIF2026'))
      .send({ commandId: 'cmd_select_msn_1', challengeId })
      .expect(200);

    await agent
      .post(API_ROUTES.CHALLENGE_COMPLETE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_complete_msn_1' })
      .expect(200);

    const reserveRes = await agent
      .post(presentationRewardReservePath('VACIF2026'))
      .send({ commandId: 'cmd_reserve_rwd_1', rewardId })
      .expect(200);
    const reservationId = reserveRes.body.data.reservation.id as string;

    // Now on REWARD_REVEAL with active player, challenge, and reserved reward
    const pauseRes = await agent
      .post(API_ROUTES.EVENT_EMERGENCY_PAUSE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_epause_1', reason: 'Audio check on main stage' })
      .expect(200);

    expect(pauseRes.body.data.state.emergencyPaused).toBe(true);
    expect(pauseRes.body.data.snapshot.preservedScene).toBe('REWARD_REVEAL');
    expect(pauseRes.body.data.snapshot.preservedPlayerSessionId).toBe(sessionId);
    expect(pauseRes.body.data.snapshot.preservedChallengeId).toBe(challengeId);
    expect(pauseRes.body.data.snapshot.preservedRewardReservationId).toBe(reservationId);
    expect(
      emittedEvents.some((e) => e.eventName === SOCKET_EVENTS.SERVER_EMERGENCY_PAUSED),
    ).toBe(true);

    // Presentation snapshot shows Emergency Pause overlay WITHOUT resetting scene or losing hero info
    const presSnap = await agent.get(presentationSnapshotPath('VACIF2026')).expect(200);
    expect(presSnap.body.data.emergencyPaused).toBe(true);
    expect(presSnap.body.data.emergencyPauseReason).toBe('Audio check on main stage');
    expect(presSnap.body.data.currentScene).toBe('REWARD_REVEAL');
    expect(presSnap.body.data.activePlayerName).toBe('Captain Nova');
    expect(presSnap.body.data.activeRewardName).toBe('Quantum Core Artifact');
    expect(presSnap.body.data.activeRewardStatus).toBe('RESERVED');

    // Business commands are strictly blocked during Emergency Pause
    const blockedReveal = await agent
      .post(API_ROUTES.REWARD_REVEAL)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_reveal_blocked' })
      .expect(409);
    expect(blockedReveal.body.error.code).toBe(ERROR_CODES.EMERGENCY_PAUSED);

    const blockedContinue = await agent
      .post(API_ROUTES.STORYLINE_CONTINUE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_continue_blocked' })
      .expect(409);
    expect(blockedContinue.body.error.code).toBe(ERROR_CODES.EMERGENCY_PAUSED);

    // Duplicate Emergency Pause (same commandId = idempotent replay; new commandId = 409)
    const dupSameId = await agent
      .post(API_ROUTES.EVENT_EMERGENCY_PAUSE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_epause_1', reason: 'Audio check on main stage' })
      .expect(200);
    expect(dupSameId.body.meta.idempotentReplay).toBe(true);

    const dupNewId = await agent
      .post(API_ROUTES.EVENT_EMERGENCY_PAUSE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_epause_duplicate_new', reason: 'Second pause' })
      .expect(409);
    expect(dupNewId.body.error.code).toBe(ERROR_CODES.EMERGENCY_PAUSED);

    // SIMULATE BACKEND RESTART: boot fresh StorageManager + Express app from same tempRoot
    const server2 = await bootServerInstance();
    const stateAfterRestart = await server2.agent.get(API_ROUTES.SYSTEM_STATE).expect(200);
    expect(stateAfterRestart.body.data.emergencyPaused).toBe(true);
    expect(stateAfterRestart.body.data.eventStatus).toBe('PAUSED');
    expect(stateAfterRestart.body.data.currentScene).toBe('REWARD_REVEAL');
    expect(stateAfterRestart.body.data.emergencyPauseSnapshot.previousEventStatus).toBe('RUNNING');

    // Verify reward reservation still intact after restart
    const rewardsAfterRestart = await server2.agent.get(API_ROUTES.REWARDS).expect(200);
    expect(rewardsAfterRestart.body.data[0].availableQuantity).toBe(0);
    expect(rewardsAfterRestart.body.data[0].reservedQuantity).toBe(1);

    // Resume on restarted server restores exact pre-pause status & scene
    const resumeRes = await server2.agent
      .post(API_ROUTES.EVENT_RESUME)
      .set('x-csrf-token', server2.csrfToken)
      .send({ commandId: 'cmd_resume_1' })
      .expect(200);

    expect(resumeRes.body.data.emergencyPaused).toBe(false);
    expect(resumeRes.body.data.eventStatus).toBe('RUNNING');
    expect(resumeRes.body.data.currentScene).toBe('REWARD_REVEAL');
    expect(resumeRes.body.data.activePlayerSessionId).toBe(sessionId);
    expect(emittedEvents.some((e) => e.eventName === SOCKET_EVENTS.SERVER_RESUMED)).toBe(true);
  });
});
