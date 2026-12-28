import { ERROR_CODES } from '@vacif/contracts';
import type {
  PlayerSessionRecord,
  SceneCode,
  SkipPreconditionCode,
  SkipSceneRule,
  SystemStateRecord,
} from '@vacif/types';
import { ConflictError } from '../../shared/errors.js';

/**
 * RULE 2 — SKIP SCENE ALLOWLIST
 * Strictly enforced at Backend. Hiding UI buttons is never treated as security.
 */
export const SKIP_SCENE_ALLOWLIST: readonly SkipSceneRule[] = [
  {
    sceneId: 'MISSION_INITIALIZATION',
    skipAllowed: true,
    mandatoryBusinessScene: false,
    skipReason: 'Allow Admin to bypass intro sequence directly to Hero Summoning once event is running',
    requiredPreconditions: ['EVENT_RUNNING', 'NO_ACTIVE_PLAYER_SESSION'],
    nextSceneId: 'HERO_SUMMONING',
  },
  {
    sceneId: 'HERO_SUMMONING',
    skipAllowed: false,
    mandatoryBusinessScene: true,
    skipReason: 'Mandatory business scene: random hero summoning must be executed and persisted',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'HERO_ARRIVAL',
    skipAllowed: true,
    mandatoryBusinessScene: false,
    skipReason: 'Allow Admin to skip walk-on arrival pause when summoned hero is already on stage',
    requiredPreconditions: ['EVENT_RUNNING', 'ACTIVE_PLAYER_SUMMONED'],
    nextSceneId: 'MISSION_SELECTION',
  },
  {
    sceneId: 'MISSION_SELECTION',
    skipAllowed: false,
    mandatoryBusinessScene: true,
    skipReason: 'Mandatory business scene: player must select a mission',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'MISSION_EXECUTION',
    skipAllowed: false,
    mandatoryBusinessScene: true,
    skipReason: 'Mandatory business scene: mission execution requires Admin completion confirmation',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'GALACTIC_LOOT_SELECTION',
    skipAllowed: false,
    mandatoryBusinessScene: true,
    skipReason: 'Mandatory business scene: player must reserve an available reward',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'REWARD_REVEAL',
    skipAllowed: false,
    mandatoryBusinessScene: true,
    skipReason: 'Mandatory business scene: reward reveal & Admin award confirmation required',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'STOP_CHALLENGE',
    skipAllowed: false,
    mandatoryBusinessScene: true,
    skipReason: 'Mandatory business scene: Stop Challenge result feeds global Top 3 ranking',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'HERO_RESULT',
    skipAllowed: false,
    mandatoryBusinessScene: true,
    skipReason: 'Mandatory business scene: hero turn summary must be presented',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'NEXT_HERO',
    skipAllowed: false,
    mandatoryBusinessScene: false,
    skipReason: 'Non-allowlisted transition scene: use Admin Continue or Summon command instead',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'GALACTIC_RANKING',
    skipAllowed: false,
    mandatoryBusinessScene: true,
    skipReason: 'Mandatory business scene: Galactic Champions Top 3 reveal',
    requiredPreconditions: [],
    nextSceneId: null,
  },
  {
    sceneId: 'MINI_GAME_ARENA',
    skipAllowed: true,
    mandatoryBusinessScene: false,
    skipReason: 'Allow Admin to skip optional mini-game arena directly to Event Finale',
    requiredPreconditions: ['EVENT_RUNNING'],
    nextSceneId: 'EVENT_FINALE',
  },
  {
    sceneId: 'EVENT_FINALE',
    skipAllowed: false,
    mandatoryBusinessScene: false,
    skipReason: 'Terminal scene cannot be skipped',
    requiredPreconditions: [],
    nextSceneId: null,
  },
] as const;

const RULE_BY_SCENE = new Map<SceneCode, SkipSceneRule>(
  SKIP_SCENE_ALLOWLIST.map((rule) => [rule.sceneId, rule]),
);

export function getSkipSceneRule(sceneId: SceneCode): SkipSceneRule | undefined {
  return RULE_BY_SCENE.get(sceneId);
}

export function evaluateSkipPreconditions(
  preconditions: readonly SkipPreconditionCode[],
  state: SystemStateRecord,
  activeSession: PlayerSessionRecord | null,
): SkipPreconditionCode[] {
  const unmet: SkipPreconditionCode[] = [];

  for (const precondition of preconditions) {
    switch (precondition) {
      case 'EVENT_RUNNING':
        if (state.eventStatus !== 'RUNNING') {
          unmet.push(precondition);
        }
        break;
      case 'ACTIVE_PLAYER_SUMMONED':
        if (!activeSession || !['SUMMONED', 'ARRIVAL'].includes(activeSession.status)) {
          unmet.push(precondition);
        }
        break;
      case 'NO_ACTIVE_PLAYER_SESSION':
        if (state.activePlayerSessionId !== null) {
          unmet.push(precondition);
        }
        break;
    }
  }

  return unmet;
}

export function validateSkipSceneCommand(params: {
  state: SystemStateRecord;
  activeSession: PlayerSessionRecord | null;
  expectedStateVersion: number;
}): { rule: SkipSceneRule; nextSceneId: SceneCode } {
  const { state, activeSession, expectedStateVersion } = params;

  // Check 5: Command must match current state version (anti-stale skip)
  if (expectedStateVersion !== state.stateVersion) {
    throw new ConflictError(
      `Stale state version: expected ${expectedStateVersion}, current is ${state.stateVersion}`,
      ERROR_CODES.STALE_STATE_VERSION,
      { expectedStateVersion, currentStateVersion: state.stateVersion },
    );
  }

  // Check 4: Event must be in a status that permits skipping (not Emergency Paused, must be RUNNING)
  if (state.emergencyPaused) {
    throw new ConflictError(
      'Cannot skip scene while Emergency Pause is active',
      ERROR_CODES.EMERGENCY_PAUSED,
    );
  }
  if (state.eventStatus !== 'RUNNING') {
    throw new ConflictError(
      `Cannot skip scene while event status is ${state.eventStatus}`,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      { eventStatus: state.eventStatus },
    );
  }

  const rule = getSkipSceneRule(state.currentScene);

  // Check 2: Mandatory business scene cannot be skipped
  if (rule?.mandatoryBusinessScene) {
    throw new ConflictError(
      `Mandatory business scene ${state.currentScene} cannot be skipped`,
      ERROR_CODES.MANDATORY_SCENE_SKIP_FORBIDDEN,
      { sceneId: state.currentScene, reason: rule.skipReason },
    );
  }

  // Check 1: Scene must be explicitly allowlisted with a valid nextSceneId
  if (!rule || !rule.skipAllowed || !rule.nextSceneId) {
    throw new ConflictError(
      `Scene ${state.currentScene} is not in the skip allowlist`,
      ERROR_CODES.SKIP_NOT_ALLOWED,
      { sceneId: state.currentScene },
    );
  }

  // Check 3: Required preconditions must be satisfied
  const unmet = evaluateSkipPreconditions(rule.requiredPreconditions, state, activeSession);
  if (unmet.length > 0) {
    throw new ConflictError(
      `Skip preconditions not met for ${state.currentScene}: ${unmet.join(', ')}`,
      ERROR_CODES.PRECONDITION_NOT_MET,
      { sceneId: state.currentScene, unmetPreconditions: unmet },
    );
  }

  return { rule, nextSceneId: rule.nextSceneId };
}
