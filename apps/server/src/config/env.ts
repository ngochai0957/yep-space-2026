import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().min(1).default('0.0.0.0'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  STORAGE_ROOT: z.string().min(1).default('../../storage'),
  STORAGE_LOCK_TIMEOUT_MS: z.coerce.number().int().min(100).max(60000).default(5000),
  STORAGE_LOCK_RETRY_MS: z.coerce.number().int().min(5).max(1000).default(25),
  SESSION_SECRET: z
    .string()
    .min(16, 'SESSION_SECRET must be at least 16 characters')
    .default('dev-only-session-secret-change-in-prod'),
  ADMIN_USERNAME: z.string().trim().min(3).max(64).default('admin'),
  ADMIN_INITIAL_PASSWORD: z.string().min(8).max(128).default('VacifAdmin2026!'),
  ADMIN_SESSION_TTL_MS: z.coerce.number().int().min(60_000).default(8 * 60 * 60 * 1000),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100).default(10),
  LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  MEDIA_STORAGE_DRIVER: z.enum(['local', 's3', 'r2', 'gcs']).default('local'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}

export function resolveStorageRoot(storageRoot: string): string {
  return path.isAbsolute(storageRoot)
    ? storageRoot
    : path.resolve(process.cwd(), storageRoot);
}
