import { ERROR_CODES, SOCKET_EVENTS } from '@vacif/contracts';
import { nowIso } from '@vacif/shared-utils';
import type { EmergencyPauseSnapshot, SceneCode, SystemStateRecord } from '@vacif/types';
import type { CommandBus } from '../../core/command-bus/command-bus.js';
import {
  assertEventTransition,
  resolveContinueScene,
} from '../../core/state-machine/event-state-machine.js';
import {
  SKIP_SCENE_ALLOWLIST,
  validateSkipSceneCommand,
} from '../../core/state-machine/skip-allowlist.js';
import type { StorageManager } from '../../infrastructure/json-storage/storage-manager.js';
import { ConflictError } from '../../shared/errors.js';
import type { RealtimeBroadcaster } from '../participants/participant-service.js';

export class StorylineService {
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

  getSkipAllowlist() {
    return [...SKIP_SCENE_ALLOWLIST];
  }

  async startEvent(params: { commandId: string; expectedStateVersion?: number }) {
    return this.commandBus.execute<SystemStateRecord>({
      commandId: params.commandId,
      action: 'EVENT_STARTED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      entityType: 'event',
      handler: async (currentState) => {
        assertEventTransition(currentState.eventStatus, 'RUNNING');

        await this.storage.eventRepo.update((ev) => ({
          ...ev,
          status: 'RUNNING',
          updatedAt: nowIso(),
        }));

        const nextState = {
          eventStatus: 'RUNNING' as const,
          currentScene: currentState.currentScene,
          activeEventCode: currentState.activeEventCode,
          activePlayerSessionId: currentState.activePlayerSessionId,
          activeMiniGameSessionId: currentState.activeMiniGameSessionId,
          emergencyPaused: false,
          emergencyPauseSnapshot: null,
        };

        return {
          nextState,
          data: {
            ...nextState,
            stateVersion: currentState.stateVersion + 1,
            lastCommandId: params.commandId,
            processedCommandIds: currentState.processedCommandIds,
          },
          afterPersist: async (committedState) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => currentState,
    });
  }

  /**
   * RULE 1 — EMERGENCY PAUSE OVERLAY
   * Preserves scene, active player session, challenge selection, reward reservation,
   * and any persisted game state. Persists before emitting event:emergency_paused.
   * Duplicate Emergency Pause (even with a new commandId) is safely rejected or no-op
   * without corrupting previousEventStatus or snapshot.
   */
  async emergencyPause(params: {
    commandId: string;
    adminUsername: string;
    reason: string;
    expectedStateVersion?: number;
  }) {
    return this.commandBus.execute<{
      state: SystemStateRecord;
      snapshot: EmergencyPauseSnapshot;
    }>({
      commandId: params.commandId,
      action: 'EVENT_EMERGENCY_PAUSED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      allowDuringEmergencyPause: true,
      entityType: 'event',
      handler: async (currentState) => {
        // Guard against duplicate Emergency Pause with a different commandId
        if (currentState.emergencyPaused && currentState.emergencyPauseSnapshot) {
          throw new ConflictError(
            'Event is already in Emergency Pause state',
            ERROR_CODES.EMERGENCY_PAUSED,
            { snapshot: currentState.emergencyPauseSnapshot },
          );
        }

        if (currentState.eventStatus === 'COMPLETED' || currentState.eventStatus === 'CANCELLED') {
          throw new ConflictError(
            `Cannot activate Emergency Pause when event is ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const sessionsDoc = await this.storage.playerSessionsRepo.read();
        const activeSession = currentState.activePlayerSessionId
          ? (sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId) ?? null)
          : null;

        const pauseSnapshot: EmergencyPauseSnapshot = {
          pausedAt: nowIso(),
          pausedBy: params.adminUsername,
          reason: params.reason,
          previousEventStatus: currentState.eventStatus,
          preservedScene: currentState.currentScene,
          preservedPlayerSessionId: currentState.activePlayerSessionId,
          preservedChallengeId: activeSession?.challengeId ?? null,
          preservedRewardReservationId: activeSession?.rewardReservationId ?? null,
          preservedStopChallengeResultId: activeSession?.stopChallengeResultId ?? null,
          preservedMiniGameSessionId: currentState.activeMiniGameSessionId,
        };

        await this.storage.eventRepo.update((ev) => ({
          ...ev,
          status: 'PAUSED',
          updatedAt: nowIso(),
        }));

        const nextState = {
          eventStatus: 'PAUSED' as const,
          currentScene: currentState.currentScene,
          activeEventCode: currentState.activeEventCode,
          activePlayerSessionId: currentState.activePlayerSessionId,
          activeMiniGameSessionId: currentState.activeMiniGameSessionId,
          emergencyPaused: true,
          emergencyPauseSnapshot: pauseSnapshot,
        };

        return {
          nextState,
          data: {
            state: {
              ...nextState,
              stateVersion: currentState.stateVersion + 1,
              lastCommandId: params.commandId,
              processedCommandIds: currentState.processedCommandIds,
            },
            snapshot: pauseSnapshot,
          },
          auditMetadata: {
            reason: params.reason,
            preservedScene: pauseSnapshot.preservedScene,
            preservedPlayerSessionId: pauseSnapshot.preservedPlayerSessionId,
            preservedRewardReservationId: pauseSnapshot.preservedRewardReservationId,
          },
          afterPersist: async (committedState, data) => {
            const presentationSnapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_EMERGENCY_PAUSED, {
              snapshot: data.snapshot,
              presentation: presentationSnapshot,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, presentationSnapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        if (!currentState.emergencyPauseSnapshot) {
          throw new ConflictError(
            'Emergency Pause snapshot no longer active',
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        return {
          state: currentState,
          snapshot: currentState.emergencyPauseSnapshot,
        };
      },
    });
  }

  /**
   * RULE 1 — RESUME FROM EMERGENCY PAUSE OR STANDARD PAUSE
   * Restores exact pre-pause status & scene without losing player session, challenge, or reward reservation.
   */
  async resumeEvent(params: { commandId: string; expectedStateVersion?: number }) {
    return this.commandBus.execute<SystemStateRecord>({
      commandId: params.commandId,
      action: 'EVENT_RESUMED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      allowDuringEmergencyPause: true,
      entityType: 'event',
      handler: async (currentState) => {
        if (!currentState.emergencyPaused && currentState.eventStatus !== 'PAUSED') {
          throw new ConflictError(
            `Cannot resume event from status ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const restoredStatus =
          currentState.emergencyPauseSnapshot?.previousEventStatus ?? 'RUNNING';
        const restoredScene =
          currentState.emergencyPauseSnapshot?.preservedScene ?? currentState.currentScene;

        await this.storage.eventRepo.update((ev) => ({
          ...ev,
          status: restoredStatus,
          updatedAt: nowIso(),
        }));

        const nextState = {
          eventStatus: restoredStatus,
          currentScene: restoredScene,
          activeEventCode: currentState.activeEventCode,
          activePlayerSessionId: currentState.activePlayerSessionId,
          activeMiniGameSessionId: currentState.activeMiniGameSessionId,
          emergencyPaused: false,
          emergencyPauseSnapshot: null,
        };

        return {
          nextState,
          data: {
            ...nextState,
            stateVersion: currentState.stateVersion + 1,
            lastCommandId: params.commandId,
            processedCommandIds: currentState.processedCommandIds,
          },
          auditMetadata: {
            restoredStatus,
            restoredScene,
          },
          afterPersist: async (committedState) => {
            const presentationSnapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_RESUMED, {
              restoredStatus,
              restoredScene,
              presentation: presentationSnapshot,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, presentationSnapshot);
          },
        };
      },
      onReplay: async (currentState) => currentState,
    });
  }

  /**
   * RULE 2 — SKIP SCENE ALLOWLIST
   * Enforces all 5 backend guards (allowlist, mandatory scene, preconditions, event status, state version).
   */
  async skipScene(params: {
    commandId: string;
    expectedStateVersion: number;
    reason?: string;
  }) {
    return this.commandBus.execute<{
      previousScene: SceneCode;
      currentScene: SceneCode;
      stateVersion: number;
    }>({
      commandId: params.commandId,
      action: 'SCENE_SKIPPED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      entityType: 'storyline',
      handler: async (currentState) => {
        const sessionsDoc = await this.storage.playerSessionsRepo.read();
        const activeSession = currentState.activePlayerSessionId
          ? (sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId) ?? null)
          : null;

        const { rule, nextSceneId } = validateSkipSceneCommand({
          state: currentState,
          activeSession,
          expectedStateVersion: params.expectedStateVersion,
        });

        // Keep player session synchronized if skipping HERO_ARRIVAL -> MISSION_SELECTION
        if (currentState.currentScene === 'HERO_ARRIVAL' && activeSession) {
          await this.storage.playerSessionsRepo.update((list) =>
            list.map((s) =>
              s.id === activeSession.id
                ? { ...s, status: 'MISSION_SELECTION', updatedAt: nowIso() }
                : s,
            ),
          );
        }

        const nextState = {
          eventStatus: currentState.eventStatus,
          currentScene: nextSceneId,
          activeEventCode: currentState.activeEventCode,
          activePlayerSessionId: currentState.activePlayerSessionId,
          activeMiniGameSessionId: currentState.activeMiniGameSessionId,
          emergencyPaused: false,
          emergencyPauseSnapshot: null,
        };

        return {
          nextState,
          data: {
            previousScene: currentState.currentScene,
            currentScene: nextSceneId,
            stateVersion: currentState.stateVersion + 1,
          },
          auditMetadata: {
            skippedScene: currentState.currentScene,
            nextScene: nextSceneId,
            policyReason: rule.skipReason,
            adminReason: params.reason ?? null,
          },
          afterPersist: async (committedState, data) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_SCENE_CHANGED, {
              previousScene: data.previousScene,
              currentScene: data.currentScene,
              skipped: true,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => ({
        previousScene: currentState.currentScene,
        currentScene: currentState.currentScene,
        stateVersion: currentState.stateVersion,
      }),
    });
  }

  async continueScene(params: { commandId: string; expectedStateVersion?: number }) {
    return this.commandBus.execute<{
      previousScene: SceneCode;
      currentScene: SceneCode;
      stateVersion: number;
    }>({
      commandId: params.commandId,
      action: 'SCENE_CONTINUED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      entityType: 'storyline',
      handler: async (currentState) => {
        if (currentState.eventStatus !== 'RUNNING') {
          throw new ConflictError(
            `Cannot continue scene while event status is ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const sessionsDoc = await this.storage.playerSessionsRepo.read();
        const activeSession = currentState.activePlayerSessionId
          ? (sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId) ?? null)
          : null;

        const nextScene = resolveContinueScene(currentState, activeSession);
        let nextPlayerSessionId = currentState.activePlayerSessionId;

        if (nextScene === 'MISSION_SELECTION' && activeSession) {
          await this.storage.playerSessionsRepo.update((list) =>
            list.map((s) =>
              s.id === activeSession.id
                ? { ...s, status: 'MISSION_SELECTION', updatedAt: nowIso() }
                : s,
            ),
          );
        }

        if (nextScene === 'NEXT_HERO' && activeSession) {
          const now = nowIso();
          await this.storage.playerSessionsRepo.update((list) =>
            list.map((s) =>
              s.id === activeSession.id
                ? { ...s, status: 'COMPLETED', completedAt: now, updatedAt: now }
                : s,
            ),
          );
          await this.storage.participantsRepo.update((list) =>
            list.map((p) =>
              p.id === activeSession.participantId
                ? { ...p, participationStatus: 'COMPLETED', updatedAt: now }
                : p,
            ),
          );
          nextPlayerSessionId = null;
        }

        const nextState = {
          eventStatus: currentState.eventStatus,
          currentScene: nextScene,
          activeEventCode: currentState.activeEventCode,
          activePlayerSessionId: nextPlayerSessionId,
          activeMiniGameSessionId: currentState.activeMiniGameSessionId,
          emergencyPaused: false,
          emergencyPauseSnapshot: null,
        };

        return {
          nextState,
          data: {
            previousScene: currentState.currentScene,
            currentScene: nextScene,
            stateVersion: currentState.stateVersion + 1,
          },
          auditMetadata: {
            previousScene: currentState.currentScene,
            nextScene,
          },
          afterPersist: async (committedState, data) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_SCENE_CHANGED, {
              previousScene: data.previousScene,
              currentScene: data.currentScene,
              skipped: false,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => ({
        previousScene: currentState.currentScene,
        currentScene: currentState.currentScene,
        stateVersion: currentState.stateVersion,
      }),
    });
  }

  async endEvent(params: { commandId: string; expectedStateVersion?: number }) {
    return this.commandBus.execute<SystemStateRecord>({
      commandId: params.commandId,
      action: 'EVENT_ENDED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      entityType: 'event',
      handler: async (currentState) => {
        assertEventTransition(currentState.eventStatus, 'COMPLETED');

        await this.storage.eventRepo.update((ev) => ({
          ...ev,
          status: 'COMPLETED',
          updatedAt: nowIso(),
        }));

        const nextState = {
          eventStatus: 'COMPLETED' as const,
          currentScene: 'EVENT_FINALE' as const,
          activeEventCode: currentState.activeEventCode,
          activePlayerSessionId: null,
          activeMiniGameSessionId: null,
          emergencyPaused: false,
          emergencyPauseSnapshot: null,
        };

        return {
          nextState,
          data: {
            ...nextState,
            stateVersion: currentState.stateVersion + 1,
            lastCommandId: params.commandId,
            processedCommandIds: currentState.processedCommandIds,
          },
          afterPersist: async (committedState) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => currentState,
    });
  }
}
