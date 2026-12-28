import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_ROUTES, presentationSnapshotPath } from '@vacif/contracts';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { StorageManager } from '../src/infrastructure/json-storage/storage-manager.js';
import { AuthService } from '../src/modules/auth/auth-service.js';
import { createLogger } from '../src/shared/logger.js';

describe('Admin Auth, Command Center & Presentation Snapshot APIs', () => {
  let tempRoot: string;
  let storage: StorageManager;
  let authService: AuthService;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-auth-test-'));
    storage = new StorageManager({ rootDir: tempRoot });
    await storage.initialize();

    authService = new AuthService({
      storage,
      initialUsername: 'admin',
      initialPassword: 'TestPassword2026!',
      sessionTtlMs: 60 * 60 * 1000,
      rateLimitMax: 3,
      rateLimitWindowMs: 60 * 1000,
    });
    await authService.ensureAdminAccount();
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  function buildTestApp() {
    return createApp({
      env: loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }),
      logger: createLogger('silent'),
      storage,
      authService,
    });
  }

  it('blocks unauthenticated access to /auth/me and /command-center/snapshot', async () => {
    const app = buildTestApp();
    await request(app).get(API_ROUTES.AUTH_ME).expect(401);
    await request(app).get(API_ROUTES.COMMAND_CENTER_SNAPSHOT).expect(401);
  });

  it('authenticates single Admin with HttpOnly cookie, enforces CSRF, and allows backup & logout', async () => {
    const app = buildTestApp();
    const agent = request.agent(app);

    const loginRes = await agent
      .post(API_ROUTES.AUTH_LOGIN)
      .send({ username: 'admin', password: 'TestPassword2026!' })
      .expect(200);

    expect(loginRes.body.ok).toBe(true);
    expect(loginRes.body.data.username).toBe('admin');
    expect(loginRes.body.data.csrfToken).toBeTruthy();

    const setCookieHeader = loginRes.headers['set-cookie'];
    expect(Array.isArray(setCookieHeader) && setCookieHeader[0]?.includes('HttpOnly')).toBe(true);

    const csrfToken = loginRes.body.data.csrfToken as string;

    const meRes = await agent.get(API_ROUTES.AUTH_ME).expect(200);
    expect(meRes.body.data.username).toBe('admin');

    const snapshotRes = await agent.get(API_ROUTES.COMMAND_CENTER_SNAPSHOT).expect(200);
    expect(snapshotRes.body.data.event.eventCode).toBe('VACIF2026');
    expect(snapshotRes.body.data.metrics.totalHeroes).toBe(0);
    expect(snapshotRes.body.data.recentActivity.length).toBeGreaterThanOrEqual(1);

    // Backup without CSRF is rejected
    await agent.post(API_ROUTES.SYSTEM_BACKUP).expect(403);

    // Backup with valid CSRF succeeds
    const backupRes = await agent
      .post(API_ROUTES.SYSTEM_BACKUP)
      .set('x-csrf-token', csrfToken)
      .expect(200);
    expect(backupRes.body.data.fileCount).toBeGreaterThan(0);

    // Logout revokes session
    await agent.post(API_ROUTES.AUTH_LOGOUT).set('x-csrf-token', csrfToken).expect(200);
    await agent.get(API_ROUTES.AUTH_ME).expect(401);
  });

  it('rate limits repeated invalid login attempts', async () => {
    const app = buildTestApp();

    for (let i = 0; i < 3; i += 1) {
      await request(app)
        .post(API_ROUTES.AUTH_LOGIN)
        .send({ username: 'admin', password: 'wrong-password' })
        .expect(401);
    }

    const blocked = await request(app)
      .post(API_ROUTES.AUTH_LOGIN)
      .send({ username: 'admin', password: 'TestPassword2026!' })
      .expect(429);

    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  it('serves read-only presentation snapshot without Admin credentials', async () => {
    const app = buildTestApp();
    const res = await request(app).get(presentationSnapshotPath('VACIF2026')).expect(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.eventCode).toBe('VACIF2026');
    expect(res.body.data.currentScene).toBe('MISSION_INITIALIZATION');
    expect(res.body.data.eventStatus).toBe('DRAFT');
  });
});
