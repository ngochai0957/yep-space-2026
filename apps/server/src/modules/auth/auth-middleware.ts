import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { ERROR_CODES } from '@vacif/contracts';
import { ForbiddenError, UnauthorizedError } from '../../shared/errors.js';
import type { AuthService } from './auth-service.js';
import type { StoredAdminSession } from './session-store.js';

export const ADMIN_SESSION_COOKIE = 'vacif_admin_session';

declare module 'express-serve-static-core' {
  interface Request {
    adminSession?: StoredAdminSession;
  }
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

export function setAdminSessionCookie(
  res: Response,
  sessionId: string,
  options: { isProduction: boolean; ttlMs: number },
): void {
  res.cookie(ADMIN_SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: options.isProduction,
    maxAge: options.ttlMs,
    path: '/',
  });
}

export function clearAdminSessionCookie(res: Response, isProduction: boolean): void {
  res.clearCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
  });
}

export function createRequireAdminAuth(authService: AuthService) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const sessionId = cookies[ADMIN_SESSION_COOKIE];
    if (!sessionId) {
      next(new UnauthorizedError('Admin session cookie missing'));
      return;
    }

    const session = authService.getSession(sessionId);
    if (!session) {
      next(new UnauthorizedError('Admin session expired or invalid'));
      return;
    }

    req.adminSession = session;
    next();
  };
}

export function requireCsrfToken(req: Request, _res: Response, next: NextFunction): void {
  const session = req.adminSession;
  if (!session) {
    next(new UnauthorizedError('Admin session required'));
    return;
  }

  const provided = req.headers['x-csrf-token'];
  if (typeof provided !== 'string' || provided.length === 0) {
    next(new ForbiddenError('Missing CSRF token', ERROR_CODES.CSRF_INVALID));
    return;
  }

  const expectedBuf = Buffer.from(session.csrfToken, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    next(new ForbiddenError('Invalid CSRF token', ERROR_CODES.CSRF_INVALID));
    return;
  }

  next();
}
