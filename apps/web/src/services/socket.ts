import { io, type Socket } from 'socket.io-client';

const WS_URL = (import.meta.env.VITE_WS_URL as string | undefined) ?? '';

const globalScope = globalThis as typeof globalThis & {
  __VACIF_REALTIME_SOCKET__?: Socket;
};

export function getRealtimeSocket(): Socket {
  if (!globalScope.__VACIF_REALTIME_SOCKET__) {
    globalScope.__VACIF_REALTIME_SOCKET__ = io(WS_URL || undefined, {
      withCredentials: true,
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
    });
  }
  return globalScope.__VACIF_REALTIME_SOCKET__;
}
