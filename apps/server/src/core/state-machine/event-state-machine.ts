import { ERROR_CODES } from '@vacif/contracts';
import type { EventStatus, PlayerSessionRecord, SceneCode, SystemStateRecord } from '@vacif/types';
import { ConflictError } from '../../shared/errors.js';

const ALLOWED_EVENT_TRANSITIONS: Record<EventStatus, readonly EventStatus[]> = {
  DRAFT: ['READY', 'RUNNING', 'CANCELLED'],
  READY: ['RUNNING', 'CANCELLED'],
  RUNNING: ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED: ['RUNNING', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function assertEventTransition(from: EventStatus, to: EventStatus): void {
  if (!ALLOWED_EVENT_TRANSITIONS[from].includes(to)) {
    throw new ConflictError(
      `Invalid event transition from ${from} to ${to}`,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      { from, to },
    );
  }
}

export function assertNotEmergencyPaused(state: SystemStateRecord): void {
  if (state.emergencyPaused) {
    throw new ConflictError(
      'Business commands are blocked while Emergency Pause is active',
      ERROR_CODES.EMERGENCY_PAUSED,
      { pausedAt: state.emergencyPauseSnapshot?.pausedAt ?? null },
    );
  }
}

export function resolveContinueScene(
  state: SystemStateRecord,
  activeSession: PlayerSessionRecord | null,
): SceneCode {
  switch (state.currentScene) {
    case 'MISSION_INITIALIZATION':
      return 'HERO_SUMMONING';
    case 'HERO_SUMMONING':
      if (!activeSession) {
        throw new ConflictError(
          'Cannot advance from HERO_SUMMONING without a summoned player session',
          ERROR_CODES.PRECONDITION_NOT_MET,
        );
      }
      return 'HERO_ARRIVAL';
    case 'HERO_ARRIVAL':
      if (!activeSession) {
        throw new ConflictError(
          'Cannot advance from HERO_ARRIVAL without an active player session',
          ERROR_CODES.PRECONDITION_NOT_MET,
        );
      }
      return 'MISSION_SELECTION';
    case 'MISSION_SELECTION':
      if (!activeSession?.challengeId) {
        throw new ConflictError(
          'Player must select a mission before advancing to MISSION_EXECUTION',
          ERROR_CODES.PRECONDITION_NOT_MET,
        );
      }
      return 'MISSION_EXECUTION';
    case 'MISSION_EXECUTION':
      if (!activeSession?.challengeCompletedAt) {
        throw new ConflictError(
          'Admin must confirm mission completion before advancing to GALACTIC_LOOT_SELECTION',
          ERROR_CODES.PRECONDITION_NOT_MET,
        );
      }
      return 'GALACTIC_LOOT_SELECTION';
    case 'GALACTIC_LOOT_SELECTION':
      if (!activeSession?.rewardReservationId) {
        throw new ConflictError(
          'Player must reserve a reward before advancing to REWARD_REVEAL',
          ERROR_CODES.PRECONDITION_NOT_MET,
        );
      }
      return 'REWARD_REVEAL';
    case 'REWARD_REVEAL':
      if (activeSession?.status !== 'REWARD_AWARDED') {
        throw new ConflictError(
          'Admin must confirm reward AWARDED before advancing to STOP_CHALLENGE',
          ERROR_CODES.PRECONDITION_NOT_MET,
        );
      }
      return 'STOP_CHALLENGE';
    case 'STOP_CHALLENGE':
      return 'HERO_RESULT';
    case 'HERO_RESULT':
      return 'NEXT_HERO';
    case 'NEXT_HERO':
      return 'HERO_SUMMONING';
    case 'GALACTIC_RANKING':
      return 'MINI_GAME_ARENA';
    case 'MINI_GAME_ARENA':
      return 'EVENT_FINALE';
    case 'EVENT_FINALE':
      throw new ConflictError(
        'EVENT_FINALE is the terminal scene; use End Event to complete',
        ERROR_CODES.INVALID_STATE_TRANSITION,
      );
  }
}
