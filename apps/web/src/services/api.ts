import {
  API_ROUTES,
  presentationChallengeSelectPath,
  presentationRewardReservePath,
  presentationSnapshotPath,
  presentationStopStartPath,
  presentationStopStopPath,
  type StopChallengeAlgorithmConfig,
} from '@vacif/contracts';
import type {
  AdminSessionInfo,
  ApiResponse,
  BackupFileSummary,
  ChallengeRecord,
  CommandCenterSnapshot,
  EventSummaryRecord,
  HealthCheckData,
  HeroAvatarAssetRecord,
  MediaAssetRecord,
  MediaCategory,
  MiniGameRecord,
  MissionDifficulty,
  ParticipantRecord,
  PresentationSnapshot,
  RankingEntry,
  RewardRarity,
  ReportsSummary,
  RewardRecord,
  RewardReservationRecord,
  StopChallengeResultRecord,
  SystemStateRecord,
} from '@vacif/types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    csrfToken?: string;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.csrfToken) {
    headers['x-csrf-token'] = options.csrfToken;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const rawText = await response.text();
  let payload: ApiResponse<T> | null = null;
  if (rawText) {
    try {
      payload = JSON.parse(rawText) as ApiResponse<T>;
    } catch {
      payload = null;
    }
  }

  if (!response.ok || !payload || !payload.ok) {
    const message =
      payload && !payload.ok
        ? payload.error.message
        : `Lỗi máy chủ (HTTP ${response.status}). Vui lòng tải lại trang hoặc đăng nhập lại.`;
    const code = payload && !payload.ok ? payload.error.code : 'HTTP_ERROR';
    throw new ApiClientError(message, response.status, code);
  }
  return payload.data;
}

export function getServerHealth(): Promise<HealthCheckData> {
  return requestJson<HealthCheckData>(API_ROUTES.HEALTH);
}

export function getSystemState(): Promise<SystemStateRecord> {
  return requestJson<SystemStateRecord>(API_ROUTES.SYSTEM_STATE);
}

export function getAuthMe(): Promise<AdminSessionInfo> {
  return requestJson<AdminSessionInfo>(API_ROUTES.AUTH_ME);
}

export function loginAdmin(username: string, password: string): Promise<AdminSessionInfo> {
  return requestJson<AdminSessionInfo>(API_ROUTES.AUTH_LOGIN, {
    method: 'POST',
    body: { username, password },
  });
}

export function logoutAdmin(csrfToken: string): Promise<{ loggedOut: boolean }> {
  return requestJson<{ loggedOut: boolean }>(API_ROUTES.AUTH_LOGOUT, {
    method: 'POST',
    csrfToken,
  });
}

export function changeAdminPassword(
  csrfToken: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ changed: boolean }> {
  return requestJson<{ changed: boolean }>(API_ROUTES.AUTH_CHANGE_PASSWORD, {
    method: 'POST',
    csrfToken,
    body: { currentPassword, newPassword },
  });
}

export function getCommandCenterSnapshot(): Promise<CommandCenterSnapshot> {
  return requestJson<CommandCenterSnapshot>(API_ROUTES.COMMAND_CENTER_SNAPSHOT);
}

export function triggerSystemBackup(
  csrfToken: string,
): Promise<{ timestamp: string; fileCount: number }> {
  return requestJson<{ timestamp: string; fileCount: number }>(API_ROUTES.SYSTEM_BACKUP, {
    method: 'POST',
    csrfToken,
  });
}

export function listSystemBackups(): Promise<BackupFileSummary[]> {
  return requestJson<BackupFileSummary[]>(API_ROUTES.SYSTEM_BACKUPS);
}

export function resetEventProgress(
  csrfToken: string,
): Promise<{ reset: boolean; backupTimestamp: string }> {
  return requestJson<{ reset: boolean; backupTimestamp: string }>(API_ROUTES.SYSTEM_RESET, {
    method: 'POST',
    csrfToken,
  });
}

export function getPresentationSnapshot(eventCode: string): Promise<PresentationSnapshot> {
  return requestJson<PresentationSnapshot>(presentationSnapshotPath(eventCode));
}

export function selectStageChallenge(
  eventCode: string,
  commandId: string,
  challengeId: string,
): Promise<unknown> {
  return requestJson<unknown>(presentationChallengeSelectPath(eventCode), {
    method: 'POST',
    body: { commandId, challengeId },
  });
}

export function reserveStageReward(
  eventCode: string,
  commandId: string,
  rewardId: string,
): Promise<unknown> {
  return requestJson<unknown>(presentationRewardReservePath(eventCode), {
    method: 'POST',
    body: { commandId, rewardId },
  });
}

export function startStageStopChallenge(eventCode: string, commandId: string): Promise<unknown> {
  return requestJson<unknown>(presentationStopStartPath(eventCode), {
    method: 'POST',
    body: { commandId },
  });
}

export function stopStageStopChallenge(
  eventCode: string,
  commandId: string,
  rawClientMetric?: number,
): Promise<unknown> {
  return requestJson<unknown>(presentationStopStopPath(eventCode), {
    method: 'POST',
    body: { commandId, rawClientMetric },
  });
}

export function postStageCommand(
  route: string,
  csrfToken: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  return requestJson<unknown>(route, {
    method: 'POST',
    csrfToken,
    body,
  });
}

// --- Event Configuration ---

export function updateEventConfig(
  csrfToken: string,
  patch: { eventName?: string; eventCode?: string; theme?: string },
): Promise<EventSummaryRecord> {
  return requestJson<EventSummaryRecord>(API_ROUTES.EVENT_CONFIG, {
    method: 'PATCH',
    csrfToken,
    body: patch,
  });
}

// --- Hero Avatars & Participants ---

export function listHeroAvatars(): Promise<HeroAvatarAssetRecord[]> {
  return requestJson<HeroAvatarAssetRecord[]>(API_ROUTES.HERO_AVATARS);
}

export function listParticipants(): Promise<ParticipantRecord[]> {
  return requestJson<ParticipantRecord[]>(API_ROUTES.PARTICIPANTS);
}

export function createParticipant(
  csrfToken: string,
  input: {
    employeeCode: string;
    fullName: string;
    department: string;
    avatarAssetId?: string | null;
    active?: boolean;
  },
): Promise<ParticipantRecord> {
  return requestJson<ParticipantRecord>(API_ROUTES.PARTICIPANTS, {
    method: 'POST',
    csrfToken,
    body: input,
  });
}

export function updateParticipant(
  csrfToken: string,
  id: string,
  patch: {
    fullName?: string;
    department?: string;
    avatarAssetId?: string | null;
    active?: boolean;
  },
): Promise<ParticipantRecord> {
  return requestJson<ParticipantRecord>(`${API_ROUTES.PARTICIPANTS}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    csrfToken,
    body: patch,
  });
}

export function deleteParticipant(csrfToken: string, id: string): Promise<{ deleted: boolean }> {
  return requestJson<{ deleted: boolean }>(`${API_ROUTES.PARTICIPANTS}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    csrfToken,
  });
}

export function importParticipantsCsv(
  csrfToken: string,
  csvText: string,
): Promise<{ importedCount: number; skippedDuplicates: string[]; errors: string[] }> {
  return requestJson<{ importedCount: number; skippedDuplicates: string[]; errors: string[] }>(
    API_ROUTES.PARTICIPANTS_IMPORT_CSV,
    {
      method: 'POST',
      csrfToken,
      body: { csvText },
    },
  );
}

export function getParticipantsExportUrl(): string {
  return `${API_BASE_URL}${API_ROUTES.PARTICIPANTS_EXPORT_CSV}`;
}

// --- Challenges / Missions ---

export function listChallenges(): Promise<ChallengeRecord[]> {
  return requestJson<ChallengeRecord[]>(API_ROUTES.CHALLENGES);
}

export function createChallenge(
  csrfToken: string,
  input: {
    missionCode?: string | null;
    name: string;
    description: string;
    instructions?: string;
    thumbnailUrl?: string | null;
    iconName?: string | null;
    difficulty?: MissionDifficulty | null;
    displayOrder?: number;
    durationSeconds?: number | null;
    active?: boolean;
  },
): Promise<ChallengeRecord> {
  return requestJson<ChallengeRecord>(API_ROUTES.CHALLENGES, {
    method: 'POST',
    csrfToken,
    body: input,
  });
}

export function updateChallenge(
  csrfToken: string,
  id: string,
  patch: Partial<{
    missionCode: string | null;
    name: string;
    description: string;
    instructions: string;
    thumbnailUrl: string | null;
    iconName: string | null;
    difficulty: MissionDifficulty | null;
    displayOrder: number;
    durationSeconds: number | null;
    active: boolean;
  }>,
): Promise<ChallengeRecord> {
  return requestJson<ChallengeRecord>(`${API_ROUTES.CHALLENGES}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    csrfToken,
    body: patch,
  });
}

export function uploadChallengeImage(
  csrfToken: string,
  input: {
    fileName: string;
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    dataBase64: string;
  },
): Promise<{ url: string; sizeBytes: number; mimeType: string }> {
  return requestJson<{ url: string; sizeBytes: number; mimeType: string }>(
    API_ROUTES.CHALLENGE_UPLOAD_IMAGE,
    {
      method: 'POST',
      csrfToken,
      body: input,
    },
  );
}

// --- Rewards & Inventory ---

export function listRewards(): Promise<RewardRecord[]> {
  return requestJson<RewardRecord[]>(API_ROUTES.REWARDS);
}

export interface RewardMutationInput {
  name: string;
  description?: string;
  imageUrl?: string | null;
  rarity?: RewardRarity | null;
  rewardCode?: string | null;
  deliveryInstructions?: string | null;
  revealSound?: string | null;
  revealDurationMs?: number | null;
  totalQuantity: number;
  active?: boolean;
}

export function createReward(
  csrfToken: string,
  input: RewardMutationInput,
): Promise<RewardRecord> {
  return requestJson<RewardRecord>(API_ROUTES.REWARDS, {
    method: 'POST',
    csrfToken,
    body: input,
  });
}

export function updateReward(
  csrfToken: string,
  id: string,
  patch: Partial<RewardMutationInput>,
): Promise<RewardRecord> {
  return requestJson<RewardRecord>(`${API_ROUTES.REWARDS}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    csrfToken,
    body: patch,
  });
}

export function listRewardReservations(): Promise<RewardReservationRecord[]> {
  return requestJson<RewardReservationRecord[]>(API_ROUTES.REWARD_RESERVATIONS);
}

// --- Media Library ---

export function listMediaAssets(): Promise<MediaAssetRecord[]> {
  return requestJson<MediaAssetRecord[]>(API_ROUTES.MEDIA_ASSETS);
}

export function createMediaAsset(
  csrfToken: string,
  input: {
    name: string;
    category: MediaCategory;
    objectKey: string;
    url: string;
    mimeType?: string;
    sizeBytes?: number;
  },
): Promise<MediaAssetRecord> {
  return requestJson<MediaAssetRecord>(API_ROUTES.MEDIA_ASSETS, {
    method: 'POST',
    csrfToken,
    body: input,
  });
}

export function deleteMediaAsset(csrfToken: string, id: string): Promise<{ deleted: boolean }> {
  return requestJson<{ deleted: boolean }>(`${API_ROUTES.MEDIA_ASSETS}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    csrfToken,
  });
}

// --- Reports ---

export function getReportsSummary(): Promise<ReportsSummary> {
  return requestJson<ReportsSummary>(API_ROUTES.REPORTS_SUMMARY);
}

// --- Stop Challenge, Rankings & Mini-Games ---

export function getStopChallengeConfig(): Promise<StopChallengeAlgorithmConfig> {
  return requestJson<StopChallengeAlgorithmConfig>(API_ROUTES.STOP_CHALLENGE_CONFIG);
}

export function listStopChallengeResults(): Promise<StopChallengeResultRecord[]> {
  return requestJson<StopChallengeResultRecord[]>(API_ROUTES.STOP_CHALLENGE_RESULTS);
}

export function getGlobalTop3Ranking(): Promise<RankingEntry[]> {
  return requestJson<RankingEntry[]>(API_ROUTES.RANKINGS_TOP3);
}

export function listMiniGames(): Promise<MiniGameRecord[]> {
  return requestJson<MiniGameRecord[]>(API_ROUTES.MINI_GAMES);
}

export function createMiniGame(
  csrfToken: string,
  input: { code: string; name: string; description?: string },
): Promise<MiniGameRecord> {
  return requestJson<MiniGameRecord>(API_ROUTES.MINI_GAMES, {
    method: 'POST',
    csrfToken,
    body: input,
  });
}
