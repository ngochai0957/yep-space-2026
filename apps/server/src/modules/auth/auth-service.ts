import type { AdminSessionInfo } from '@vacif/types';
import { nowIso } from '@vacif/shared-utils';
import type { StorageManager } from '../../infrastructure/json-storage/storage-manager.js';
import { RateLimitError, UnauthorizedError } from '../../shared/errors.js';
import { hashPassword, verifyPassword } from './password.js';
import { LoginRateLimiter } from './rate-limiter.js';
import { AdminSessionStore, type StoredAdminSession } from './session-store.js';

export interface AuthServiceOptions {
  storage: StorageManager;
  initialUsername: string;
  initialPassword: string;
  sessionTtlMs: number;
  rateLimitMax: number;
  rateLimitWindowMs: number;
}

export class AuthService {
  private readonly storage: StorageManager;
  private readonly initialUsername: string;
  private readonly initialPassword: string;
  private readonly sessionStore: AdminSessionStore;
  private readonly rateLimiter: LoginRateLimiter;

  constructor(options: AuthServiceOptions) {
    this.storage = options.storage;
    this.initialUsername = options.initialUsername;
    this.initialPassword = options.initialPassword;
    this.sessionStore = new AdminSessionStore(options.sessionTtlMs);
    this.rateLimiter = new LoginRateLimiter({
      maxAttempts: options.rateLimitMax,
      windowMs: options.rateLimitWindowMs,
    });
  }

  async ensureAdminAccount(): Promise<void> {
    const existing = await this.storage.adminRepo.read();
    if (existing.data.passwordHash === '__UNINITIALIZED__') {
      const { hash, salt } = await hashPassword(this.initialPassword);
      const now = nowIso();
      await this.storage.adminRepo.write({
        username: this.initialUsername,
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: null,
      });
    }
  }

  async login(params: {
    username: string;
    password: string;
    clientKey: string;
  }): Promise<StoredAdminSession> {
    if (this.rateLimiter.isRateLimited(params.clientKey)) {
      throw new RateLimitError();
    }

    const adminDoc = await this.storage.adminRepo.read();
    const account = adminDoc.data;

    const usernameMatch = account.username === params.username;
    const passwordMatch =
      usernameMatch && (await verifyPassword(params.password, account.passwordHash, account.passwordSalt));

    if (!passwordMatch) {
      this.rateLimiter.recordFailure(params.clientKey);
      await this.storage.appendAuditLog({
        actor: 'SYSTEM',
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'admin',
        entityId: params.username,
      });
      throw new UnauthorizedError('Invalid administrator credentials');
    }

    this.rateLimiter.reset(params.clientKey);
    const session = this.sessionStore.create(account.username);

    await this.storage.adminRepo.update((current) => ({
      ...current,
      lastLoginAt: session.authenticatedAt,
      updatedAt: session.authenticatedAt,
    }));

    await this.storage.appendAuditLog({
      actor: 'ADMIN',
      action: 'ADMIN_LOGIN_SUCCESS',
      entityType: 'admin',
      entityId: account.username,
    });

    return session;
  }

  getSession(sessionId: string): StoredAdminSession | null {
    return this.sessionStore.get(sessionId);
  }

  async logout(sessionId: string): Promise<void> {
    const existing = this.sessionStore.get(sessionId);
    this.sessionStore.revoke(sessionId);
    if (existing) {
      await this.storage.appendAuditLog({
        actor: 'ADMIN',
        action: 'ADMIN_LOGOUT',
        entityType: 'admin',
        entityId: existing.username,
      });
    }
  }

  async changePassword(params: {
    currentPassword: string;
    newPassword: string;
  }): Promise<void> {
    const adminDoc = await this.storage.adminRepo.read();
    const account = adminDoc.data;
    const valid = await verifyPassword(
      params.currentPassword,
      account.passwordHash,
      account.passwordSalt,
    );
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const { hash, salt } = await hashPassword(params.newPassword);
    await this.storage.adminRepo.update((current) => ({
      ...current,
      passwordHash: hash,
      passwordSalt: salt,
      updatedAt: nowIso(),
    }));

    await this.storage.appendAuditLog({
      actor: 'ADMIN',
      action: 'ADMIN_PASSWORD_CHANGED',
      entityType: 'admin',
      entityId: account.username,
    });
  }

  toSessionInfo(session: StoredAdminSession): AdminSessionInfo {
    return {
      username: session.username,
      authenticatedAt: session.authenticatedAt,
      csrfToken: session.csrfToken,
    };
  }
}
