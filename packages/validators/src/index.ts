import { z } from 'zod';

export const eventStatusSchema = z.enum([
  'DRAFT',
  'READY',
  'RUNNING',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
]);

export const playerSessionStatusSchema = z.enum([
  'WAITING',
  'SUMMONED',
  'ARRIVAL',
  'MISSION_SELECTION',
  'MISSION_EXECUTION',
  'MISSION_COMPLETED',
  'REWARD_SELECTION',
  'REWARD_RESERVED',
  'REWARD_REVEALED',
  'REWARD_AWARDED',
  'STOP_CHALLENGE_READY',
  'STOP_CHALLENGE_RUNNING',
  'STOP_CHALLENGE_COMPLETED',
  'RESULT_RECORDED',
  'COMPLETED',
]);

export const rewardStatusSchema = z.enum(['AVAILABLE', 'RESERVED', 'REVEALED', 'AWARDED']);
export const rewardReservationStatusSchema = z.enum(['RESERVED', 'REVEALED', 'AWARDED']);
export const participationStatusSchema = z.enum(['ELIGIBLE', 'IN_PROGRESS', 'COMPLETED']);

export const sceneCodeSchema = z.enum([
  'MISSION_INITIALIZATION',
  'HERO_SUMMONING',
  'HERO_ARRIVAL',
  'MISSION_SELECTION',
  'MISSION_EXECUTION',
  'GALACTIC_LOOT_SELECTION',
  'REWARD_REVEAL',
  'STOP_CHALLENGE',
  'HERO_RESULT',
  'NEXT_HERO',
  'GALACTIC_RANKING',
  'MINI_GAME_ARENA',
  'EVENT_FINALE',
]);

export const eventCodeSchema = z
  .string()
  .trim()
  .min(3, 'Event code must be at least 3 characters')
  .max(64, 'Event code must be at most 64 characters')
  .regex(
    /^[A-Za-z0-9_-]+$/,
    'Event code may only contain letters, numbers, hyphens, and underscores',
  );

export const commandIdSchema = z.string().trim().min(6).max(128);

export const adminLoginRequestSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(64),
  password: z.string().min(1, 'Password is required').max(256),
});

export const adminAccountRecordSchema = z.object({
  username: z.string().min(1),
  passwordHash: z.string().min(1),
  passwordSalt: z.string().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  lastLoginAt: z.string().datetime().nullable(),
});

export const eventSummaryRecordSchema = z.object({
  eventCode: eventCodeSchema,
  eventName: z.string().min(1),
  status: eventStatusSchema,
  theme: z.string().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const heroAvatarAssetRecordSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  archetype: z.string().trim().min(1).max(80),
  imagePath: z.string().trim().min(1).max(300),
  accentColor: z.string().trim().min(4).max(32),
  version: z.number().int().positive(),
  active: z.boolean(),
});

export const heroAvatarAssetListSchema = z.array(heroAvatarAssetRecordSchema);

export const participantRecordSchema = z.object({
  id: z.string().min(1),
  employeeCode: z.string().trim().min(1).max(64),
  fullName: z.string().trim().min(1).max(120),
  department: z.string().trim().min(1).max(120),
  avatarUrl: z.string().url().nullable(),
  avatarAssetId: z.string().trim().min(1).max(64).nullable().optional().default(null),
  active: z.boolean(),
  participationStatus: participationStatusSchema,
  completedSessionId: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createParticipantSchema = z.object({
  employeeCode: z.string().trim().min(1).max(64),
  fullName: z.string().trim().min(1).max(120),
  department: z.string().trim().min(1).max(120),
  avatarUrl: z.string().url().nullable().optional().default(null),
  avatarAssetId: z.string().trim().min(1).max(64).nullable().optional().default(null),
  active: z.boolean().optional().default(true),
});

export const updateParticipantSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  department: z.string().trim().min(1).max(120).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  avatarAssetId: z.string().trim().min(1).max(64).nullable().optional(),
  active: z.boolean().optional(),
});

export const missionDifficultySchema = z.enum(['EASY', 'MEDIUM', 'HARD', 'EXTREME']);

export const assetPathOrUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (v) => /^https?:\/\//i.test(v) || v.startsWith('/uploads/') || v.startsWith('/assets/'),
    'Must be a valid http(s) URL or local asset path',
  );

export const challengeRecordSchema = z.object({
  id: z.string().min(1),
  missionCode: z.string().trim().min(1).max(32).nullable().optional().default(null),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1000),
  instructions: z.string().trim().max(2000),
  thumbnailUrl: assetPathOrUrlSchema.nullable(),
  iconName: z.string().trim().min(1).max(40).nullable().optional().default(null),
  difficulty: missionDifficultySchema.nullable().optional().default(null),
  active: z.boolean(),
  displayOrder: z.number().int().nonnegative(),
  durationSeconds: z.number().int().positive().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createChallengeSchema = z.object({
  missionCode: z.string().trim().min(1).max(32).nullable().optional().default(null),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1000),
  instructions: z.string().trim().max(2000).optional().default(''),
  thumbnailUrl: assetPathOrUrlSchema.nullable().optional().default(null),
  iconName: z.string().trim().min(1).max(40).nullable().optional().default(null),
  difficulty: missionDifficultySchema.nullable().optional().default(null),
  active: z.boolean().optional().default(true),
  displayOrder: z.number().int().nonnegative().optional().default(0),
  durationSeconds: z.number().int().positive().nullable().optional().default(null),
});

export const updateChallengeSchema = createChallengeSchema.partial();

export const uploadChallengeImageSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  dataBase64: z.string().min(16).max(4_500_000),
});

export const rewardRaritySchema = z.enum(['COMMON', 'RARE', 'EPIC', 'LEGENDARY']);

export const rewardRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000),
  imageUrl: assetPathOrUrlSchema.nullable(),
  rarity: rewardRaritySchema.nullable().optional(),
  rewardCode: z.string().trim().max(80).nullable().optional(),
  deliveryInstructions: z.string().trim().max(500).nullable().optional(),
  revealSound: assetPathOrUrlSchema.nullable().optional(),
  revealDurationMs: z.number().int().min(1000).max(15000).nullable().optional(),
  totalQuantity: z.number().int().nonnegative(),
  availableQuantity: z.number().int().nonnegative(),
  reservedQuantity: z.number().int().nonnegative(),
  revealedQuantity: z.number().int().nonnegative(),
  awardedQuantity: z.number().int().nonnegative(),
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createRewardSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional().default(''),
  imageUrl: assetPathOrUrlSchema.nullable().optional().default(null),
  rarity: rewardRaritySchema.nullable().optional().default(null),
  rewardCode: z.string().trim().max(80).nullable().optional().default(null),
  deliveryInstructions: z.string().trim().max(500).nullable().optional().default(null),
  revealSound: assetPathOrUrlSchema.nullable().optional().default(null),
  revealDurationMs: z.number().int().min(1000).max(15000).nullable().optional().default(null),
  totalQuantity: z.number().int().positive(),
  active: z.boolean().optional().default(true),
});

export const rewardReservationRecordSchema = z.object({
  id: z.string().min(1),
  rewardId: z.string().min(1),
  participantId: z.string().min(1),
  playerSessionId: z.string().min(1),
  status: rewardReservationStatusSchema,
  reservedAt: z.string().datetime(),
  revealedAt: z.string().datetime().nullable(),
  awardedAt: z.string().datetime().nullable(),
});

export const playerSessionRecordSchema = z.object({
  id: z.string().min(1),
  participantId: z.string().min(1),
  status: playerSessionStatusSchema,
  challengeId: z.string().nullable(),
  challengeSelectedAt: z.string().datetime().nullable(),
  challengeCompletedAt: z.string().datetime().nullable(),
  rewardReservationId: z.string().nullable(),
  rewardId: z.string().nullable(),
  stopChallengeResultId: z.string().nullable(),
  summonedAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable(),
  updatedAt: z.string().datetime(),
});

export const emergencyPauseSnapshotSchema = z.object({
  pausedAt: z.string().datetime(),
  pausedBy: z.string().min(1),
  reason: z.string().min(1).max(500),
  previousEventStatus: eventStatusSchema,
  preservedScene: sceneCodeSchema,
  preservedPlayerSessionId: z.string().nullable(),
  preservedChallengeId: z.string().nullable(),
  preservedRewardReservationId: z.string().nullable(),
  preservedStopChallengeResultId: z.string().nullable(),
  preservedMiniGameSessionId: z.string().nullable(),
});

export const emergencyPauseCommandSchema = z.object({
  commandId: commandIdSchema,
  reason: z.string().trim().min(1).max(500).optional().default('Emergency Pause activated by Admin'),
  expectedStateVersion: z.number().int().nonnegative().optional(),
});

export const resumeCommandSchema = z.object({
  commandId: commandIdSchema,
  expectedStateVersion: z.number().int().nonnegative().optional(),
});

export const skipSceneCommandSchema = z.object({
  commandId: commandIdSchema,
  expectedStateVersion: z.number().int().nonnegative(),
  reason: z.string().trim().max(500).optional(),
});

export const stageCommandSchema = z.object({
  commandId: commandIdSchema,
  expectedStateVersion: z.number().int().nonnegative().optional(),
});

export const selectChallengeCommandSchema = z.object({
  commandId: commandIdSchema,
  challengeId: z.string().min(1),
});

export const reserveRewardCommandSchema = z.object({
  commandId: commandIdSchema,
  rewardId: z.string().min(1),
});

export function createJsonDocumentEnvelopeSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    schemaVersion: z.number().int().positive(),
    dataVersion: z.number().int().nonnegative(),
    updatedAt: z.string().datetime(),
    data: dataSchema,
  });
}

export const systemStateRecordSchema = z.object({
  stateVersion: z.number().int().nonnegative(),
  eventStatus: eventStatusSchema,
  currentScene: sceneCodeSchema,
  activeEventCode: z.string().nullable(),
  activePlayerSessionId: z.string().nullable(),
  activeMiniGameSessionId: z.string().nullable(),
  lastCommandId: z.string().nullable(),
  emergencyPaused: z.boolean().default(false),
  emergencyPauseSnapshot: emergencyPauseSnapshotSchema.nullable().default(null),
  processedCommandIds: z.array(z.string()).default([]),
});

export const auditLogEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().datetime(),
  actor: z.enum(['ADMIN', 'PRESENTATION', 'SYSTEM']),
  action: z.string().min(1),
  commandId: z.string().nullable(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  stateVersion: z.number().int().nonnegative().nullable(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateEventConfigSchema = z.object({
  eventName: z.string().trim().min(2).max(160).optional(),
  eventCode: eventCodeSchema.optional(),
  theme: z.string().trim().min(1).max(80).optional(),
});

export const updateRewardSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  imageUrl: assetPathOrUrlSchema.nullable().optional(),
  rarity: rewardRaritySchema.nullable().optional(),
  rewardCode: z.string().trim().max(80).nullable().optional(),
  deliveryInstructions: z.string().trim().max(500).nullable().optional(),
  revealSound: assetPathOrUrlSchema.nullable().optional(),
  revealDurationMs: z.number().int().min(1000).max(15000).nullable().optional(),
  totalQuantity: z.number().int().nonnegative().optional(),
  active: z.boolean().optional(),
});

export const importParticipantsCsvSchema = z.object({
  csvText: z.string().min(1, 'CSV content is required').max(500_000),
});

export const mediaCategorySchema = z.enum(['IMAGE', 'VIDEO', 'AUDIO', 'MODEL_3D', 'TEXTURE']);

export const mediaAssetRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(160),
  category: mediaCategorySchema,
  objectKey: z.string().trim().min(1).max(500),
  url: z.string().url(),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
});

export const createMediaAssetSchema = z.object({
  name: z.string().trim().min(1).max(160),
  category: mediaCategorySchema,
  objectKey: z.string().trim().min(1).max(500),
  url: z.string().url(),
  mimeType: z.string().trim().min(1).max(120).optional().default('application/octet-stream'),
  sizeBytes: z.number().int().nonnegative().optional().default(0),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const stopChallengeResultRecordSchema = z.object({
  id: z.string().min(1),
  sessionId: z.string().min(1),
  participantId: z.string().min(1),
  participantName: z.string().min(1),
  department: z.string().min(1),
  algorithmVersion: z.string().min(1),
  startedAt: z.string().datetime(),
  stoppedAt: z.string().datetime().nullable(),
  serverElapsedMs: z.number().int().nonnegative().nullable(),
  score: z.number().nullable(),
  displayValue: z.number().nullable(),
  isValid: z.boolean(),
  finalized: z.boolean(),
  metadata: z.record(z.unknown()).optional(),
});

export const stopChallengeStartSchema = z.object({
  commandId: commandIdSchema,
});

export const stopChallengeStopSchema = z.object({
  commandId: commandIdSchema,
  rawClientMetric: z.number().optional(),
});

export const miniGameRecordSchema = z.object({
  id: z.string().min(1),
  code: z.string().trim().min(2).max(64),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500),
  active: z.boolean(),
  createdAt: z.string().datetime(),
});

export const createMiniGameSchema = z.object({
  code: z.string().trim().min(2).max(64),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional().default(''),
  active: z.boolean().optional().default(true),
});

export const miniGameResultRecordSchema = z.object({
  id: z.string().min(1),
  miniGameId: z.string().min(1),
  participantName: z.string().trim().min(1).max(120),
  score: z.number(),
  recordedAt: z.string().datetime(),
});

export const recordMiniGameResultSchema = z.object({
  miniGameId: z.string().min(1),
  participantName: z.string().trim().min(1).max(120),
  score: z.number(),
});

export const stopChallengeResultListSchema = z.array(stopChallengeResultRecordSchema);
export const miniGameListSchema = z.array(miniGameRecordSchema);
export const miniGameResultListSchema = z.array(miniGameResultRecordSchema);
export const mediaAssetListSchema = z.array(mediaAssetRecordSchema);
export const participantListSchema = z.array(participantRecordSchema);
export const challengeListSchema = z.array(challengeRecordSchema);
export const rewardListSchema = z.array(rewardRecordSchema);
export const rewardReservationListSchema = z.array(rewardReservationRecordSchema);
export const playerSessionListSchema = z.array(playerSessionRecordSchema);
export const genericRecordListSchema = z.array(z.record(z.unknown()));
export const auditLogListSchema = z.array(auditLogEntrySchema);
