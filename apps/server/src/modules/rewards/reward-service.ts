import { ERROR_CODES, SOCKET_EVENTS } from '@vacif/contracts';
import { generateId, nowIso } from '@vacif/shared-utils';
import type {
  PlayerSessionRecord,
  RewardRecord,
  RewardReservationRecord,
} from '@vacif/types';
import type { CommandBus } from '../../core/command-bus/command-bus.js';
import type { StorageManager } from '../../infrastructure/json-storage/storage-manager.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import type { RealtimeBroadcaster } from '../participants/participant-service.js';

export class RewardService {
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

  async list(): Promise<RewardRecord[]> {
    const doc = await this.storage.rewardsRepo.read();
    return doc.data;
  }

  async listReservations(): Promise<RewardReservationRecord[]> {
    const doc = await this.storage.rewardReservationsRepo.read();
    return doc.data;
  }

  async create(input: {
    name: string;
    description?: string;
    imageUrl?: string | null;
    rarity?: RewardRecord['rarity'];
    rewardCode?: string | null;
    deliveryInstructions?: string | null;
    revealSound?: string | null;
    revealDurationMs?: number | null;
    totalQuantity: number;
    active?: boolean;
  }): Promise<RewardRecord> {
    const now = nowIso();
    const created: RewardRecord = {
      id: generateId('rwd'),
      name: input.name,
      description: input.description ?? '',
      imageUrl: input.imageUrl ?? null,
      rarity: input.rarity ?? null,
      rewardCode: input.rewardCode ?? null,
      deliveryInstructions: input.deliveryInstructions ?? null,
      revealSound: input.revealSound ?? null,
      revealDurationMs: input.revealDurationMs ?? null,
      totalQuantity: input.totalQuantity,
      availableQuantity: input.totalQuantity,
      reservedQuantity: 0,
      revealedQuantity: 0,
      awardedQuantity: 0,
      active: input.active ?? true,
      createdAt: now,
      updatedAt: now,
    };

    await this.storage.rewardsRepo.update((list) => [...list, created]);
    await this.storage.appendAuditLog({
      actor: 'ADMIN',
      action: 'REWARD_CREATED',
      entityType: 'reward',
      entityId: created.id,
      metadata: { totalQuantity: created.totalQuantity },
    });
    return created;
  }

  async update(
    id: string,
    patch: Partial<{
      name: string;
      description: string;
      imageUrl: string | null;
      rarity: RewardRecord['rarity'];
      rewardCode: string | null;
      deliveryInstructions: string | null;
      revealSound: string | null;
      revealDurationMs: number | null;
      totalQuantity: number;
      active: boolean;
    }>,
  ): Promise<RewardRecord> {
    let updated!: RewardRecord;
    await this.storage.rewardsRepo.update((list) => {
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) {
        throw new NotFoundError(`Reward ${id} not found`);
      }
      const existing = list[idx]!;
      const committedCount =
        existing.reservedQuantity + existing.revealedQuantity + existing.awardedQuantity;
      const nextTotal = patch.totalQuantity ?? existing.totalQuantity;

      if (nextTotal < committedCount) {
        throw new ConflictError(
          `Total quantity (${nextTotal}) cannot be less than already reserved/revealed/awarded (${committedCount})`,
          ERROR_CODES.CONFLICT,
        );
      }

      updated = {
        ...existing,
        name: patch.name ?? existing.name,
        description: patch.description ?? existing.description,
        imageUrl: patch.imageUrl !== undefined ? patch.imageUrl : existing.imageUrl,
        rarity: patch.rarity !== undefined ? patch.rarity : existing.rarity,
        rewardCode: patch.rewardCode !== undefined ? patch.rewardCode : existing.rewardCode,
        deliveryInstructions:
          patch.deliveryInstructions !== undefined
            ? patch.deliveryInstructions
            : existing.deliveryInstructions,
        revealSound: patch.revealSound !== undefined ? patch.revealSound : existing.revealSound,
        revealDurationMs:
          patch.revealDurationMs !== undefined ? patch.revealDurationMs : existing.revealDurationMs,
        active: patch.active ?? existing.active,
        totalQuantity: nextTotal,
        availableQuantity: nextTotal - committedCount,
        updatedAt: nowIso(),
      };
      const next = [...list];
      next[idx] = updated;
      return next;
    });
    return updated;
  }

  /**
   * AVAILABLE -> RESERVED (atomic under CommandBus global lock; prevents last-unit double reservation).
   */
  async reserveReward(params: { commandId: string; rewardId: string }) {
    return this.commandBus.execute<{
      reward: RewardRecord;
      reservation: RewardReservationRecord;
      session: PlayerSessionRecord;
    }>({
      commandId: params.commandId,
      action: 'REWARD_RESERVED',
      actor: 'PRESENTATION',
      entityType: 'reward',
      entityId: params.rewardId,
      handler: async (currentState) => {
        if (currentState.eventStatus !== 'RUNNING') {
          throw new ConflictError(
            `Cannot reserve reward while event status is ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (currentState.currentScene !== 'GALACTIC_LOOT_SELECTION') {
          throw new ConflictError(
            `Reward selection requires GALACTIC_LOOT_SELECTION scene (current: ${currentState.currentScene})`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (!currentState.activePlayerSessionId) {
          throw new ConflictError('No active player session', ERROR_CODES.PRECONDITION_NOT_MET);
        }

        const [rewardsDoc, sessionsDoc] = await Promise.all([
          this.storage.rewardsRepo.read(),
          this.storage.playerSessionsRepo.read(),
        ]);

        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        if (!session) {
          throw new NotFoundError('Active player session not found');
        }
        if (session.rewardReservationId !== null) {
          throw new ConflictError(
            'Player session already holds a reserved reward',
            ERROR_CODES.REWARD_ALREADY_RESERVED,
          );
        }

        const reward = rewardsDoc.data.find((r) => r.id === params.rewardId && r.active);
        if (!reward) {
          throw new NotFoundError(`Active reward ${params.rewardId} not found`);
        }
        if (reward.availableQuantity <= 0) {
          throw new ConflictError(
            `Reward "${reward.name}" is out of stock`,
            ERROR_CODES.OUT_OF_STOCK,
          );
        }

        const now = nowIso();
        const updatedReward: RewardRecord = {
          ...reward,
          availableQuantity: reward.availableQuantity - 1,
          reservedQuantity: reward.reservedQuantity + 1,
          updatedAt: now,
        };

        const reservation: RewardReservationRecord = {
          id: generateId('resv'),
          rewardId: reward.id,
          participantId: session.participantId,
          playerSessionId: session.id,
          status: 'RESERVED',
          reservedAt: now,
          revealedAt: null,
          awardedAt: null,
        };

        const updatedSession: PlayerSessionRecord = {
          ...session,
          rewardReservationId: reservation.id,
          rewardId: reward.id,
          status: 'REWARD_RESERVED',
          updatedAt: now,
        };

        await this.storage.rewardsRepo.update((list) =>
          list.map((r) => (r.id === updatedReward.id ? updatedReward : r)),
        );
        await this.storage.rewardReservationsRepo.update((list) => [...list, reservation]);
        await this.storage.playerSessionsRepo.update((list) =>
          list.map((s) => (s.id === updatedSession.id ? updatedSession : s)),
        );

        return {
          nextState: {
            eventStatus: currentState.eventStatus,
            currentScene: 'REWARD_REVEAL',
            activeEventCode: currentState.activeEventCode,
            activePlayerSessionId: updatedSession.id,
            activeMiniGameSessionId: currentState.activeMiniGameSessionId,
            emergencyPaused: false,
            emergencyPauseSnapshot: null,
          },
          data: { reward: updatedReward, reservation, session: updatedSession },
          auditMetadata: {
            rewardId: updatedReward.id,
            reservationId: reservation.id,
            availableAfter: updatedReward.availableQuantity,
          },
          afterPersist: async (committedState, data) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_REWARD_RESERVED, {
              reservation: data.reservation,
              reward: data.reward,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        const [sessionsDoc, reservationsDoc, rewardsDoc] = await Promise.all([
          this.storage.playerSessionsRepo.read(),
          this.storage.rewardReservationsRepo.read(),
          this.storage.rewardsRepo.read(),
        ]);
        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        const reservation = session?.rewardReservationId
          ? reservationsDoc.data.find((r) => r.id === session.rewardReservationId)
          : undefined;
        const reward = reservation
          ? rewardsDoc.data.find((r) => r.id === reservation.rewardId)
          : undefined;
        if (!session || !reservation || !reward) {
          throw new NotFoundError('Unable to replay reward reservation');
        }
        return { reward, reservation, session };
      },
    });
  }

  /**
   * RESERVED -> REVEALED (marks on-stage reveal animation completed; NOT yet physically awarded).
   */
  async revealReward(params: { commandId: string; expectedStateVersion?: number }) {
    return this.commandBus.execute<{ reservation: RewardReservationRecord }>({
      commandId: params.commandId,
      action: 'REWARD_REVEALED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      entityType: 'reward_reservation',
      handler: async (currentState) => {
        if (currentState.currentScene !== 'REWARD_REVEAL' || !currentState.activePlayerSessionId) {
          throw new ConflictError(
            'Reward reveal requires REWARD_REVEAL scene with an active player session',
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const [sessionsDoc, reservationsDoc, rewardsDoc] = await Promise.all([
          this.storage.playerSessionsRepo.read(),
          this.storage.rewardReservationsRepo.read(),
          this.storage.rewardsRepo.read(),
        ]);

        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        const reservation = session?.rewardReservationId
          ? reservationsDoc.data.find((r) => r.id === session.rewardReservationId)
          : undefined;

        if (!session || !reservation) {
          throw new NotFoundError('Active reward reservation not found');
        }
        if (reservation.status !== 'RESERVED') {
          throw new ConflictError(
            `Reservation must be RESERVED to reveal (current: ${reservation.status})`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const reward = rewardsDoc.data.find((r) => r.id === reservation.rewardId);
        if (!reward) {
          throw new NotFoundError('Reward record not found');
        }

        const now = nowIso();
        const updatedReservation: RewardReservationRecord = {
          ...reservation,
          status: 'REVEALED',
          revealedAt: now,
        };

        await this.storage.rewardsRepo.update((list) =>
          list.map((r) =>
            r.id === reward.id
              ? {
                  ...r,
                  reservedQuantity: Math.max(0, r.reservedQuantity - 1),
                  revealedQuantity: r.revealedQuantity + 1,
                  updatedAt: now,
                }
              : r,
          ),
        );
        await this.storage.rewardReservationsRepo.update((list) =>
          list.map((r) => (r.id === updatedReservation.id ? updatedReservation : r)),
        );
        await this.storage.playerSessionsRepo.update((list) =>
          list.map((s) =>
            s.id === session.id ? { ...s, status: 'REWARD_REVEALED', updatedAt: now } : s,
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
          data: { reservation: updatedReservation },
          auditMetadata: { reservationId: updatedReservation.id },
          afterPersist: async (committedState, data) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_REWARD_REVEALED, {
              reservation: data.reservation,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        const [sessionsDoc, reservationsDoc] = await Promise.all([
          this.storage.playerSessionsRepo.read(),
          this.storage.rewardReservationsRepo.read(),
        ]);
        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        const reservation = session?.rewardReservationId
          ? reservationsDoc.data.find((r) => r.id === session.rewardReservationId)
          : undefined;
        if (!reservation) throw new NotFoundError('Unable to replay reward reveal');
        return { reservation };
      },
    });
  }

  /**
   * REVEALED -> AWARDED (explicit Admin confirmation of physical handover; distinct from reveal).
   */
  async awardReward(params: { commandId: string; expectedStateVersion?: number }) {
    return this.commandBus.execute<{ reservation: RewardReservationRecord }>({
      commandId: params.commandId,
      action: 'REWARD_AWARDED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      entityType: 'reward_reservation',
      handler: async (currentState) => {
        if (currentState.currentScene !== 'REWARD_REVEAL' || !currentState.activePlayerSessionId) {
          throw new ConflictError(
            'Reward award confirmation requires REWARD_REVEAL scene with an active player session',
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const [sessionsDoc, reservationsDoc, rewardsDoc] = await Promise.all([
          this.storage.playerSessionsRepo.read(),
          this.storage.rewardReservationsRepo.read(),
          this.storage.rewardsRepo.read(),
        ]);

        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        const reservation = session?.rewardReservationId
          ? reservationsDoc.data.find((r) => r.id === session.rewardReservationId)
          : undefined;

        if (!session || !reservation) {
          throw new NotFoundError('Active reward reservation not found');
        }
        if (reservation.status !== 'REVEALED') {
          throw new ConflictError(
            `Reservation must be REVEALED before Admin can confirm AWARDED (current: ${reservation.status})`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const reward = rewardsDoc.data.find((r) => r.id === reservation.rewardId);
        if (!reward) {
          throw new NotFoundError('Reward record not found');
        }

        const now = nowIso();
        const updatedReservation: RewardReservationRecord = {
          ...reservation,
          status: 'AWARDED',
          awardedAt: now,
        };

        await this.storage.rewardsRepo.update((list) =>
          list.map((r) =>
            r.id === reward.id
              ? {
                  ...r,
                  revealedQuantity: Math.max(0, r.revealedQuantity - 1),
                  awardedQuantity: r.awardedQuantity + 1,
                  updatedAt: now,
                }
              : r,
          ),
        );
        await this.storage.rewardReservationsRepo.update((list) =>
          list.map((r) => (r.id === updatedReservation.id ? updatedReservation : r)),
        );
        await this.storage.playerSessionsRepo.update((list) =>
          list.map((s) =>
            s.id === session.id ? { ...s, status: 'REWARD_AWARDED', updatedAt: now } : s,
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
          data: { reservation: updatedReservation },
          auditMetadata: { reservationId: updatedReservation.id },
          afterPersist: async (committedState, data) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_REWARD_AWARDED, {
              reservation: data.reservation,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        const [sessionsDoc, reservationsDoc] = await Promise.all([
          this.storage.playerSessionsRepo.read(),
          this.storage.rewardReservationsRepo.read(),
        ]);
        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        const reservation = session?.rewardReservationId
          ? reservationsDoc.data.find((r) => r.id === session.rewardReservationId)
          : undefined;
        if (!reservation) throw new NotFoundError('Unable to replay reward award');
        return { reservation };
      },
    });
  }
}
