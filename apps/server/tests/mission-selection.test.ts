import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  API_ROUTES,
  SOCKET_EVENTS,
  presentationChallengeSelectPath,
  presentationSnapshotPath,
} from '@vacif/contracts';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { StorageManager } from '../src/infrastructure/json-storage/storage-manager.js';
import { AuthService } from '../src/modules/auth/auth-service.js';
import { createLogger } from '../src/shared/logger.js';

describe('Phase 2+ — Galactic Mission Selection Acceptance Tests', () => {
  let tempRoot: string;
  let storage: StorageManager;
  let csrfToken: string;
  let agent: ReturnType<typeof request.agent>;
  let emittedEvents: Array<{ eventName: string; payload: unknown }>;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-mission-sel-'));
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

  async function seedMissions(count: number) {
    const ids: string[] = [];
    for (let i = 1; i <= count; i += 1) {
      const res = await agent
        .post(API_ROUTES.CHALLENGES)
        .set('x-csrf-token', csrfToken)
        .send({
          missionCode: `MSN-${String(i).padStart(2, '0')}`,
          name: `Mission ${i}`,
          description: `Objective for mission ${i}`,
          difficulty: i % 2 === 0 ? 'HARD' : 'MEDIUM',
          iconName: 'rocket',
          displayOrder: i,
          durationSeconds: 30 + i * 5,
          thumbnailUrl: null,
        })
        .expect(201);
      ids.push(res.body.data.id as string);
    }
    return ids;
  }

  it('supports dynamic counts (1, 2, 4, 6, 9, 12), missing images, disabled filtering, and live Admin updates', async () => {
    const counts = [1, 2, 4, 6, 9, 12];
    let createdSoFar = 0;
    const allIds: string[] = [];

    for (const target of counts) {
      const toAdd = target - createdSoFar;
      for (let i = 0; i < toAdd; i += 1) {
        createdSoFar += 1;
        const res = await agent
          .post(API_ROUTES.CHALLENGES)
          .set('x-csrf-token', csrfToken)
          .send({
            missionCode: `MSN-${String(createdSoFar).padStart(2, '0')}`,
            name: `Galactic Mission ${createdSoFar}`,
            description: `Description ${createdSoFar}`,
            displayOrder: createdSoFar,
            thumbnailUrl: null, // missing image must remain valid
          })
          .expect(201);
        allIds.push(res.body.data.id as string);
      }

      const snap = await agent.get(presentationSnapshotPath('VACIF2026')).expect(200);
      expect(snap.body.data.availableChallenges).toHaveLength(target);
      expect(snap.body.data.availableChallenges[0].thumbnailUrl).toBeNull();
    }

    // Live Admin update broadcasts event:state_updated to Presentation
    emittedEvents = [];
    const targetId = allIds[0]!;
    await agent
      .patch(`${API_ROUTES.CHALLENGES}/${targetId}`)
      .set('x-csrf-token', csrfToken)
      .send({ name: 'Updated Quantum Relay', difficulty: 'EXTREME', active: false })
      .expect(200);

    const stateUpdates = emittedEvents.filter(
      (e) => e.eventName === SOCKET_EVENTS.SERVER_STATE_UPDATED,
    );
    expect(stateUpdates.length).toBeGreaterThanOrEqual(1);

    // Disabled mission is excluded from active Presentation snapshot (12 -> 11)
    const afterDisable = await agent.get(presentationSnapshotPath('VACIF2026')).expect(200);
    expect(afterDisable.body.data.availableChallenges).toHaveLength(11);
    expect(
      afterDisable.body.data.availableChallenges.some((c: { id: string }) => c.id === targetId),
    ).toBe(false);
  });

  it('rejects disabled mission selection, enforces double-click idempotency, and restores selected mission on backend reconnect', async () => {
    await agent
      .post(API_ROUTES.PARTICIPANTS)
      .set('x-csrf-token', csrfToken)
      .send({ employeeCode: 'HERO1', fullName: 'Pilot One', department: 'Ops' })
      .expect(201);

    const [activeId, disabledId] = await seedMissions(2);
    await agent
      .patch(`${API_ROUTES.CHALLENGES}/${disabledId}`)
      .set('x-csrf-token', csrfToken)
      .send({ active: false })
      .expect(200);

    // Move to MISSION_SELECTION
    await agent
      .post(API_ROUTES.EVENT_START)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_ms_start' })
      .expect(200);
    await agent
      .post(API_ROUTES.STORYLINE_CONTINUE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_ms_c1' })
      .expect(200);
    await agent
      .post(API_ROUTES.PARTICIPANTS_SUMMON)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_ms_sum' })
      .expect(200);
    await agent
      .post(API_ROUTES.STORYLINE_CONTINUE)
      .set('x-csrf-token', csrfToken)
      .send({ commandId: 'cmd_ms_c2' })
      .expect(200);

    // Selecting disabled mission is rejected
    await agent
      .post(presentationChallengeSelectPath('VACIF2026'))
      .send({ commandId: 'cmd_ms_disabled', challengeId: disabledId })
      .expect(404);

    // Double-click with same commandId is idempotent
    const first = await agent
      .post(presentationChallengeSelectPath('VACIF2026'))
      .send({ commandId: 'cmd_ms_dblclick', challengeId: activeId })
      .expect(200);
    expect(first.body.data.challenge.id).toBe(activeId);

    const replay = await agent
      .post(presentationChallengeSelectPath('VACIF2026'))
      .send({ commandId: 'cmd_ms_dblclick', challengeId: activeId })
      .expect(200);
    expect(replay.body.meta.idempotentReplay).toBe(true);
    expect(replay.body.data.challenge.id).toBe(activeId);

    // Second click with a different commandId is rejected (no duplicate selections)
    await agent
      .post(presentationChallengeSelectPath('VACIF2026'))
      .send({ commandId: 'cmd_ms_duplicate_new', challengeId: activeId })
      .expect(409);

    // Simulate backend restart / reconnect on same storage directory
    const restartedStorage = new StorageManager({ rootDir: tempRoot });
    await restartedStorage.initialize();
    const restoredSnapshot = await restartedStorage.getPresentationSnapshot('VACIF2026');
    expect(restoredSnapshot.currentScene).toBe('MISSION_EXECUTION');
    expect(restoredSnapshot.activeMissionId).toBe(activeId);
    expect(restoredSnapshot.activeMissionName).toBe('Mission 1');
  });

  it('uploads mission image to local storage and returns a valid asset path', async () => {
    // 1x1 transparent PNG
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

    const uploadRes = await agent
      .post(API_ROUTES.CHALLENGE_UPLOAD_IMAGE)
      .set('x-csrf-token', csrfToken)
      .send({
        fileName: 'mission-banner.png',
        mimeType: 'image/png',
        dataBase64: tinyPngBase64,
      })
      .expect(201);

    const uploadedUrl = uploadRes.body.data.url as string;
    expect(uploadedUrl).toMatch(/^\/uploads\/missions\/img_.*\.png$/);

    // Create challenge referencing the uploaded local path
    const created = await agent
      .post(API_ROUTES.CHALLENGES)
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Visual Mission',
        description: 'With uploaded image',
        thumbnailUrl: uploadedUrl,
      })
      .expect(201);
    expect(created.body.data.thumbnailUrl).toBe(uploadedUrl);
  });
});
