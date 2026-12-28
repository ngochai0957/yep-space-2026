export type EventStatus =
  | 'DRAFT'
  | 'READY'
  | 'RUNNING'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED';

export type PlayerSessionStatus =
  | 'WAITING'
  | 'SUMMONED'
  | 'ARRIVAL'
  | 'MISSION_SELECTION'
  | 'MISSION_EXECUTION'
  | 'MISSION_COMPLETED'
  | 'REWARD_SELECTION'
  | 'REWARD_RESERVED'
  | 'REWARD_REVEALED'
  | 'REWARD_AWARDED'
  | 'STOP_CHALLENGE_READY'
  | 'STOP_CHALLENGE_RUNNING'
  | 'STOP_CHALLENGE_COMPLETED'
  | 'RESULT_RECORDED'
  | 'COMPLETED';

export type RewardStatus = 'AVAILABLE' | 'RESERVED' | 'REVEALED' | 'AWARDED';

export type RewardReservationStatus = 'RESERVED' | 'REVEALED' | 'AWARDED';

export type RewardRarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

export type ParticipationStatus = 'ELIGIBLE' | 'IN_PROGRESS' | 'COMPLETED';

export type SceneCode =
  | 'MISSION_INITIALIZATION'
  | 'HERO_SUMMONING'
  | 'HERO_ARRIVAL'
  | 'MISSION_SELECTION'
  | 'MISSION_EXECUTION'
  | 'GALACTIC_LOOT_SELECTION'
  | 'REWARD_REVEAL'
  | 'STOP_CHALLENGE'
  | 'HERO_RESULT'
  | 'NEXT_HERO'
  | 'GALACTIC_RANKING'
  | 'MINI_GAME_ARENA'
  | 'EVENT_FINALE';

export type SkipPreconditionCode =
  | 'EVENT_RUNNING'
  | 'ACTIVE_PLAYER_SUMMONED'
  | 'NO_ACTIVE_PLAYER_SESSION';

export interface SkipSceneRule {
  sceneId: SceneCode;
  skipAllowed: boolean;
  mandatoryBusinessScene: boolean;
  skipReason: string;
  requiredPreconditions: SkipPreconditionCode[];
  nextSceneId: SceneCode | null;
}

export interface EmergencyPauseSnapshot {
  pausedAt: string;
  pausedBy: string;
  reason: string;
  previousEventStatus: EventStatus;
  preservedScene: SceneCode;
  preservedPlayerSessionId: string | null;
  preservedChallengeId: string | null;
  preservedRewardReservationId: string | null;
  preservedStopChallengeResultId: string | null;
  preservedMiniGameSessionId: string | null;
}

export interface JsonDocumentEnvelope<TData> {
  schemaVersion: number;
  dataVersion: number;
  updatedAt: string;
  data: TData;
}

export interface CommandEnvelope<TPayload = Record<string, unknown>> {
  commandId: string;
  type: string;
  issuedAt: string;
  expectedStateVersion?: number;
  payload: TPayload;
}

export interface ApiSuccessResponse<TData> {
  ok: true;
  data: TData;
  meta?: {
    requestId?: string;
    stateVersion?: number;
    idempotentReplay?: boolean;
    timestamp: string;
  };
}

export interface ApiErrorResponse {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta: {
    requestId?: string;
    timestamp: string;
  };
}

export type ApiResponse<TData> = ApiSuccessResponse<TData> | ApiErrorResponse;

export interface AdminAccountRecord {
  username: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface AdminSessionInfo {
  username: string;
  authenticatedAt: string;
  csrfToken: string;
}

export interface EventSummaryRecord {
  eventCode: string;
  eventName: string;
  status: EventStatus;
  theme: string;
  createdAt: string;
  updatedAt: string;
}

export interface HeroAvatarAssetRecord {
  id: string;
  name: string;
  archetype: string;
  imagePath: string;
  accentColor: string;
  version: number;
  active: boolean;
}

export interface ParticipantRecord {
  id: string;
  employeeCode: string;
  fullName: string;
  department: string;
  avatarUrl: string | null;
  avatarAssetId?: string | null;
  active: boolean;
  participationStatus: ParticipationStatus;
  completedSessionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MissionDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'EXTREME';

export interface ChallengeRecord {
  id: string;
  missionCode?: string | null;
  name: string;
  description: string;
  instructions: string;
  thumbnailUrl: string | null;
  iconName?: string | null;
  difficulty?: MissionDifficulty | null;
  active: boolean;
  displayOrder: number;
  durationSeconds: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface RewardRecord {
  id: string;
  name: string;
  description: string;
  imageUrl: string | null;
  rarity?: RewardRarity | null;
  rewardCode?: string | null;
  deliveryInstructions?: string | null;
  revealSound?: string | null;
  revealDurationMs?: number | null;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  revealedQuantity: number;
  awardedQuantity: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RewardReservationRecord {
  id: string;
  rewardId: string;
  participantId: string;
  playerSessionId: string;
  status: RewardReservationStatus;
  reservedAt: string;
  revealedAt: string | null;
  awardedAt: string | null;
}

export interface PlayerSessionRecord {
  id: string;
  participantId: string;
  status: PlayerSessionStatus;
  challengeId: string | null;
  challengeSelectedAt: string | null;
  challengeCompletedAt: string | null;
  rewardReservationId: string | null;
  rewardId: string | null;
  stopChallengeResultId: string | null;
  summonedAt: string;
  completedAt: string | null;
  updatedAt: string;
}

export interface HealthCheckData {
  service: string;
  status: 'healthy' | 'degraded';
  phase: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  storage: {
    ok: boolean;
    root: string;
    journalPendingCount: number;
    lastBackupAt: string | null;
  };
  realtime: {
    ok: boolean;
    connectedClients: number;
    presentationClients: number;
    adminClients: number;
  };
  mediaCdn: {
    driver: string;
    status: 'ready' | 'unconfigured';
  };
}

export interface SystemStateRecord {
  stateVersion: number;
  eventStatus: EventStatus;
  currentScene: SceneCode;
  activeEventCode: string | null;
  activePlayerSessionId: string | null;
  activeMiniGameSessionId: string | null;
  lastCommandId: string | null;
  emergencyPaused: boolean;
  emergencyPauseSnapshot: EmergencyPauseSnapshot | null;
  processedCommandIds: string[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: 'ADMIN' | 'PRESENTATION' | 'SYSTEM';
  action: string;
  commandId: string | null;
  entityType: string | null;
  entityId: string | null;
  stateVersion: number | null;
  metadata?: Record<string, unknown>;
}

export interface CommandCenterMetrics {
  totalHeroes: number;
  completedHeroes: number;
  remainingHeroes: number;
  totalMissions: number;
  availableRewards: number;
  reservedRewards: number;
  awardedRewards: number;
  stopChallengeResults: number;
  activeMiniGames: number;
}

export interface CommandCenterSnapshot {
  event: EventSummaryRecord;
  systemState: SystemStateRecord;
  metrics: CommandCenterMetrics;
  health: HealthCheckData;
  recentActivity: AuditLogEntry[];
  skipAllowlist: SkipSceneRule[];
}

export interface StopChallengeResultRecord {
  id: string;
  sessionId: string;
  participantId: string;
  participantName: string;
  department: string;
  algorithmVersion: string;
  startedAt: string;
  stoppedAt: string | null;
  serverElapsedMs: number | null;
  score: number | null;
  displayValue: number | null;
  isValid: boolean;
  finalized: boolean;
  metadata?: Record<string, unknown>;
}

export interface RankingEntry {
  rank: number;
  participantId: string;
  participantName: string;
  department: string;
  score: number;
  displayValue: number;
  resultId: string;
  recordedAt: string;
}

export interface MiniGameRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
}

export interface MiniGameResultRecord {
  id: string;
  miniGameId: string;
  participantName: string;
  score: number;
  recordedAt: string;
}

export interface StageHeroCardSummary {
  id: string;
  employeeCode: string;
  fullName: string;
  department: string;
  avatarUrl: string | null;
  avatarAssetId?: string | null;
}

export interface PresentationSnapshot {
  eventCode: string;
  eventName: string;
  eventStatus: EventStatus;
  currentScene: SceneCode;
  stateVersion: number;
  emergencyPaused: boolean;
  emergencyPauseReason: string | null;
  activePlayerSessionId: string | null;
  activePlayerId: string | null;
  activePlayerEmployeeCode: string | null;
  activePlayerName: string | null;
  activePlayerDepartment: string | null;
  activePlayerAvatarUrl: string | null;
  activePlayerAvatarAssetId?: string | null;
  heroAvatars?: HeroAvatarAssetRecord[];
  eligibleParticipants: StageHeroCardSummary[];
  totalParticipantsCount: number;
  activeMissionId?: string | null;
  activeMissionCode?: string | null;
  activeMissionName: string | null;
  activeMissionDescription: string | null;
  activeMissionInstructions: string | null;
  activeMissionDurationSeconds: number | null;
  activeMissionDifficulty?: MissionDifficulty | null;
  activeMissionIconName?: string | null;
  activeMissionThumbnailUrl?: string | null;
  activeRewardName: string | null;
  activeRewardStatus: RewardReservationStatus | null;
  activeReward?: RewardRecord | null;
  availableChallenges: ChallengeRecord[];
  availableRewards: RewardRecord[];
  top3Ranking: RankingEntry[];
  activeStopChallenge: StopChallengeResultRecord | null;
  serverTime: string;
}

export type MediaCategory = 'IMAGE' | 'VIDEO' | 'AUDIO' | 'MODEL_3D' | 'TEXTURE';

export interface MediaAssetRecord {
  id: string;
  name: string;
  category: MediaCategory;
  objectKey: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface BackupFileSummary {
  fileName: string;
  sizeBytes: number;
  createdAt: string;
}

export interface ReportsSummary {
  generatedAt: string;
  metrics: CommandCenterMetrics;
  participants: ParticipantRecord[];
  rewards: RewardRecord[];
  reservations: RewardReservationRecord[];
  recentAuditLogs: AuditLogEntry[];
}

export interface RealtimeTelemetryEvent {
  connectedClients: number;
  presentationClients: number;
  adminClients: number;
  timestamp: string;
}
