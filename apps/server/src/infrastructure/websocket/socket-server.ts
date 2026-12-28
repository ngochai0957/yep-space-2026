import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { SOCKET_EVENTS } from '@vacif/contracts';
import { nowIso } from '@vacif/shared-utils';
import type { RealtimeTelemetryEvent } from '@vacif/types';
import { eventCodeSchema } from '@vacif/validators';
import type { StorageManager } from '../json-storage/storage-manager.js';
import type { Logger } from '../../shared/logger.js';

export interface RealtimeStats {
  connectedClients: number;
  presentationClients: number;
  adminClients: number;
}

export interface RealtimeGateway {
  readonly io: SocketIOServer;
  getStats(): RealtimeStats;
  emitEvent(eventName: string, payload: unknown): void;
  close(): Promise<void>;
}

interface ClientRegistration {
  role: 'unknown' | 'admin' | 'presentation';
  eventCode?: string;
}

export function createRealtimeGateway(options: {
  httpServer: HttpServer;
  corsOrigin: string;
  storage: StorageManager;
  logger: Logger;
}): RealtimeGateway {
  const io = new SocketIOServer(options.httpServer, {
    cors: {
      origin: options.corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    },
  });

  const clients = new Map<string, ClientRegistration>();

  const getStats = (): RealtimeStats => {
    let presentationClients = 0;
    let adminClients = 0;
    for (const reg of clients.values()) {
      if (reg.role === 'presentation') presentationClients += 1;
      if (reg.role === 'admin') adminClients += 1;
    }
    return {
      connectedClients: io.engine.clientsCount,
      presentationClients,
      adminClients,
    };
  };

  const broadcastTelemetry = (): void => {
    const stats = getStats();
    const payload: RealtimeTelemetryEvent = {
      ...stats,
      timestamp: nowIso(),
    };
    io.to('admin').emit(SOCKET_EVENTS.SERVER_TELEMETRY, payload);
  };

  const emitEvent = (eventName: string, payload: unknown): void => {
    io.emit(eventName, payload);
  };

  io.on('connection', (socket) => {
    clients.set(socket.id, { role: 'unknown' });
    options.logger.info({ socketId: socket.id }, 'Realtime client connected');

    socket.emit(SOCKET_EVENTS.SERVER_CONNECTED, {
      socketId: socket.id,
      serverTime: nowIso(),
    });

    socket.on(SOCKET_EVENTS.CLIENT_JOIN_ADMIN, () => {
      clients.set(socket.id, { role: 'admin' });
      void socket.join('admin');
      broadcastTelemetry();
    });

    socket.on(SOCKET_EVENTS.CLIENT_JOIN_PRESENTATION, async (payload: { eventCode?: string }) => {
      const parsed = eventCodeSchema.safeParse(payload?.eventCode);
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
          code: 'VALIDATION_ERROR',
          message: 'Invalid event code for presentation join',
        });
        return;
      }

      const eventCode = parsed.data;
      clients.set(socket.id, { role: 'presentation', eventCode });
      await socket.join(`event:${eventCode}`);

      try {
        const snapshot = await options.storage.getPresentationSnapshot(eventCode);
        socket.emit(SOCKET_EVENTS.SERVER_STATE_SNAPSHOT, snapshot);
      } catch (err) {
        options.logger.error({ err, socketId: socket.id }, 'Failed to emit presentation snapshot');
        socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
          code: 'INTERNAL_ERROR',
          message: 'Failed to load presentation state snapshot',
        });
      }

      broadcastTelemetry();
    });

    socket.on('disconnect', (reason) => {
      clients.delete(socket.id);
      options.logger.info({ socketId: socket.id, reason }, 'Realtime client disconnected');
      broadcastTelemetry();
    });
  });

  return {
    io,
    getStats,
    emitEvent,
    close: () =>
      new Promise<void>((resolve, reject) => {
        io.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      }),
  };
}
