import { ERROR_CODES, SOCKET_EVENTS } from '@vacif/contracts';
import { generateId, nowIso } from '@vacif/shared-utils';
import type { ChallengeRecord, PlayerSessionRecord } from '@vacif/types';
import type { CommandBus } from '../../core/command-bus/command-bus.js';
import type { StorageManager } from '../../infrastructure/json-storage/storage-manager.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import type { RealtimeBroadcaster } from '../participants/participant-service.js';

export class ChallengeService {
  private readonly storage: StorageManager;
  private readonly commandBus: CommandBus;
  private readonly broadcaster?: RealtimeBroadcaster;

  constructor(options: {
    storage: StorageManager;
    commandBus: CommandBus;
    broadcaster?: RealtimeBroadcaster;
  }) {
    this.storage = options.storage;
    this.commandBus = options.commandBus;
    this.broadcaster = options.broadcaster;
  }

  async list(): Promise<ChallengeRecord[]> {
    const doc = await this.storage.challengesRepo.read();
    return [...doc.data].sort((a, b) => a.displayOrder - b.displayOrder);
  }

  async create(input: {
    missionCode?: string | null;
    name: string;
    description: string;
    instructions?: string;
    thumbnailUrl?: string | null;
    iconName?: string | null;
    difficulty?: ChallengeRecord['difficulty'];
    active?: boolean;
    displayOrder?: number;
    durationSeconds?: number | null;
  }): Promise<ChallengeRecord> {
    const now = nowIso();
    const created: ChallengeRecord = {
      id: generateId('msn'),
      missionCode: input.missionCode ?? null,
      name: input.name,
      description: input.description,
      instructions: input.instructions ?? '',
      thumbnailUrl: input.thumbnailUrl ?? null,
      iconName: input.iconName ?? null,
      difficulty: input.difficulty ?? null,
      active: input.active ?? true,
      displayOrder: input.displayOrder ?? 0,
      durationSeconds: input.durationSeconds ?? null,
      createdAt: now,
      updatedAt: now,
    };

    await this.storage.challengesRepo.update((list) => [...list, created]);
    await this.storage.appendAuditLog({
      actor: 'ADMIN',
      action: 'CHALLENGE_CREATED',
      entityType: 'challenge',
      entityId: created.id,
    });
    await this.broadcastPresentationSnapshot();
    return created;
  }

  async update(
    id: string,
    patch: Partial<{
      missionCode: string | null;
      name: string;
      description: string;
      instructions: string;
      thumbnailUrl: string | null;
      iconName: string | null;
      difficulty: ChallengeRecord['difficulty'];
      active: boolean;
      displayOrder: number;
      durationSeconds: number | null;
    }>,
  ): Promise<ChallengeRecord> {
    let updated!: ChallengeRecord;
    await this.storage.challengesRepo.update((list) => {
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) {
        throw new NotFoundError(`Challenge ${id} not found`);
      }
      updated = {
        ...list[idx]!,
        ...patch,
        updatedAt: nowIso(),
      };
      const next = [...list];
      next[idx] = updated;
      return next;
    });
    await this.storage.appendAuditLog({
      actor: 'ADMIN',
      action: 'CHALLENGE_UPDATED',
      entityType: 'challenge',
      entityId: updated.id,
    });
    await this.broadcastPresentationSnapshot();
    return updated;
  }

  private async broadcastPresentationSnapshot(): Promise<void> {
    if (!this.broadcaster) return;
    const stateDoc = await this.storage.systemStateRepo.read();
    const snapshot = await this.storage.getPresentationSnapshot(
      stateDoc.data.activeEventCode ?? 'VACIF2026',
    );
    this.broadcaster.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
  }

  /**
   * Player directly selects a challenge on Presentation.
   * Enforces single selection per player session & blocks during Emergency Pause.
   */
  async selectChallenge(params: { commandId: string; challengeId: string }) {
    return this.commandBus.execute<{
      session: PlayerSessionRecord;
      challenge: ChallengeRecord;
    }>({
      commandId: params.commandId,
      action: 'CHALLENGE_SELECTED',
      actor: 'PRESENTATION',
      entityType: 'challenge',
      entityId: params.challengeId,
      handler: async (currentState) => {
        if (currentState.eventStatus !== 'RUNNING') {
          throw new ConflictError(
            `Cannot select challenge while event status is ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (currentState.currentScene !== 'MISSION_SELECTION') {
          throw new ConflictError(
            `Challenge selection is only allowed in MISSION_SELECTION (current: ${currentState.currentScene})`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (!currentState.activePlayerSessionId) {
          throw new ConflictError('No active player session', ERROR_CODES.PRECONDITION_NOT_MET);
        }

        const [challengesDoc, sessionsDoc] = await Promise.all([
          this.storage.challengesRepo.read(),
          this.storage.playerSessionsRepo.read(),
        ]);

        const challenge = challengesDoc.data.find((c) => c.id === params.challengeId && c.active);
        if (!challenge) {
          throw new NotFoundError(`Active challenge ${params.challengeId} not found`);
        }

        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        if (!session) {
          throw new NotFoundError('Active player session not found');
        }
        if (session.challengeId !== null) {
          throw new ConflictError(
            'A challenge has already been selected for this player session',
            ERROR_CODES.CHALLENGE_ALREADY_SELECTED,
          );
        }

        const now = nowIso();
        const updatedSession: PlayerSessionRecord = {
          ...session,
          challengeId: challenge.id,
          challengeSelectedAt: now,
          status: 'MISSION_EXECUTION',
          updatedAt: now,
        };

        await this.storage.playerSessionsRepo.update((list) =>
          list.map((s) => (s.id === updatedSession.id ? updatedSession : s)),
        );

        return {
          nextState: {
            eventStatus: currentState.eventStatus,
            currentScene: 'MISSION_EXECUTION',
            activeEventCode: currentState.activeEventCode,
            activePlayerSessionId: updatedSession.id,
            activeMiniGameSessionId: currentState.activeMiniGameSessionId,
            emergencyPaused: false,
            emergencyPauseSnapshot: null,
          },
          data: { session: updatedSession, challenge },
          auditMetadata: {
            sessionId: updatedSession.id,
            challengeId: challenge.id,
          },
          afterPersist: async (committedState, data) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_CHALLENGE_SELECTED, {
              session: data.session,
              challenge: data.challenge,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        const [sessionsDoc, challengesDoc] = await Promise.all([
          this.storage.playerSessionsRepo.read(),
          this.storage.challengesRepo.read(),
        ]);
        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        const challenge = session?.challengeId
          ? challengesDoc.data.find((c) => c.id === session.challengeId)
          : undefined;
        if (!session || !challenge) {
          throw new NotFoundError('Unable to replay challenge selection');
        }
        return { session, challenge };
      },
    });
  }

  /**
   * Admin confirms mission completion and advances stage to GALACTIC_LOOT_SELECTION.
   */
  async completeChallenge(params: { commandId: string; expectedStateVersion?: number }) {
    return this.commandBus.execute<{ session: PlayerSessionRecord }>({
      commandId: params.commandId,
      action: 'CHALLENGE_COMPLETED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      entityType: 'player_session',
      handler: async (currentState) => {
        if (currentState.eventStatus !== 'RUNNING') {
          throw new ConflictError(
            `Cannot complete challenge while event status is ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (currentState.currentScene !== 'MISSION_EXECUTION') {
          throw new ConflictError(
            `Mission completion requires MISSION_EXECUTION scene (current: ${currentState.currentScene})`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (!currentState.activePlayerSessionId) {
          throw new ConflictError('No active player session', ERROR_CODES.PRECONDITION_NOT_MET);
        }

        const sessionsDoc = await this.storage.playerSessionsRepo.read();
        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        if (!session || !session.challengeId) {
          throw new ConflictError(
            'Active player session has no selected challenge',
            ERROR_CODES.PRECONDITION_NOT_MET,
          );
        }

        const now = nowIso();
        const updatedSession: PlayerSessionRecord = {
          ...session,
          challengeCompletedAt: now,
          status: 'REWARD_SELECTION',
          updatedAt: now,
        };

        await this.storage.playerSessionsRepo.update((list) =>
          list.map((s) => (s.id === updatedSession.id ? updatedSession : s)),
        );

        return {
          nextState: {
            eventStatus: currentState.eventStatus,
            currentScene: 'GALACTIC_LOOT_SELECTION',
            activeEventCode: currentState.activeEventCode,
            activePlayerSessionId: updatedSession.id,
            activeMiniGameSessionId: currentState.activeMiniGameSessionId,
            emergencyPaused: false,
            emergencyPauseSnapshot: null,
          },
          data: { session: updatedSession },
          auditMetadata: {
            sessionId: updatedSession.id,
            challengeId: updatedSession.challengeId,
          },
          afterPersist: async (committedState) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_SCENE_CHANGED, {
              previousScene: currentState.currentScene,
              currentScene: committedState.currentScene,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        const sessionsDoc = await this.storage.playerSessionsRepo.read();
        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        if (!session) throw new NotFoundError('Unable to replay challenge completion');
        return { session };
      },
    });
  }
}
