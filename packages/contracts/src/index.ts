export const API_PREFIX = '/api/v1' as const;

export const API_ROUTES = {
  HEALTH: `${API_PREFIX}/health`,
  SYSTEM_STATE: `${API_PREFIX}/system/state`,
  SYSTEM_BACKUP: `${API_PREFIX}/system/backup`,
  AUTH_LOGIN: `${API_PREFIX}/auth/login`,
  AUTH_LOGOUT: `${API_PREFIX}/auth/logout`,
  AUTH_ME: `${API_PREFIX}/auth/me`,
  COMMAND_CENTER_SNAPSHOT: `${API_PREFIX}/command-center/snapshot`,
  PRESENTATION_SNAPSHOT: `${API_PREFIX}/presentation/:eventCode/snapshot`,

  // Phase 2 — Event & Storyline Control
  EVENT_START: `${API_PREFIX}/event/start`,
  EVENT_PAUSE: `${API_PREFIX}/event/pause`,
  EVENT_EMERGENCY_PAUSE: `${API_PREFIX}/event/emergency-pause`,
  EVENT_RESUME: `${API_PREFIX}/event/resume`,
  EVENT_END: `${API_PREFIX}/event/end`,
  STORYLINE_SKIP_ALLOWLIST: `${API_PREFIX}/storyline/skip-allowlist`,
  STORYLINE_CONTINUE: `${API_PREFIX}/storyline/continue`,
  STORYLINE_SKIP: `${API_PREFIX}/storyline/skip`,

  // Phase 2 — Participants & Player Session
  PARTICIPANTS: `${API_PREFIX}/participants`,
  PARTICIPANT_BY_ID: `${API_PREFIX}/participants/:id`,
  PARTICIPANTS_SUMMON: `${API_PREFIX}/participants/summon`,
  PLAYER_SESSIONS: `${API_PREFIX}/player-sessions`,
  HERO_AVATARS: `${API_PREFIX}/hero-avatars`,

  // Phase 2 — Challenges
  CHALLENGES: `${API_PREFIX}/challenges`,
  CHALLENGE_BY_ID: `${API_PREFIX}/challenges/:id`,
  CHALLENGE_UPLOAD_IMAGE: `${API_PREFIX}/challenges/upload-image`,
  CHALLENGE_SELECT: `${API_PREFIX}/presentation/:eventCode/challenge/select`,
  CHALLENGE_COMPLETE: `${API_PREFIX}/challenges/complete`,

  // Phase 2 — Rewards & Inventory
  REWARDS: `${API_PREFIX}/rewards`,
  REWARD_BY_ID: `${API_PREFIX}/rewards/:id`,
  REWARD_RESERVATIONS: `${API_PREFIX}/rewards/reservations`,
  REWARD_RESERVE: `${API_PREFIX}/presentation/:eventCode/reward/reserve`,
  REWARD_REVEAL: `${API_PREFIX}/rewards/reveal`,
  REWARD_AWARD: `${API_PREFIX}/rewards/award`,

  // Phase 3 — Admin Dashboard Operations
  EVENT_CONFIG: `${API_PREFIX}/event`,
  PARTICIPANTS_IMPORT_CSV: `${API_PREFIX}/participants/import-csv`,
  PARTICIPANTS_EXPORT_CSV: `${API_PREFIX}/participants/export-csv`,
  MEDIA_ASSETS: `${API_PREFIX}/media`,
  MEDIA_ASSET_BY_ID: `${API_PREFIX}/media/:id`,
  REPORTS_SUMMARY: `${API_PREFIX}/reports/summary`,
  SYSTEM_BACKUPS: `${API_PREFIX}/system/backups`,
  SYSTEM_RESET: `${API_PREFIX}/system/reset`,
  AUTH_CHANGE_PASSWORD: `${API_PREFIX}/auth/change-password`,

  // Phase 5 — Stop Challenge, Rankings & Independent Mini-Games
  STOP_CHALLENGE_CONFIG: `${API_PREFIX}/stop-challenge/config`,
  STOP_CHALLENGE_RESULTS: `${API_PREFIX}/stop-challenge/results`,
  STOP_CHALLENGE_START: `${API_PREFIX}/presentation/:eventCode/stop-challenge/start`,
  STOP_CHALLENGE_STOP: `${API_PREFIX}/presentation/:eventCode/stop-challenge/stop`,
  RANKINGS_TOP3: `${API_PREFIX}/rankings/top3`,
  MINI_GAMES: `${API_PREFIX}/mini-games`,
  MINI_GAME_RESULTS: `${API_PREFIX}/mini-games/results`,
} as const;

export function presentationStopStartPath(eventCode: string): string {
  return `${API_PREFIX}/presentation/${encodeURIComponent(eventCode)}/stop-challenge/start`;
}

export function presentationStopStopPath(eventCode: string): string {
  return `${API_PREFIX}/presentation/${encodeURIComponent(eventCode)}/stop-challenge/stop`;
}

export function presentationSnapshotPath(eventCode: string): string {
  return `${API_PREFIX}/presentation/${encodeURIComponent(eventCode)}/snapshot`;
}

export function presentationChallengeSelectPath(eventCode: string): string {
  return `${API_PREFIX}/presentation/${encodeURIComponent(eventCode)}/challenge/select`;
}

export function presentationRewardReservePath(eventCode: string): string {
  return `${API_PREFIX}/presentation/${encodeURIComponent(eventCode)}/reward/reserve`;
}

export const SOCKET_EVENTS = {
  CLIENT_JOIN_ADMIN: 'admin:join',
  CLIENT_JOIN_PRESENTATION: 'presentation:join',
  SERVER_CONNECTED: 'system:connected',
  SERVER_TELEMETRY: 'system:telemetry',
  SERVER_STATE_SNAPSHOT: 'event:state_snapshot',
  SERVER_STATE_UPDATED: 'event:state_updated',
  SERVER_EMERGENCY_PAUSED: 'event:emergency_paused',
  SERVER_RESUMED: 'event:resumed',
  SERVER_SCENE_CHANGED: 'event:scene_changed',
  SERVER_HERO_SUMMONED: 'event:hero_summoned',
  SERVER_CHALLENGE_SELECTED: 'event:challenge_selected',
  SERVER_REWARD_RESERVED: 'event:reward_reserved',
  SERVER_REWARD_REVEALED: 'event:reward_revealed',
  SERVER_REWARD_AWARDED: 'event:reward_awarded',
  SERVER_ERROR: 'system:error',
} as const;

export const ERROR_CODES = {
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  CSRF_INVALID: 'CSRF_INVALID',
  RATE_LIMITED: 'RATE_LIMITED',
  CONFLICT: 'CONFLICT',
  DUPLICATE_COMMAND: 'DUPLICATE_COMMAND',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
  EMERGENCY_PAUSED: 'EMERGENCY_PAUSED',
  SKIP_NOT_ALLOWED: 'SKIP_NOT_ALLOWED',
  MANDATORY_SCENE_SKIP_FORBIDDEN: 'MANDATORY_SCENE_SKIP_FORBIDDEN',
  PRECONDITION_NOT_MET: 'PRECONDITION_NOT_MET',
  STALE_STATE_VERSION: 'STALE_STATE_VERSION',
  NO_ELIGIBLE_PARTICIPANTS: 'NO_ELIGIBLE_PARTICIPANTS',
  PARTICIPANT_ALREADY_PLAYED: 'PARTICIPANT_ALREADY_PLAYED',
  OUT_OF_STOCK: 'OUT_OF_STOCK',
  REWARD_ALREADY_RESERVED: 'REWARD_ALREADY_RESERVED',
  CHALLENGE_ALREADY_SELECTED: 'CHALLENGE_ALREADY_SELECTED',
  STORAGE_LOCK_TIMEOUT: 'STORAGE_LOCK_TIMEOUT',
  STORAGE_CORRUPTION: 'STORAGE_CORRUPTION',
  ALGORITHM_SPEC_PENDING: 'ALGORITHM_SPEC_PENDING',
} as const;

export const STORAGE_FILES = {
  EVENT: 'event.json',
  PARTICIPANTS: 'participants.json',
  CHALLENGES: 'challenges.json',
  REWARDS: 'rewards.json',
  REWARD_RESERVATIONS: 'reward-reservations.json',
  PLAYER_SESSIONS: 'player-sessions.json',
  STOP_CHALLENGE_RESULTS: 'stop-challenge-results.json',
  MINI_GAMES: 'mini-games.json',
  MINI_GAME_SESSIONS: 'mini-game-sessions.json',
  STORYLINE: 'storyline.json',
  MEDIA_ASSETS: 'media-assets.json',
  HERO_AVATARS: 'hero-avatars.json',
  ADMIN: 'admin.json',
  AUDIT_LOGS: 'audit-logs.json',
  SYSTEM_STATE: 'system-state.json',
} as const;

export type StorageFileName = (typeof STORAGE_FILES)[keyof typeof STORAGE_FILES];

export interface StopChallengeAlgorithmConfig {
  algorithmVersion: string;
  specConfirmed: boolean;
  targetValue: number | null;
  minValue: number | null;
  maxValue: number | null;
  timeoutMs: number | null;
  tieBreakerPolicy: string | null;
}

export interface StopChallengeEvaluationInput {
  sessionId: string;
  participantId: string;
  startedAt: string;
  stoppedAt: string;
  rawClientMetric?: number;
  serverElapsedMs: number;
}

export interface StopChallengeEvaluationResult {
  algorithmVersion: string;
  isValid: boolean;
  score: number;
  displayValue: number;
  metadata: Record<string, unknown>;
}

export interface StopChallengeEngine {
  readonly algorithmVersion: string;
  getConfig(): StopChallengeAlgorithmConfig;
  evaluate(input: StopChallengeEvaluationInput): StopChallengeEvaluationResult;
}
