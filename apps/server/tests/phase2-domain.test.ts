import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  API_ROUTES,
  ERROR_CODES,
  presentationChallengeSelectPath,
  presentationRewardReservePath,
} from '@vacif/contracts';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { StorageManager } from '../src/infrastructure/json-storage/storage-manager.js';
import { AuthService } from '../src/modules/auth/auth-service.js';
import { createLogger } from '../src/shared/logger.js';

describe('Phase 2 Domain Core — Participants, Challenges, Rewards Concurrency', () => {
  let tempRoot: string;
  let storage: StorageManager;
  let csrfToken: string;
  let agent: ReturnType<typeof request.agent>;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-domain-test-'));
    storage = new StorageManager({ rootDir: tempRoot });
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
    });

    agent = request.agent(app);
    const loginRes = await agent
      .post(API_ROUTES.AUTH_LOGIN)
      .send({ username: 'admin', password: 'TestPassword2026!' })
      .expect(200);
    csrfToken = loginRes.body.data.csrfToken as string;
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  it('enforces single-turn hero summoning, forbids deleting played heroes, and rejects duplicate reward reservation on last stock unit', async () => {
    const p1 = await agent
      .post(API_ROUTES.PARTICIPANTS)
      .set('x-csrf-token', csrfToken)
      .send({ employeeCode: 'H001', fullName: 'Hero Alpha', department: 'Core' })
      .expect(201);
    const participantId = p1.body.data.id as string;

    const c1 = await agent
      .post(API_ROUTES.CHALLENGES)
      .set('x-csrf-token', csrfToken)
      .send({ name: 'Zero-G Sprint', description: 'Complete stage mission' })
      .expect(201);
    const challengeId = c1.body.data.id as string;

    const r1 = await agent
      .post(API_ROUTES.REWARDS)
      .set('x-csrf-token', csrfToken)
      .send({ name: 'Last Cosmic Relic', totalQuantity: 1 })
      .expect(201);
    const rewardId = r1.body.data.id as string;

    // Start -> Continue to HERO_SUMMONING -> Summon
    await agent
      .post(API_ROUTES.EVENT_START)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_d_start' })
      .expect(200);
    await agent
      .post(API_ROUTES.STORYLINE_CONTINUE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_d_c1' })
      .expect(200);
    await agent
      .post(API_ROUTES.PARTICIPANTS_SUMMON)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_d_summon' })
      .expect(200);

    // Deleting participated hero is forbidden
    const delRes = await agent
      .delete(`${API_ROUTES.PARTICIPANTS}/${participantId}`)
      .set('x-csrf-token', csrfToken)
      .expect(409);
    expect(delRes.body.error.code).toBe(ERROR_CODES.PARTICIPANT_ALREADY_PLAYED);

    // Advance to MISSION_SELECTION & select challenge
    await agent
      .post(API_ROUTES.STORYLINE_CONTINUE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_d_c2' })
      .expect(200);

    await agent
      .post(presentationChallengeSelectPath('VACIF2026'))
      .send({ commandId: 'cmd_d_sel_1', challengeId })
      .expect(200);

    // Complete challenge -> GALACTIC_LOOT_SELECTION
    await agent
      .post(API_ROUTES.CHALLENGE_COMPLETE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_d_comp' })
      .expect(200);

    // Concurrent last-unit reward reservation race test: 2 different commandIds simultaneously
    const [resA, resB] = await Promise.all([
      agent
        .post(presentationRewardReservePath('VACIF2026'))
        .send({ commandId: 'cmd_race_A', rewardId }),
      agent
        .post(presentationRewardReservePath('VACIF2026'))
        .send({ commandId: 'cmd_race_B', rewardId }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Cannot award before reveal
    const awardBeforeReveal = await agent
      .post(API_ROUTES.REWARD_AWARD)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_award_too_early' })
      .expect(409);
    expect(awardBeforeReveal.body.error.code).toBe(ERROR_CODES.INVALID_STATE_TRANSITION);

    // RESERVED -> REVEALED -> AWARDED
    await agent
      .post(API_ROUTES.REWARD_REVEAL)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_reveal_ok' })
      .expect(200);

    const awardRes = await agent
      .post(API_ROUTES.REWARD_AWARD)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_award_ok' })
      .expect(200);
    expect(awardRes.body.data.reservation.status).toBe('AWARDED');

    const rewardsFinal = await agent.get(API_ROUTES.REWARDS).expect(200);
    expect(rewardsFinal.body.data[0].availableQuantity).toBe(0);
    expect(rewardsFinal.body.data[0].reservedQuantity).toBe(0);
    expect(rewardsFinal.body.data[0].revealedQuantity).toBe(0);
    expect(rewardsFinal.body.data[0].awardedQuantity).toBe(1);
  });
});
