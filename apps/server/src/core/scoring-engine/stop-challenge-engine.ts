import {
  ERROR_CODES,
  SOCKET_EVENTS,
  type StopChallengeAlgorithmConfig,
  type StopChallengeEngine,
  type StopChallengeEvaluationInput,
  type StopChallengeEvaluationResult,
} from '@vacif/contracts';
import { generateId, nowIso } from '@vacif/shared-utils';
import type { StopChallengeResultRecord } from '@vacif/types';
import type { CommandBus } from '../command-bus/command-bus.js';
import type { StorageManager } from '../../infrastructure/json-storage/storage-manager.js';
import type { RealtimeBroadcaster } from '../../modules/participants/participant-service.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';

export interface PrecisionStopChallengeOptions {
  algorithmVersion?: string;
  targetSeconds?: number;
  maxSeconds?: number;
  maxScore?: number;
}

/**
 * Default configurable server-authoritative Stop Challenge engine (ENERGY_REACTOR_PRECISION_v1).
 * Uses backend-measured serverElapsedMs so frontend animation never determines official results.
 * All parameters can be updated cleanly without touching other modules.
 */
export class ConfigurableStopChallengeEngine implements StopChallengeEngine {
  public readonly algorithmVersion: string;
  private readonly targetSeconds: number;
  private readonly maxSeconds: number;
  private readonly maxScore: number;

  constructor(options: PrecisionStopChallengeOptions = {}) {
    this.algorithmVersion = options.algorithmVersion ?? 'ENERGY_REACTOR_PRECISION_v1';
    this.targetSeconds = options.targetSeconds ?? 10.0;
    this.maxSeconds = options.maxSeconds ?? 20.0;
    this.maxScore = options.maxScore ?? 10_000;
  }

  getConfig(): StopChallengeAlgorithmConfig {
    return {
      algorithmVersion: this.algorithmVersion,
      specConfirmed: true,
      targetValue: this.targetSeconds,
      minValue: 0,
      maxValue: this.maxSeconds,
      timeoutMs: Math.round(this.maxSeconds * 1000),
      tieBreakerPolicy: 'HIGHEST_SCORE_THEN_EARLIEST_STOP_TIMESTAMP',
    };
  }

  evaluate(input: StopChallengeEvaluationInput): StopChallengeEvaluationResult {
    const targetMs = Math.round(this.targetSeconds * 1000);
    const timeoutMs = Math.round(this.maxSeconds * 1000);
    const elapsedMs = Math.max(0, input.serverElapsedMs);
    const displayValue = Number((elapsedMs / 1000).toFixed(3));
    const deltaMs = Math.abs(elapsedMs - targetMs);
    const isValid = elapsedMs > 0 && elapsedMs <= timeoutMs;
    const score = isValid ? Math.max(0, Math.round(this.maxScore - deltaMs)) : 0;

    return {
      algorithmVersion: this.algorithmVersion,
      isValid,
      score,
      displayValue,
      metadata: {
        targetSeconds: this.targetSeconds,
        deltaMs,
        timedOut: elapsedMs > timeoutMs,
      },
    };
  }
}

export class StopChallengeService {
  private readonly storage: StorageManager;
  private readonly commandBus: CommandBus;
  private readonly engine: StopChallengeEngine;
  private readonly broadcaster?: RealtimeBroadcaster;

  constructor(options: {
    storage: StorageManager;
    commandBus: CommandBus;
    engine?: StopChallengeEngine;
    broadcaster?: RealtimeBroadcaster;
  }) {
    this.storage = options.storage;
    this.commandBus = options.commandBus;
    this.engine = options.engine ?? new ConfigurableStopChallengeEngine();
    this.broadcaster = options.broadcaster;
  }

  getConfig(): StopChallengeAlgorithmConfig {
    return this.engine.getConfig();
  }

  async listResults(): Promise<StopChallengeResultRecord[]> {
    const doc = await this.storage.stopChallengeResultsRepo.read();
    return doc.data;
  }

  async start(params: { commandId: string }) {
    return this.commandBus.execute<{ result: StopChallengeResultRecord }>({
      commandId: params.commandId,
      action: 'STOP_CHALLENGE_STARTED',
      actor: 'PRESENTATION',
      entityType: 'stop_challenge',
      handler: async (currentState) => {
        if (currentState.eventStatus !== 'RUNNING') {
          throw new ConflictError(
            `Cannot start Stop Challenge while event status is ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (currentState.currentScene !== 'STOP_CHALLENGE') {
          throw new ConflictError(
            `Stop Challenge Start requires STOP_CHALLENGE scene (current: ${currentState.currentScene})`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (!currentState.activePlayerSessionId) {
          throw new ConflictError('No active player session', ERROR_CODES.PRECONDITION_NOT_MET);
        }

        const [sessionsDoc, participantsDoc, resultsDoc] = await Promise.all([
          this.storage.playerSessionsRepo.read(),
          this.storage.participantsRepo.read(),
          this.storage.stopChallengeResultsRepo.read(),
        ]);

        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        if (!session) throw new NotFoundError('Active player session not found');

        const existingResult = resultsDoc.data.find((r) => r.sessionId === session.id);
        if (existingResult) {
          throw new ConflictError(
            'Stop Challenge has already been started for this player session',
            ERROR_CODES.CONFLICT,
          );
        }

        const participant = participantsDoc.data.find((p) => p.id === session.participantId);
        if (!participant) throw new NotFoundError('Active participant not found');

        const now = nowIso();
        const record: StopChallengeResultRecord = {
          id: generateId('stop'),
          sessionId: session.id,
          participantId: participant.id,
          participantName: participant.fullName,
          department: participant.department,
          algorithmVersion: this.engine.algorithmVersion,
          startedAt: now,
          stoppedAt: null,
          serverElapsedMs: null,
          score: null,
          displayValue: null,
          isValid: false,
          finalized: false,
        };

        await this.storage.stopChallengeResultsRepo.update((list) => [...list, record]);
        await this.storage.playerSessionsRepo.update((list) =>
          list.map((s) =>
            s.id === session.id
              ? {
                  ...s,
                  status: 'STOP_CHALLENGE_RUNNING',
                  stopChallengeResultId: record.id,
                  updatedAt: now,
                }
              : s,
          ),
        );

        return {
          nextState: {
            eventStatus: currentState.eventStatus,
            currentScene: currentState.currentScene,
            activeEventCode: currentState.activeEventCode,
            activePlayerSessionId: currentState.activePlayerSessionId,
            activeMiniGameSessionId: currentState.activeMiniGameSessionId,
            emergencyPaused: false,
            emergencyPauseSnapshot: null,
          },
          data: { result: record },
          auditMetadata: { resultId: record.id, sessionId: session.id },
          afterPersist: async (committedState) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        const resultsDoc = await this.storage.stopChallengeResultsRepo.read();
        const existing = resultsDoc.data.find(
          (r) => r.sessionId === currentState.activePlayerSessionId,
        );
        if (!existing) throw new NotFoundError('Unable to replay Stop Challenge start');
        return { result: existing };
      },
    });
  }

  /**
   * Finalizes Stop Challenge via configured StopChallengeEngine.
   * Rejects duplicate Stop commands once finalized; blocked during Emergency Pause.
   */
  async stop(params: { commandId: string; rawClientMetric?: number }) {
    return this.commandBus.execute<{ result: StopChallengeResultRecord }>({
      commandId: params.commandId,
      action: 'STOP_CHALLENGE_STOPPED',
      actor: 'PRESENTATION',
      entityType: 'stop_challenge',
      handler: async (currentState) => {
        if (currentState.eventStatus !== 'RUNNING') {
          throw new ConflictError(
            `Cannot stop Stop Challenge while event status is ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (currentState.currentScene !== 'STOP_CHALLENGE' || !currentState.activePlayerSessionId) {
          throw new ConflictError(
            'Stop Challenge Stop requires STOP_CHALLENGE scene with an active session',
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const resultsDoc = await this.storage.stopChallengeResultsRepo.read();
        const existing = resultsDoc.data.find(
          (r) => r.sessionId === currentState.activePlayerSessionId,
        );
        if (!existing) {
          throw new ConflictError(
            'Stop Challenge has not been started for this session',
            ERROR_CODES.PRECONDITION_NOT_MET,
          );
        }
        if (existing.finalized) {
          throw new ConflictError(
            'Stop Challenge result is already finalized and immutable',
            ERROR_CODES.CONFLICT,
          );
        }

        const stoppedAt = nowIso();
        const serverElapsedMs = Math.max(
          1,
          Date.parse(stoppedAt) - Date.parse(existing.startedAt),
        );

        const evaluation = this.engine.evaluate({
          sessionId: existing.sessionId,
          participantId: existing.participantId,
          startedAt: existing.startedAt,
          stoppedAt,
          rawClientMetric: params.rawClientMetric,
          serverElapsedMs,
        });

        const finalizedRecord: StopChallengeResultRecord = {
          ...existing,
          algorithmVersion: evaluation.algorithmVersion,
          stoppedAt,
          serverElapsedMs,
          score: evaluation.score,
          displayValue: evaluation.displayValue,
          isValid: evaluation.isValid,
          finalized: true,
          metadata: evaluation.metadata,
        };

        await this.storage.stopChallengeResultsRepo.update((list) =>
          list.map((r) => (r.id === finalizedRecord.id ? finalizedRecord : r)),
        );
        await this.storage.playerSessionsRepo.update((list) =>
          list.map((s) =>
            s.id === existing.sessionId
              ? { ...s, status: 'STOP_CHALLENGE_COMPLETED', updatedAt: stoppedAt }
              : s,
          ),
        );

        return {
          nextState: {
            eventStatus: currentState.eventStatus,
            currentScene: currentState.currentScene,
            activeEventCode: currentState.activeEventCode,
            activePlayerSessionId: currentState.activePlayerSessionId,
            activeMiniGameSessionId: currentState.activeMiniGameSessionId,
            emergencyPaused: false,
            emergencyPauseSnapshot: null,
          },
          data: { result: finalizedRecord },
          auditMetadata: {
            resultId: finalizedRecord.id,
            score: finalizedRecord.score,
            displayValue: finalizedRecord.displayValue,
            isValid: finalizedRecord.isValid,
          },
          afterPersist: async (committedState) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        const resultsDoc = await this.storage.stopChallengeResultsRepo.read();
        const existing = resultsDoc.data.find(
          (r) => r.sessionId === currentState.activePlayerSessionId,
        );
        if (!existing) throw new NotFoundError('Unable to replay Stop Challenge stop');
        return { result: existing };
      },
    });
  }
}
