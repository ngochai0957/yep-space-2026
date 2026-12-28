import crypto from 'node:crypto';
import { ERROR_CODES, SOCKET_EVENTS } from '@vacif/contracts';
import { generateId, nowIso } from '@vacif/shared-utils';
import type { ParticipantRecord, PlayerSessionRecord } from '@vacif/types';
import type { CommandBus } from '../../core/command-bus/command-bus.js';
import { pickDefaultAvatarAssetId } from '../../infrastructure/json-storage/default-hero-avatars.js';
import type { StorageManager } from '../../infrastructure/json-storage/storage-manager.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js';

export interface RealtimeBroadcaster {
  emitEvent(eventName: string, payload: unknown): void;
}

export class ParticipantService {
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

  async list(): Promise<ParticipantRecord[]> {
    const doc = await this.storage.participantsRepo.read();
    return doc.data;
  }

  async listSessions(): Promise<PlayerSessionRecord[]> {
    const doc = await this.storage.playerSessionsRepo.read();
    return doc.data;
  }

  async create(input: {
    employeeCode: string;
    fullName: string;
    department: string;
    avatarUrl?: string | null;
    avatarAssetId?: string | null;
    active?: boolean;
  }): Promise<ParticipantRecord> {
    const avatarsDoc = await this.storage.heroAvatarsRepo.read();
    const resolvedAvatarAssetId =
      input.avatarAssetId ?? pickDefaultAvatarAssetId(input.employeeCode, avatarsDoc.data);
    if (
      input.avatarAssetId &&
      !avatarsDoc.data.some((a) => a.id === input.avatarAssetId && a.active)
    ) {
      throw new ValidationError(`Unknown hero avatarAssetId: ${input.avatarAssetId}`);
    }

    let created!: ParticipantRecord;
    await this.storage.participantsRepo.update((list) => {
      const duplicate = list.find(
        (p) => p.employeeCode.toLowerCase() === input.employeeCode.toLowerCase(),
      );
      if (duplicate) {
        throw new ConflictError(
          `Participant with employeeCode ${input.employeeCode} already exists`,
          ERROR_CODES.CONFLICT,
        );
      }
      const now = nowIso();
      created = {
        id: generateId('hero'),
        employeeCode: input.employeeCode,
        fullName: input.fullName,
        department: input.department,
        avatarUrl: input.avatarUrl ?? null,
        avatarAssetId: resolvedAvatarAssetId,
        active: input.active ?? true,
        participationStatus: 'ELIGIBLE',
        completedSessionId: null,
        createdAt: now,
        updatedAt: now,
      };
      return [...list, created];
    });

    await this.storage.appendAuditLog({
      actor: 'ADMIN',
      action: 'PARTICIPANT_CREATED',
      entityType: 'participant',
      entityId: created.id,
      metadata: { employeeCode: created.employeeCode, avatarAssetId: created.avatarAssetId },
    });

    return created;
  }

  async update(
    id: string,
    patch: {
      fullName?: string;
      department?: string;
      avatarUrl?: string | null;
      avatarAssetId?: string | null;
      active?: boolean;
    },
  ): Promise<ParticipantRecord> {
    if (patch.avatarAssetId) {
      const avatarsDoc = await this.storage.heroAvatarsRepo.read();
      if (!avatarsDoc.data.some((a) => a.id === patch.avatarAssetId && a.active)) {
        throw new ValidationError(`Unknown hero avatarAssetId: ${patch.avatarAssetId}`);
      }
    }

    let updated!: ParticipantRecord;
    await this.storage.participantsRepo.update((list) => {
      const idx = list.findIndex((p) => p.id === id);
      if (idx === -1) {
        throw new NotFoundError(`Participant ${id} not found`);
      }
      const existing = list[idx]!;
      updated = {
        ...existing,
        ...patch,
        updatedAt: nowIso(),
      };
      const next = [...list];
      next[idx] = updated;
      return next;
    });

    if (patch.avatarAssetId !== undefined) {
      await this.storage.appendAuditLog({
        actor: 'ADMIN',
        action: 'PARTICIPANT_AVATAR_ASSIGNED',
        entityType: 'participant',
        entityId: updated.id,
        metadata: { avatarAssetId: updated.avatarAssetId ?? null },
      });
      const stateDoc = await this.storage.systemStateRepo.read();
      const snapshot = await this.storage.getPresentationSnapshot(
        stateDoc.data.activeEventCode ?? 'VACIF2026',
      );
      this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
    }

    return updated;
  }

  async importCsv(csvText: string): Promise<{
    importedCount: number;
    skippedDuplicates: string[];
    errors: string[];
  }> {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      return { importedCount: 0, skippedDuplicates: [], errors: ['CSV is empty'] };
    }

    const firstRowLower = lines[0]!.toLowerCase();
    const startIdx = firstRowLower.includes('employeecode') || firstRowLower.includes('fullname') ? 1 : 0;

    let importedCount = 0;
    const skippedDuplicates: string[] = [];
    const errors: string[] = [];

    const avatarsDoc = await this.storage.heroAvatarsRepo.read();

    await this.storage.participantsRepo.update((existingList) => {
      const existingCodes = new Set(existingList.map((p) => p.employeeCode.toLowerCase()));
      const additions: ParticipantRecord[] = [];
      const now = nowIso();

      for (let i = startIdx; i < lines.length; i += 1) {
        const cols = lines[i]!.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const [employeeCode, fullName, department, avatarRaw, activeRaw] = cols;
        if (!employeeCode || !fullName || !department) {
          errors.push(`Row ${i + 1}: requires employeeCode,fullName,department`);
          continue;
        }
        const key = employeeCode.toLowerCase();
        if (existingCodes.has(key)) {
          skippedDuplicates.push(employeeCode);
          continue;
        }
        existingCodes.add(key);
        const active = activeRaw ? activeRaw.toLowerCase() !== 'false' : true;
        const avatarUrl =
          avatarRaw && /^https?:\/\//i.test(avatarRaw) ? avatarRaw : null;

        additions.push({
          id: generateId('hero'),
          employeeCode,
          fullName,
          department,
          avatarUrl,
          avatarAssetId: pickDefaultAvatarAssetId(employeeCode, avatarsDoc.data),
          active,
          participationStatus: 'ELIGIBLE',
          completedSessionId: null,
          createdAt: now,
          updatedAt: now,
        });
        importedCount += 1;
      }

      return [...existingList, ...additions];
    });

    if (importedCount > 0) {
      await this.storage.appendAuditLog({
        actor: 'ADMIN',
        action: 'PARTICIPANTS_CSV_IMPORTED',
        entityType: 'participant',
        metadata: { importedCount, skippedDuplicatesCount: skippedDuplicates.length },
      });
    }

    return { importedCount, skippedDuplicates, errors };
  }

  async exportCsv(): Promise<string> {
    const list = await this.list();
    const header = 'employeeCode,fullName,department,avatarUrl,active,participationStatus';
    const escapeCell = (val: string) =>
      val.includes(',') || val.includes('"') ? `"${val.replace(/"/g, '""')}"` : val;

    const rows = list.map((p) =>
      [
        escapeCell(p.employeeCode),
        escapeCell(p.fullName),
        escapeCell(p.department),
        escapeCell(p.avatarUrl ?? ''),
        String(p.active),
        p.participationStatus,
      ].join(','),
    );
    return [header, ...rows].join('\n');
  }

  async remove(id: string): Promise<void> {
    await this.storage.participantsRepo.update((list) => {
      const target = list.find((p) => p.id === id);
      if (!target) {
        throw new NotFoundError(`Participant ${id} not found`);
      }
      if (target.participationStatus !== 'ELIGIBLE' || target.completedSessionId !== null) {
        throw new ConflictError(
          'Cannot delete a participant who has already participated in an official turn',
          ERROR_CODES.PARTICIPANT_ALREADY_PLAYED,
        );
      }
      return list.filter((p) => p.id !== id);
    });
  }

  /**
   * Backend-only uniform random hero summoning with strict single-turn enforcement.
   * Result is persisted to participants.json, player-sessions.json, and system-state.json
   * BEFORE broadcasting event:hero_summoned.
   */
  async summonNextHero(params: { commandId: string; expectedStateVersion?: number }) {
    return this.commandBus.execute<{
      participant: ParticipantRecord;
      session: PlayerSessionRecord;
    }>({
      commandId: params.commandId,
      action: 'HERO_SUMMONED',
      actor: 'ADMIN',
      expectedStateVersion: params.expectedStateVersion,
      entityType: 'player_session',
      handler: async (currentState) => {
        if (currentState.eventStatus !== 'RUNNING') {
          throw new ConflictError(
            `Cannot summon hero while event status is ${currentState.eventStatus}`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }
        if (currentState.currentScene !== 'HERO_SUMMONING') {
          throw new ConflictError(
            `Hero summoning requires HERO_SUMMONING scene (current: ${currentState.currentScene})`,
            ERROR_CODES.INVALID_STATE_TRANSITION,
          );
        }

        const participantsDoc = await this.storage.participantsRepo.read();
        const eligible = participantsDoc.data.filter(
          (p) => p.active && p.participationStatus === 'ELIGIBLE' && p.completedSessionId === null,
        );

        if (eligible.length === 0) {
          throw new ConflictError(
            'No eligible participants remaining for summoning',
            ERROR_CODES.NO_ELIGIBLE_PARTICIPANTS,
          );
        }

        // Uniform cryptographic random selection
        const selectedIndex = crypto.randomInt(eligible.length);
        const selected = eligible[selectedIndex]!;
        const now = nowIso();

        const session: PlayerSessionRecord = {
          id: generateId('sess'),
          participantId: selected.id,
          status: 'SUMMONED',
          challengeId: null,
          challengeSelectedAt: null,
          challengeCompletedAt: null,
          rewardReservationId: null,
          rewardId: null,
          stopChallengeResultId: null,
          summonedAt: now,
          completedAt: null,
          updatedAt: now,
        };

        let updatedParticipant!: ParticipantRecord;
        await this.storage.participantsRepo.update((list) =>
          list.map((p) => {
            if (p.id !== selected.id) return p;
            updatedParticipant = {
              ...p,
              participationStatus: 'IN_PROGRESS',
              completedSessionId: session.id,
              updatedAt: now,
            };
            return updatedParticipant;
          }),
        );

        await this.storage.playerSessionsRepo.update((list) => [...list, session]);

        return {
          nextState: {
            eventStatus: currentState.eventStatus,
            currentScene: 'HERO_ARRIVAL',
            activeEventCode: currentState.activeEventCode,
            activePlayerSessionId: session.id,
            activeMiniGameSessionId: currentState.activeMiniGameSessionId,
            emergencyPaused: false,
            emergencyPauseSnapshot: null,
          },
          data: { participant: updatedParticipant, session },
          auditMetadata: {
            participantId: updatedParticipant.id,
            employeeCode: updatedParticipant.employeeCode,
            sessionId: session.id,
            eligiblePoolSize: eligible.length,
          },
          afterPersist: async (committedState, data) => {
            const snapshot = await this.storage.getPresentationSnapshot(
              committedState.activeEventCode ?? 'VACIF2026',
            );
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_HERO_SUMMONED, {
              participant: data.participant,
              session: data.session,
              stateVersion: committedState.stateVersion,
            });
            this.broadcaster?.emitEvent(SOCKET_EVENTS.SERVER_STATE_UPDATED, snapshot);
          },
        };
      },
      onReplay: async (currentState) => {
        const [sessionsDoc, participantsDoc] = await Promise.all([
          this.storage.playerSessionsRepo.read(),
          this.storage.participantsRepo.read(),
        ]);
        const session = sessionsDoc.data.find((s) => s.id === currentState.activePlayerSessionId);
        const participant = session
          ? participantsDoc.data.find((p) => p.id === session.participantId)
          : undefined;
        if (!session || !participant) {
          throw new NotFoundError('Unable to replay summoned session');
        }
        return { participant, session };
      },
    });
  }
}
