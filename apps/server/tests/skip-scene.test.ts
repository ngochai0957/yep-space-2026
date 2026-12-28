import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_ROUTES, ERROR_CODES, SOCKET_EVENTS } from '@vacif/contracts';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { StorageManager } from '../src/infrastructure/json-storage/storage-manager.js';
import { AuthService } from '../src/modules/auth/auth-service.js';
import { createLogger } from '../src/shared/logger.js';

describe('RULE 2 — Skip Scene Allowlist & Guards', () => {
  let tempRoot: string;
  let storage: StorageManager;
  let csrfToken: string;
  let agent: ReturnType<typeof request.agent>;
  let emittedEvents: Array<{ eventName: string; payload: unknown }>;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-skip-test-'));
    emittedEvents = [];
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
      broadcaster: {
        emitEvent: (eventName, payload) => {
          emittedEvents.push({ eventName, payload });
        },
      },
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

  it('rejects skip when event status does not permit skip (DRAFT)', async () => {
    const res = await agent
      .post(API_ROUTES.STORYLINE_SKIP)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_skip_draft', expectedStateVersion: 0 })
      .expect(409);

    expect(res.body.error.code).toBe(ERROR_CODES.INVALID_STATE_TRANSITION);
    expect(emittedEvents.filter((e) => e.eventName === SOCKET_EVENTS.SERVER_SCENE_CHANGED)).toHaveLength(0);
  });

  it('allows skipping an allowlisted scene (MISSION_INITIALIZATION -> HERO_SUMMONING) and prevents duplicate skip', async () => {
    const startRes = await agent
      .post(API_ROUTES.EVENT_START)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_start_skip_1' })
      .expect(200);
    const stateVersion = startRes.body.meta.stateVersion as number;

    const skipRes = await agent
      .post(API_ROUTES.STORYLINE_SKIP)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_skip_intro', expectedStateVersion: stateVersion })
      .expect(200);

    expect(skipRes.body.data.previousScene).toBe('MISSION_INITIALIZATION');
    expect(skipRes.body.data.currentScene).toBe('HERO_SUMMONING');

    // Duplicate skip with same commandId replays idempotently without skipping again
    const dupRes = await agent
      .post(API_ROUTES.STORYLINE_SKIP)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_skip_intro', expectedStateVersion: stateVersion })
      .expect(200);
    expect(dupRes.body.meta.idempotentReplay).toBe(true);
    expect(dupRes.body.data.currentScene).toBe('HERO_SUMMONING');
  });

  it('rejects skipping a mandatory business scene (HERO_SUMMONING)', async () => {
    await agent
      .post(API_ROUTES.EVENT_START)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_start_mand' })
      .expect(200);

    const contRes = await agent
      .post(API_ROUTES.STORYLINE_CONTINUE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_to_summon' })
      .expect(200);
    const stateVersion = contRes.body.meta.stateVersion as number;

    emittedEvents = [];
    const skipRes = await agent
      .post(API_ROUTES.STORYLINE_SKIP)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_skip_mandatory', expectedStateVersion: stateVersion })
      .expect(409);

    expect(skipRes.body.error.code).toBe(ERROR_CODES.MANDATORY_SCENE_SKIP_FORBIDDEN);
    expect(emittedEvents).toHaveLength(0);
  });

  it('rejects skipping a non-allowlisted scene (NEXT_HERO)', async () => {
    await storage.systemStateRepo.write({
      stateVersion: 5,
      eventStatus: 'RUNNING',
      currentScene: 'NEXT_HERO',
      activeEventCode: 'VACIF2026',
      activePlayerSessionId: null,
      activeMiniGameSessionId: null,
      lastCommandId: null,
      emergencyPaused: false,
      emergencyPauseSnapshot: null,
      processedCommandIds: [],
    });

    const skipRes = await agent
      .post(API_ROUTES.STORYLINE_SKIP)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_skip_non_allowlisted', expectedStateVersion: 5 })
      .expect(409);

    expect(skipRes.body.error.code).toBe(ERROR_CODES.SKIP_NOT_ALLOWED);
    expect(emittedEvents).toHaveLength(0);
  });

  it('rejects skipping allowlisted HERO_ARRIVAL when preconditions (ACTIVE_PLAYER_SUMMONED) are not met', async () => {
    await storage.systemStateRepo.write({
      stateVersion: 3,
      eventStatus: 'RUNNING',
      currentScene: 'HERO_ARRIVAL',
      activeEventCode: 'VACIF2026',
      activePlayerSessionId: null,
      activeMiniGameSessionId: null,
      lastCommandId: null,
      emergencyPaused: false,
      emergencyPauseSnapshot: null,
      processedCommandIds: [],
    });

    const skipRes = await agent
      .post(API_ROUTES.STORYLINE_SKIP)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_skip_unmet_pre', expectedStateVersion: 3 })
      .expect(409);

    expect(skipRes.body.error.code).toBe(ERROR_CODES.PRECONDITION_NOT_MET);
    expect(emittedEvents).toHaveLength(0);
  });

  it('rejects skip command with stale expectedStateVersion', async () => {
    await agent
      .post(API_ROUTES.EVENT_START)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_start_stale' })
      .expect(200);

    const skipRes = await agent
      .post(API_ROUTES.STORYLINE_SKIP)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_skip_stale', expectedStateVersion: 0 })
      .expect(409);

    expect(skipRes.body.error.code).toBe(ERROR_CODES.STALE_STATE_VERSION);
    expect(emittedEvents.filter((e) => e.eventName === SOCKET_EVENTS.SERVER_SCENE_CHANGED)).toHaveLength(0);
  });
});
