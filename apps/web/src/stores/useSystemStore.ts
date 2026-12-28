import { create } from 'zustand';
import type {
  CommandCenterSnapshot,
  PresentationSnapshot,
  RealtimeTelemetryEvent,
} from '@vacif/types';
import {
  getCommandCenterSnapshot,
  getPresentationSnapshot,
  triggerSystemBackup,
} from '../services/api';

interface SystemStoreState {
  commandCenter: CommandCenterSnapshot | null;
  presentation: PresentationSnapshot | null;
  socketConnected: boolean;
  realtimeTelemetry: RealtimeTelemetryEvent | null;
  loading: boolean;
  error: string | null;
  backupRunning: boolean;
  backupNotice: string | null;
  setSocketConnected: (connected: boolean) => void;
  setRealtimeTelemetry: (telemetry: RealtimeTelemetryEvent) => void;
  setPresentationSnapshot: (snapshot: PresentationSnapshot) => void;
  refreshCommandCenter: () => Promise<void>;
  refreshPresentation: (eventCode: string) => Promise<void>;
  runBackup: (csrfToken: string) => Promise<void>;
}

const createSystemStore = () =>
  create<SystemStoreState>((set, get) => ({
    commandCenter: null,
    presentation: null,
    socketConnected: false,
    realtimeTelemetry: null,
    loading: false,
    error: null,
    backupRunning: false,
    backupNotice: null,
    setSocketConnected: (connected) => set({ socketConnected: connected }),
    setRealtimeTelemetry: (telemetry) => set({ realtimeTelemetry: telemetry }),
    setPresentationSnapshot: (snapshot) => set({ presentation: snapshot }),
    refreshCommandCenter: async () => {
      set({ loading: true, error: null });
      try {
        const snapshot = await getCommandCenterSnapshot();
        set({ commandCenter: snapshot, loading: false });
      } catch (err) {
        set({
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load Command Center snapshot',
        });
      }
    },
    refreshPresentation: async (eventCode: string) => {
      set({ loading: true, error: null });
      try {
        const snapshot = await getPresentationSnapshot(eventCode);
        set({ presentation: snapshot, loading: false });
      } catch (err) {
        set({
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load Presentation snapshot',
        });
      }
    },
    runBackup: async (csrfToken: string) => {
      set({ backupRunning: true, backupNotice: null });
      try {
        const res = await triggerSystemBackup(csrfToken);
        set({
          backupRunning: false,
          backupNotice: `Backup completed (${res.fileCount} files at ${new Date(res.timestamp).toLocaleTimeString()})`,
        });
        await get().refreshCommandCenter();
      } catch (err) {
        set({
          backupRunning: false,
          error: err instanceof Error ? err.message : 'Backup failed',
        });
      }
    },
  }));

type SystemStoreHook = ReturnType<typeof createSystemStore>;
const globalScope = globalThis as typeof globalThis & {
  __VACIF_SYSTEM_STORE__?: SystemStoreHook;
};

export const useSystemStore: SystemStoreHook =
  globalScope.__VACIF_SYSTEM_STORE__ ??
  (globalScope.__VACIF_SYSTEM_STORE__ = createSystemStore());
