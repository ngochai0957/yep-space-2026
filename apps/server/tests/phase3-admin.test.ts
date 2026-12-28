import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_ROUTES } from '@vacif/contracts';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { StorageManager } from '../src/infrastructure/json-storage/storage-manager.js';
import { AuthService } from '../src/modules/auth/auth-service.js';
import { createLogger } from '../src/shared/logger.js';

describe('Phase 3 Admin Dashboard Operations APIs', () => {
  let tempRoot: string;
  let csrfToken: string;
  let agent: ReturnType<typeof request.agent>;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-phase3-test-'));
    const storage = new StorageManager({ rootDir: tempRoot });
    await storage.initialize();

    const authService = new AuthService({
      storage,
      initialUsername: 'admin',
      initialPassword: 'InitialPassword2026!',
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
      .send({ username: 'admin', password: 'InitialPassword2026!' })
      .expect(200);
    csrfToken = loginRes.body.data.csrfToken as string;
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  it('supports Event Config update, CSV Import/Export, Media Registry, Reports, Backups list, and Admin Password Change', async () => {
    // 1. Update Event Config
    const evRes = await agent
      .patch(API_ROUTES.EVENT_CONFIG)
      .set('x-csrf-token', csrfToken)
      .send({ eventName: 'VACIF GALAXY HEROES 2026 — LIVE', eventCode: 'VACIF2026_LIVE' })
      .expect(200);
    expect(evRes.body.data.eventCode).toBe('VACIF2026_LIVE');

    // 2. CSV Import (with duplicate row skipped) & CSV Export
    const csvRes = await agent
      .post(API_ROUTES.PARTICIPANTS_IMPORT_CSV)
      .set('x-csrf-token', csrfToken)
      .send({
        csvText: [
          'employeeCode,fullName,department',
          'V001,Tran Minh A,Engineering',
          'V002,Le Thi B,Product',
          'V001,Duplicate Row,Engineering',
        ].join('\n'),
      })
      .expect(200);
    expect(csvRes.body.data.importedCount).toBe(2);
    expect(csvRes.body.data.skippedDuplicates).toEqual(['V001']);

    const exportRes = await agent.get(API_ROUTES.PARTICIPANTS_EXPORT_CSV).expect(200);
    expect(exportRes.text).toContain('V001,Tran Minh A,Engineering');
    expect(exportRes.text).toContain('V002,Le Thi B,Product');

    // 3. Media Registry
    const mediaRes = await agent
      .post(API_ROUTES.MEDIA_ASSETS)
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Galactic Portal GLB',
        category: 'MODEL_3D',
        objectKey: 'models/portal.glb',
        url: 'https://cdn.vacif.local/models/portal.glb',
      })
      .expect(201);
    const assetId = mediaRes.body.data.id as string;

    const mediaList = await agent.get(API_ROUTES.MEDIA_ASSETS).expect(200);
    expect(mediaList.body.data).toHaveLength(1);

    await agent
      .delete(`${API_ROUTES.MEDIA_ASSETS}/${assetId}`)
      .set('x-csrf-token', csrfToken)
      .expect(200);

    // 4. Backups & Reports
    await agent.post(API_ROUTES.SYSTEM_BACKUP).set('x-csrf-token', csrfToken).expect(200);
    const backupsRes = await agent.get(API_ROUTES.SYSTEM_BACKUPS).expect(200);
    expect(backupsRes.body.data.length).toBeGreaterThan(0);

    const reportRes = await agent.get(API_ROUTES.REPORTS_SUMMARY).expect(200);
    expect(reportRes.body.data.metrics.totalHeroes).toBe(2);
    expect(reportRes.body.data.recentAuditLogs.length).toBeGreaterThan(0);

    // 5. Admin Password Change
    await agent
      .post(API_ROUTES.AUTH_CHANGE_PASSWORD)
      .set('x-csrf-token', csrfToken)
      .send({ currentPassword: 'wrong', newPassword: 'NewStrongPassword2026!' })
      .expect(401);

    await agent
      .post(API_ROUTES.AUTH_CHANGE_PASSWORD)
      .set('x-csrf-token', csrfToken)
      .send({ currentPassword: 'InitialPassword2026!', newPassword: 'NewStrongPassword2026!' })
      .expect(200);

    // Re-login with new password succeeds
    await agent
      .post(API_ROUTES.AUTH_LOGIN)
      .send({ username: 'admin', password: 'NewStrongPassword2026!' })
      .expect(200);
  });
});
