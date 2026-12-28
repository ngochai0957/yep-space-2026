import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Flame, Gift, Shield, Sparkles, Target, Zap } from 'lucide-react';
import type { PresentationSnapshot } from '@vacif/types';
import {
  reserveStageReward,
  selectStageChallenge,
  startStageStopChallenge,
  stopStageStopChallenge,
} from '../services/api';

function stageCommandId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `stg_${crypto.randomUUID()}`
    : `stg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface SceneManagerProps {
  snapshot: PresentationSnapshot;
  onRefresh: () => Promise<void>;
}

export function SceneManager({ snapshot, onRefresh }: SceneManagerProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [stageError, setStageError] = useState<string | null>(null);
  const [energyPulse, setEnergyPulse] = useState(0);

  // Purely visual energy bar oscillation while Stop Challenge is running (NEVER authoritative!)
  const isStopRunning =
    snapshot.currentScene === 'STOP_CHALLENGE' &&
    snapshot.activeStopChallenge !== null &&
    !snapshot.activeStopChallenge.finalized &&
    !snapshot.emergencyPaused;

  useEffect(() => {
    if (!isStopRunning) return;
    const timer = window.setInterval(() => {
      setEnergyPulse((v) => (v + 7) % 100);
    }, 60);
    return () => window.clearInterval(timer);
  }, [isStopRunning]);

  const handleSelectChallenge = async (challengeId: string) => {
    if (snapshot.emergencyPaused || busyId) return;
    setBusyId(challengeId);
    setStageError(null);
    try {
      await selectStageChallenge(snapshot.eventCode, stageCommandId(), challengeId);
      await onRefresh();
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Unable to lock mission selection');
    } finally {
      setBusyId(null);
    }
  };

  const handleReserveReward = async (rewardId: string) => {
    if (snapshot.emergencyPaused || busyId) return;
    setBusyId(rewardId);
    setStageError(null);
    try {
      await reserveStageReward(snapshot.eventCode, stageCommandId(), rewardId);
      await onRefresh();
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Reward unavailable — please select another');
    } finally {
      setBusyId(null);
    }
  };

  const handleStopStart = async () => {
    if (snapshot.emergencyPaused || busyId) return;
    setBusyId('stop-start');
    setStageError(null);
    try {
      await startStageStopChallenge(snapshot.eventCode, stageCommandId());
      await onRefresh();
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Unable to start Stop Challenge');
    } finally {
      setBusyId(null);
    }
  };

  const handleStopLock = async () => {
    if (snapshot.emergencyPaused || busyId) return;
    setBusyId('stop-lock');
    setStageError(null);
    try {
      await stopStageStopChallenge(snapshot.eventCode, stageCommandId(), energyPulse);
      await onRefresh();
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Unable to stop reactor');
    } finally {
      setBusyId(null);
    }
  };

  const errorBanner = stageError ? (
    <div className="mt-4 rounded-sm border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-5 py-2.5 text-sm text-[#FDE68A]">
      {stageError}
    </div>
  ) : null;

  switch (snapshot.currentScene) {
    case 'MISSION_INITIALIZATION':
      return (
        <div className="flex max-w-5xl flex-col items-center gap-5 px-4">
          <p className="font-mono-tech text-xs tracking-[0.38em] text-[#00E5FF] uppercase sm:text-sm">
            AWAKEN THE UNIVERSE • {snapshot.eventCode}
          </p>
          <h1 className="font-display bg-gradient-to-b from-[#F5F8FF] via-[#E0F7FF] to-[#00E5FF] bg-clip-text text-4xl font-black tracking-[0.14em] text-transparent sm:text-6xl lg:text-7xl">
            {snapshot.eventName}
          </h1>
          <p className="max-w-2xl text-base tracking-wide text-[#94A3B8] sm:text-xl">
            Every Hero Has a Mission. Every Mission Creates a Legend.
          </p>
        </div>
      );

    case 'HERO_SUMMONING':
      return (
        <div className="flex max-w-4xl flex-col items-center gap-6 px-4">
          <Sparkles className="h-12 w-12 animate-pulse text-[#00E5FF]" />
          <p className="font-mono-tech text-sm tracking-[0.35em] text-[#00E5FF] uppercase">
            GALACTIC PORTAL ACTIVE
          </p>
          <h2 className="font-display text-3xl font-black tracking-[0.16em] text-[#F5F8FF] uppercase sm:text-5xl">
            IDENTIFYING NEXT GALACTIC HERO...
          </h2>
          <p className="text-sm tracking-widest text-[#94A3B8] uppercase">
            Awaiting Galactic Command summon signal
          </p>
        </div>
      );

    case 'HERO_ARRIVAL':
      return (
        <div className="galactic-panel-accent corner-cut flex max-w-3xl flex-col items-center gap-4 px-12 py-10">
          <Shield className="h-12 w-12 text-[#00E5FF]" />
          <p className="font-mono-tech text-xs tracking-[0.32em] text-[#00E5FF] uppercase">
            PLAYER IDENTIFIED • WELCOME TO THE STAGE
          </p>
          <h2 className="font-display text-4xl font-black tracking-[0.12em] text-[#F5F8FF] uppercase sm:text-6xl">
            {snapshot.activePlayerName ?? 'GALACTIC HERO'}
          </h2>
          {snapshot.activePlayerDepartment && (
            <p className="font-mono-tech text-sm tracking-[0.25em] text-[#D946EF] uppercase">
              {snapshot.activePlayerDepartment}
            </p>
          )}
        </div>
      );

    case 'MISSION_SELECTION':
      return (
        <div className="flex w-full max-w-6xl flex-col items-center gap-6 px-4">
          <div className="text-center">
            <p className="font-mono-tech text-xs tracking-[0.3em] text-[#00E5FF] uppercase">
              HERO: {snapshot.activePlayerName ?? 'ACTIVE'} • SELECT YOUR MISSION
            </p>
            <h2 className="font-display mt-2 text-3xl font-black tracking-[0.14em] text-[#F5F8FF] uppercase sm:text-4xl">
              GALACTIC MISSION SELECTION
            </h2>
          </div>

          {errorBanner}

          <div className="grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {snapshot.availableChallenges.map((mission) => (
              <button
                key={mission.id}
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleSelectChallenge(mission.id)}
                className="galactic-panel-accent corner-cut group flex flex-col items-start gap-3 p-6 text-left transition hover:scale-[1.02] hover:border-[#00E5FF] disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between">
                  <Target className="h-6 w-6 text-[#00E5FF]" />
                  {mission.durationSeconds && (
                    <span className="font-mono-tech inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                      <Clock className="h-3.5 w-3.5" /> {mission.durationSeconds}s
                    </span>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold tracking-wide text-[#F5F8FF] group-hover:text-[#00E5FF]">
                  {mission.name}
                </h3>
                <p className="text-sm leading-relaxed text-[#94A3B8]">{mission.description}</p>
                <span className="font-mono-tech mt-auto pt-3 text-xs font-semibold tracking-[0.2em] text-[#00E5FF] uppercase">
                  {busyId === mission.id ? 'LOCKING MISSION...' : 'CLICK TO ACCEPT MISSION →'}
                </span>
              </button>
            ))}
          </div>
        </div>
      );

    case 'MISSION_EXECUTION':
      return (
        <div className="galactic-panel-accent corner-cut flex max-w-4xl flex-col items-center gap-5 border-[#00E5FF]/60 px-10 py-10 shadow-[0_0_40px_rgba(0,229,255,0.2)]">
          <div className="font-mono-tech inline-flex items-center gap-2 rounded-xs border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-4 py-1 text-xs font-bold tracking-[0.28em] text-[#00E5FF] uppercase">
            <CheckCircle2 className="h-4 w-4" />
            MISSION CONFIRMED • {snapshot.activePlayerName}
          </div>
          {snapshot.activeMissionCode && (
            <span className="font-mono-tech text-xs tracking-[0.26em] text-[#8B5CF6] uppercase">
              {snapshot.activeMissionCode}
            </span>
          )}
          <h2 className="font-display text-4xl font-black tracking-[0.12em] text-[#F5F8FF] uppercase sm:text-5xl">
            {snapshot.activeMissionName ?? 'GALACTIC MISSION'}
          </h2>
          {snapshot.activeMissionDescription && (
            <p className="max-w-2xl text-lg text-[#F5F8FF]/90">
              {snapshot.activeMissionDescription}
            </p>
          )}
          {snapshot.activeMissionInstructions && (
            <div className="w-full rounded-sm border border-[#00E5FF]/20 bg-[#050711]/80 p-5 text-sm leading-relaxed text-[#94A3B8]">
              {snapshot.activeMissionInstructions}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {snapshot.activeMissionDifficulty && (
              <span className="font-mono-tech rounded-sm border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-4 py-1.5 text-xs font-semibold tracking-[0.2em] text-[#E9D5FF] uppercase">
                DIFFICULTY: {snapshot.activeMissionDifficulty}
              </span>
            )}
            {snapshot.activeMissionDurationSeconds && (
              <div className="font-mono-tech inline-flex items-center gap-2 rounded-sm border border-[#D946EF]/40 bg-[#D946EF]/10 px-5 py-1.5 text-xs text-[#F5D0FE]">
                <Clock className="h-4 w-4" /> MISSION WINDOW: {snapshot.activeMissionDurationSeconds}s
              </div>
            )}
          </div>
        </div>
      );

    case 'GALACTIC_LOOT_SELECTION':
      return (
        <div className="flex w-full max-w-6xl flex-col items-center gap-6 px-4">
          <div className="text-center">
            <p className="font-mono-tech text-xs tracking-[0.3em] text-[#D946EF] uppercase">
              GALACTIC TREASURE VAULT • {snapshot.activePlayerName}
            </p>
            <h2 className="font-display mt-2 text-3xl font-black tracking-[0.14em] text-[#F5F8FF] uppercase sm:text-4xl">
              SELECT YOUR COSMIC ARTIFACT
            </h2>
          </div>

          {errorBanner}

          <div className="grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {snapshot.availableRewards.map((reward) => {
              const outOfStock = reward.availableQuantity <= 0;
              return (
                <button
                  key={reward.id}
                  type="button"
                  disabled={outOfStock || busyId !== null}
                  onClick={() => void handleReserveReward(reward.id)}
                  className={`corner-cut flex flex-col items-center gap-3 p-6 text-center transition ${
                    outOfStock
                      ? 'galactic-panel opacity-40'
                      : 'galactic-panel-accent hover:scale-[1.03] hover:border-[#D946EF]'
                  }`}
                >
                  <Gift className={`h-10 w-10 ${outOfStock ? 'text-[#94A3B8]' : 'text-[#D946EF]'}`} />
                  <h3 className="font-display text-lg font-bold text-[#F5F8FF]">{reward.name}</h3>
                  {reward.description && (
                    <p className="text-xs text-[#94A3B8]">{reward.description}</p>
                  )}
                  <span className="font-mono-tech mt-2 text-xs tracking-widest uppercase">
                    {outOfStock ? (
                      <span className="text-[#EF4444]">DEPLETED</span>
                    ) : busyId === reward.id ? (
                      <span className="text-[#00E5FF]">RESERVING...</span>
                    ) : (
                      <span className="text-[#22C55E]">
                        {reward.availableQuantity} AVAILABLE — SELECT
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );

    case 'REWARD_REVEAL':
      return (
        <div className="galactic-panel-accent corner-cut flex max-w-3xl flex-col items-center gap-5 px-12 py-10">
          <Gift className="h-14 w-14 text-[#D946EF]" />
          <p className="font-mono-tech text-xs tracking-[0.34em] text-[#D946EF] uppercase">
            {snapshot.activeRewardStatus === 'AWARDED'
              ? 'ARTIFACT OFFICIALLY AWARDED'
              : snapshot.activeRewardStatus === 'REVEALED'
                ? 'REWARD UNLOCKED'
                : 'CAPSULE LOCKED • PREPARING REVEAL'}
          </p>
          <h2 className="font-display text-4xl font-black tracking-[0.12em] text-[#F5F8FF] uppercase sm:text-5xl">
            {snapshot.activeRewardName ?? 'COSMIC ARTIFACT'}
          </h2>
          <p className="font-mono-tech text-xs tracking-widest text-[#94A3B8] uppercase">
            HERO: {snapshot.activePlayerName} • STATUS: {snapshot.activeRewardStatus ?? 'RESERVED'}
          </p>
        </div>
      );

    case 'STOP_CHALLENGE':
      return (
        <div className="galactic-panel-accent corner-cut flex w-full max-w-3xl flex-col items-center gap-6 px-10 py-10">
          <div className="flex items-center gap-2 text-[#00E5FF]">
            <Zap className="h-7 w-7" />
            <p className="font-mono-tech text-xs tracking-[0.32em] uppercase">
              COSMIC ENERGY REACTOR • {snapshot.activePlayerName}
            </p>
          </div>
          <h2 className="font-display text-4xl font-black tracking-[0.14em] text-[#F5F8FF] uppercase">
            STOP CHALLENGE
          </h2>
          <p className="font-mono-tech rounded-sm border border-[#00E5FF]/30 bg-[#050711]/80 px-4 py-1.5 text-xs tracking-[0.24em] text-[#00E5FF] uppercase">
            TARGET: 10.000s • MAX SCORE: 10,000 PTS
          </p>

          {/* Energy Meter */}
          <div className="w-full space-y-2">
            <div className="h-5 w-full overflow-hidden rounded-xs border border-[#00E5FF]/40 bg-[#050711]">
              <div
                style={{
                  width: `${
                    snapshot.activeStopChallenge?.finalized
                      ? 100
                      : isStopRunning
                        ? energyPulse
                        : 8
                  }%`,
                }}
                className="h-full bg-gradient-to-r from-[#00E5FF] via-[#8B5CF6] to-[#D946EF] transition-all duration-75"
              />
            </div>
            <p className="font-mono-tech text-sm tracking-widest text-[#F5F8FF] uppercase">
              {snapshot.activeStopChallenge?.finalized
                ? `LOCKED AT ${snapshot.activeStopChallenge.displayValue?.toFixed(3) ?? '0.000'}s • SCORE: ${snapshot.activeStopChallenge.score ?? 0} PTS`
                : isStopRunning
                  ? 'REACTOR CHARGING — PRESS STOP AT 10.000s'
                  : 'REACTOR STANDBY — PRESS START TO IGNITE'}
            </p>
          </div>

          {errorBanner}

          <div className="flex flex-wrap items-center justify-center gap-5 pt-2">
            <button
              type="button"
              disabled={busyId !== null || snapshot.activeStopChallenge !== null}
              onClick={() => void handleStopStart()}
              className="font-display inline-flex items-center gap-2 rounded-sm border-2 border-[#22C55E] bg-[#22C55E]/20 px-10 py-4 text-lg font-bold tracking-[0.2em] text-[#22C55E] uppercase transition hover:bg-[#22C55E]/30 disabled:opacity-35"
            >
              <Flame className="h-5 w-5" />
              START
            </button>
            <button
              type="button"
              disabled={
                busyId !== null ||
                !snapshot.activeStopChallenge ||
                snapshot.activeStopChallenge.finalized
              }
              onClick={() => void handleStopLock()}
              className="font-display inline-flex items-center gap-2 rounded-sm border-2 border-[#EF4444] bg-[#EF4444]/20 px-10 py-4 text-lg font-bold tracking-[0.2em] text-[#FCA5A5] uppercase transition hover:bg-[#EF4444]/35 disabled:opacity-35"
            >
              STOP
            </button>
          </div>
        </div>
      );

    case 'HERO_RESULT':
      return (
        <div className="galactic-panel-accent corner-cut flex max-w-3xl flex-col items-center gap-5 px-12 py-10">
          <CheckCircle2 className="h-12 w-12 text-[#22C55E]" />
          <p className="font-mono-tech text-xs tracking-[0.32em] text-[#22C55E] uppercase">
            MISSION DEBRIEF COMPLETE
          </p>
          <h2 className="font-display text-4xl font-black tracking-wider text-[#F5F8FF] uppercase">
            {snapshot.activePlayerName ?? 'GALACTIC HERO'}
          </h2>
          <div className="font-mono-tech grid w-full gap-3 text-left text-xs sm:grid-cols-3">
            <div className="rounded-sm bg-[#050711]/80 p-3.5">
              <span className="block text-[#94A3B8]">MISSION</span>
              <span className="mt-1 block text-[#00E5FF]">{snapshot.activeMissionName ?? '—'}</span>
            </div>
            <div className="rounded-sm bg-[#050711]/80 p-3.5">
              <span className="block text-[#94A3B8]">ARTIFACT</span>
              <span className="mt-1 block text-[#D946EF]">{snapshot.activeRewardName ?? '—'}</span>
            </div>
            <div className="rounded-sm bg-[#050711]/80 p-3.5">
              <span className="block text-[#94A3B8]">STOP SCORE</span>
              <span className="mt-1 block text-[#22C55E]">
                {snapshot.activeStopChallenge?.score ?? 'PENDING'}
              </span>
            </div>
          </div>
        </div>
      );

    case 'NEXT_HERO':
      return (
        <div className="flex flex-col items-center gap-4">
          <p className="font-mono-tech text-xs tracking-[0.34em] text-[#00E5FF] uppercase">
            PREPARING NEXT TRANSMISSION
          </p>
          <h2 className="font-display text-4xl font-black tracking-[0.16em] text-[#F5F8FF] uppercase">
            STANDBY FOR NEXT HERO
          </h2>
        </div>
      );

    case 'GALACTIC_RANKING':
      return (
        <div className="flex w-full max-w-5xl flex-col items-center gap-6 px-4">
          <Award className="h-12 w-12 text-[#00E5FF]" />
          <h2 className="font-display text-4xl font-black tracking-[0.16em] text-[#F5F8FF] uppercase">
            GALACTIC CHAMPIONS — TOP 3
          </h2>
          {snapshot.top3Ranking.length === 0 ? (
            <p className="font-mono-tech text-sm text-[#94A3B8] uppercase">
              No finalized Stop Challenge scores recorded yet.
            </p>
          ) : (
            <div className="grid w-full gap-5 sm:grid-cols-3">
              {snapshot.top3Ranking.map((entry) => (
                <div
                  key={entry.resultId}
                  className="galactic-panel-accent corner-cut flex flex-col items-center gap-2 p-6"
                >
                  <span className="font-display text-2xl font-black text-[#00E5FF]">
                    #{entry.rank}
                  </span>
                  <h3 className="font-display text-xl font-bold text-[#F5F8FF]">
                    {entry.participantName}
                  </h3>
                  <p className="text-xs text-[#94A3B8]">{entry.department}</p>
                  <p className="font-mono-tech mt-2 text-lg font-bold text-[#D946EF]">
                    {entry.score}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      );

    case 'MINI_GAME_ARENA':
      return (
        <div className="flex flex-col items-center gap-4">
          <p className="font-mono-tech text-xs tracking-[0.34em] text-[#D946EF] uppercase">
            INDEPENDENT ARENA MODE
          </p>
          <h2 className="font-display text-4xl font-black tracking-[0.16em] text-[#F5F8FF] uppercase">
            MINI-GAME ARENA
          </h2>
          <p className="text-sm text-[#94A3B8]">
            Isolated scoring — does not impact Stop Challenge Global Top 3.
          </p>
        </div>
      );

    case 'EVENT_FINALE':
      return (
        <div className="flex max-w-4xl flex-col items-center gap-5 px-4">
          <p className="font-mono-tech text-xs tracking-[0.36em] text-[#00E5FF] uppercase">
            {snapshot.eventName}
          </p>
          <h1 className="font-display bg-gradient-to-r from-[#00E5FF] via-[#F5F8FF] to-[#D946EF] bg-clip-text text-4xl font-black tracking-[0.16em] text-transparent sm:text-6xl">
            THE UNIVERSE IS YOURS.
          </h1>
          <p className="font-display text-lg tracking-[0.22em] text-[#F5F8FF]/90 uppercase sm:text-2xl">
            THANK YOU, GALACTIC HEROES.
          </p>
        </div>
      );
  }
}
