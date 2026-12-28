import crypto from 'node:crypto';
import { nowIso } from '@vacif/shared-utils';

export interface StoredAdminSession {
  sessionId: string;
  username: string;
  csrfToken: string;
  authenticatedAt: string;
  expiresAtMs: number;
}

export class AdminSessionStore {
  private readonly sessions = new Map<string, StoredAdminSession>();
  private readonly ttlMs: number;

  constructor(ttlMs: number) {
    this.ttlMs = ttlMs;
  }

  create(username: string): StoredAdminSession {
    this.pruneExpired();
    const sessionId = crypto.randomBytes(32).toString('hex');
    const csrfToken = crypto.randomBytes(24).toString('hex');
    const session: StoredAdminSession = {
      sessionId,
      username,
      csrfToken,
      authenticatedAt: nowIso(),
      expiresAtMs: Date.now() + this.ttlMs,
    };
    this.sessions.set(sessionId, session);
    return session;
  }

  get(sessionId: string): StoredAdminSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    if (Date.now() > session.expiresAtMs) {
      this.sessions.delete(sessionId);
      return null;
    }
    return session;
  }

  revoke(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      if (now > session.expiresAtMs) {
        this.sessions.delete(id);
      }
    }
  }
}
