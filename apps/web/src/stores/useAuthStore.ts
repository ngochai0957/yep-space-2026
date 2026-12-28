import { create } from 'zustand';
import type { AdminSessionInfo } from '@vacif/types';
import { ApiClientError, getAuthMe, loginAdmin, logoutAdmin } from '../services/api';

interface AuthStoreState {
  session: AdminSessionInfo | null;
  checked: boolean;
  loading: boolean;
  error: string | null;
  checkSession: () => Promise<void>;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  session: null,
  checked: false,
  loading: false,
  error: null,
  clearError: () => set({ error: null }),
  checkSession: async () => {
    set({ loading: true });
    try {
      const session = await getAuthMe();
      set({ session, checked: true, loading: false, error: null });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        set({ session: null, checked: true, loading: false, error: null });
      } else {
        set({
          session: null,
          checked: true,
          loading: false,
          error: err instanceof Error ? err.message : 'Unable to verify session',
        });
      }
    }
  },
  login: async (username, password) => {
    set({ loading: true, error: null });
    try {
      const session = await loginAdmin(username, password);
      set({ session, checked: true, loading: false, error: null });
      return true;
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Login failed',
      });
      return false;
    }
  },
  logout: async () => {
    const current = get().session;
    if (current) {
      try {
        await logoutAdmin(current.csrfToken);
      } catch {
        // Clear local state even if session already expired
      }
    }
    set({ session: null, checked: true, error: null });
  },
}));
