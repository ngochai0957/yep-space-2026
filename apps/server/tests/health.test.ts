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

describe('Server Foundation Endpoints', () => {
  let tempRoot: string;
  let storage: StorageManager;
  let authService: AuthService;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vacif-http-test-'));
    storage = new StorageManager({ rootDir: tempRoot });
    await storage.initialize();
    authService = new AuthService({
      storage,
      initialUsername: 'admin',
      initialPassword: 'TestPassword2026!',
      sessionTtlMs: 60 * 60 * 1000,
      rateLimitMax: 5,
      rateLimitWindowMs: 60 * 1000,
    });
    await authService.ensureAdminAccount();
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  it('returns healthy status from GET /api/v1/health', async () => {
    const app = createApp({
      env: loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }),
      logger: createLogger('silent'),
      storage,
      authService,
      getRealtimeStats: () => ({
        connectedClients: 3,
        presentationClients: 2,
        adminClients: 1,
      }),
    });

    const res = await request(app).get(API_ROUTES.HEALTH).expect(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.status).toBe('healthy');
    expect(res.body.data.phase).toBe('PHASE_2_BACKEND_CORE');
    expect(res.body.data.storage.ok).toBe(true);
    expect(res.body.data.realtime.connectedClients).toBe(3);
    expect(res.body.data.realtime.presentationClients).toBe(2);
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('returns initial system state from GET /api/v1/system/state', async () => {
    const app = createApp({
      env: loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }),
      logger: createLogger('silent'),
      storage,
      authService,
    });

    const res = await request(app).get(API_ROUTES.SYSTEM_STATE).expect(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.eventStatus).toBe('DRAFT');
    expect(res.body.data.currentScene).toBe('MISSION_INITIALIZATION');
    expect(res.body.data.stateVersion).toBe(0);
    expect(res.body.data.emergencyPaused).toBe(false);
  });

  it('returns structured 404 JSON for unknown routes', async () => {
    const app = createApp({
      env: loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }),
      logger: createLogger('silent'),
      storage,
      authService,
    });

    const res = await request(app).get('/api/v1/does-not-exist').expect(404);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
