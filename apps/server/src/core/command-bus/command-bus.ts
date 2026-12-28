import { ERROR_CODES } from '@vacif/contracts';
import type { AuditLogEntry, SystemStateRecord } from '@vacif/types';
import type { StorageManager } from '../../infrastructure/json-storage/storage-manager.js';
import { ConflictError } from '../../shared/errors.js';

export interface CommandExecutionResult<TData> {
  data: TData;
  state: SystemStateRecord;
  idempotentReplay: boolean;
}

export interface ExecuteCommandOptions<TData> {
  commandId: string;
  action: string;
  actor: AuditLogEntry['actor'];
  expectedStateVersion?: number;
  allowDuringEmergencyPause?: boolean;
  entityType?: string | null;
  entityId?: string | null;
  handler: (currentState: SystemStateRecord) => Promise<{
    nextState: Omit<SystemStateRecord, 'stateVersion' | 'lastCommandId' | 'processedCommandIds'>;
    data: TData;
    auditMetadata?: Record<string, unknown>;
    afterPersist?: (committedState: SystemStateRecord, data: TData) => Promise<void> | void;
  }>;
  onReplay: (currentState: SystemStateRecord) => Promise<TData>;
}

const MAX_COMMAND_HISTORY = 500;

/**
 * Serializes all state-mutating commands through a single lock, enforces idempotency
 * via persisted processedCommandIds, guards Emergency Pause & expectedStateVersion,
 * and ensures persist-before-broadcast.
 */
export class CommandBus {
  private readonly storage: StorageManager;

  constructor(storage: StorageManager) {
    this.storage = storage;
  }

  async execute<TData>(
    options: ExecuteCommandOptions<TData>,
  ): Promise<CommandExecutionResult<TData>> {
    let postPersistCallback:
      | ((committedState: SystemStateRecord, data: TData) => Promise<void> | void)
      | undefined;
    let committedResult: CommandExecutionResult<TData> | undefined;

    await this.storage.lockManager.withLock('global-command-bus', async () => {
      const currentEnvelope = await this.storage.systemStateRepo.read();
      const currentState = currentEnvelope.data;

      // 1. Idempotency check (persisted across backend restarts)
      if (currentState.processedCommandIds.includes(options.commandId)) {
        const replayData = await options.onReplay(currentState);
        committedResult = {
          data: replayData,
          state: currentState,
          idempotentReplay: true,
        };
        return;
      }

      // 2. Optional optimistic concurrency check
      if (
        options.expectedStateVersion !== undefined &&
        options.expectedStateVersion !== currentState.stateVersion
      ) {
        throw new ConflictError(
          `Stale state version: expected ${options.expectedStateVersion}, current is ${currentState.stateVersion}`,
          ERROR_CODES.STALE_STATE_VERSION,
          {
            expectedStateVersion: options.expectedStateVersion,
            currentStateVersion: currentState.stateVersion,
          },
        );
      }

      // 3. Emergency Pause guard (blocks all non-exempt business commands)
      if (currentState.emergencyPaused && !options.allowDuringEmergencyPause) {
        throw new ConflictError(
          'Business commands are blocked while Emergency Pause is active',
          ERROR_CODES.EMERGENCY_PAUSED,
          { pausedAt: currentState.emergencyPauseSnapshot?.pausedAt ?? null },
        );
      }

      // 4. Execute domain mutation
      const outcome = await options.handler(currentState);

      // 5. Persist updated SystemStateRecord atomically with incremented stateVersion
      const nextProcessed = [options.commandId, ...currentState.processedCommandIds].slice(
        0,
        MAX_COMMAND_HISTORY,
      );

      const nextState: SystemStateRecord = {
        ...outcome.nextState,
        stateVersion: currentState.stateVersion + 1,
        lastCommandId: options.commandId,
        processedCommandIds: nextProcessed,
      };

      const savedEnvelope = await this.storage.systemStateRepo.write(nextState);

      // 6. Append Audit Log before broadcasting
      await this.storage.appendAuditLog({
        actor: options.actor,
        action: options.action,
        commandId: options.commandId,
        entityType: options.entityType ?? null,
        entityId: options.entityId ?? null,
        stateVersion: savedEnvelope.data.stateVersion,
        metadata: outcome.auditMetadata,
      });

      postPersistCallback = outcome.afterPersist;
      committedResult = {
        data: outcome.data,
        state: savedEnvelope.data,
        idempotentReplay: false,
      };
    });

    if (!committedResult) {
      throw new Error('CommandBus failed to produce a result');
    }

    // 7. Emit realtime events strictly AFTER persistence succeeded
    if (!committedResult.idempotentReplay && postPersistCallback) {
      await postPersistCallback(committedResult.state, committedResult.data);
    }

    return committedResult;
  }
}
