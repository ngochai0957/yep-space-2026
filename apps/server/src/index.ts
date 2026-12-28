import http from 'node:http';
import { loadEnv, resolveStorageRoot } from './config/env.js';
import { StorageManager } from './infrastructure/json-storage/storage-manager.js';
import {
  createRealtimeGateway,
  type RealtimeStats,
} from './infrastructure/websocket/socket-server.js';
import { AuthService } from './modules/auth/auth-service.js';
import { createApp } from './app.js';
import { createLogger } from './shared/logger.js';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const logger = createLogger(env.LOG_LEVEL);
  const storageRoot = resolveStorageRoot(env.STORAGE_ROOT);

  const storage = new StorageManager({
    rootDir: storageRoot,
    lockTimeoutMs: env.STORAGE_LOCK_TIMEOUT_MS,
    lockRetryMs: env.STORAGE_LOCK_RETRY_MS,
  });

  const recovery = await storage.initialize();
  if (recovery.pendingRecovered > 0) {
    logger.warn(
      {
        pendingRecovered: recovery.pendingRecovered,
        cleanedTempFiles: recovery.cleanedTempFiles,
      },
      'Recovered interrupted storage transactions on startup',
    );
  }

  const stateOnBoot = await storage.systemStateRepo.read();
  if (stateOnBoot.data.emergencyPaused) {
    logger.warn(
      {
        preservedScene: stateOnBoot.data.emergencyPauseSnapshot?.preservedScene,
        pausedAt: stateOnBoot.data.emergencyPauseSnapshot?.pausedAt,
      },
      'Restored active Emergency Pause state from JSON Storage (will NOT auto-resume)',
    );
  }

  const authService = new AuthService({
    storage,
    initialUsername: env.ADMIN_USERNAME,
    initialPassword: env.ADMIN_INITIAL_PASSWORD,
    sessionTtlMs: env.ADMIN_SESSION_TTL_MS,
    rateLimitMax: env.LOGIN_RATE_LIMIT_MAX,
    rateLimitWindowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  });
  await authService.ensureAdminAccount();

  let getRealtimeStats = (): RealtimeStats => ({
    connectedClients: 0,
    presentationClients: 0,
    adminClients: 0,
  });
  let emitRealtimeEvent: (eventName: string, payload: unknown) => void = () => undefined;

  const app = createApp({
    env,
    logger,
    storage,
    authService,
    getRealtimeStats: () => getRealtimeStats(),
    broadcaster: {
      emitEvent: (eventName, payload) => emitRealtimeEvent(eventName, payload),
    },
  });

  const httpServer = http.createServer(app);
  const realtime = createRealtimeGateway({
    httpServer,
    corsOrigin: env.CORS_ORIGIN,
    storage,
    logger,
  });
  getRealtimeStats = () => realtime.getStats();
  emitRealtimeEvent = (eventName, payload) => realtime.emitEvent(eventName, payload);

  httpServer.listen(env.PORT, env.HOST, () => {
    logger.info(
      {
        host: env.HOST,
        port: env.PORT,
        nodeEnv: env.NODE_ENV,
        storageRoot,
      },
      'VACIF GALAXY HEROES 2026 server listening',
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    await realtime.close();
    httpServer.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

void bootstrap().catch((err) => {
  console.error('Fatal server bootstrap error:', err);
  process.exit(1);
});
