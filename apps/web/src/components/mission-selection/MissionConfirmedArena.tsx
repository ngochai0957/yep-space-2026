import { useMemo } from 'react';
import {
  CheckSquare,
  Clock,
  Lock,
  Play,
  Shield,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { ChallengeRecord, PresentationSnapshot } from '@vacif/types';
import { SpaceBackdrop } from '../hero-summoning/SpaceBackdrop';
import { formatMissionDuration, MissionIcon } from './mission-icons';

export interface MissionConfirmedArenaProps {
  snapshot: PresentationSnapshot;
}

function LockedInactiveCard({
  mission,
  displayIndex,
}: {
  mission: ChallengeRecord;
  displayIndex: number;
}) {
  const num = `#${String(mission.displayOrder || displayIndex + 1).padStart(2, '0')}`;
  return (
    <div
      className="relative flex h-[258px] w-[206px] flex-col overflow-hidden border border-slate-700/55 bg-[#060E21]/70 opacity-60 backdrop-blur-xs select-none"
      style={{
        clipPath:
          'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)',
      }}
    >
      <div className="border-b border-white/10 px-3 py-1.5">
        <span className="font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-slate-400">
          {num}
        </span>
      </div>

      {/* Secret Locked Chamber — Unselected missions stay classified */}
      <div className="relative flex flex-1 flex-col items-center justify-center gap-2 px-3 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 opacity-30"
        >
          <span className="absolute top-0 left-0 h-3 w-3 border-t border-l border-slate-500" />
          <span className="absolute top-0 right-0 h-3 w-3 border-t border-r border-slate-500" />
          <span className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-slate-500" />
          <span className="absolute right-0 bottom-0 h-3 w-3 border-r border-b border-slate-500" />
        </div>
        <Lock className="h-7 w-7 text-slate-400" />
        <span className="font-mono-tech rounded-xs border border-slate-600/70 bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.2em] text-slate-300 uppercase">
          LOCKED
        </span>
        <span className="font-mono-tech text-[9px] tracking-[0.22em] text-slate-500 uppercase">
          INACTIVE
        </span>
      </div>

      <div className="border-t border-white/10 bg-[#040918]/80 px-3 py-2 text-center">
        <span className="font-mono-tech text-[9px] tracking-[0.22em] text-slate-500 uppercase">
          CLASSIFIED
        </span>
      </div>
    </div>
  );
}

/**
 * AAA MISSION CONFIRMED / MISSION EXECUTION Stage (1920x1080):
 * Matches the user's confirmed visual reference:
 * - Top emerald/cyan [✓] MISSION CONFIRMED header pill
 * - Flanking dimmed LOCKED / INACTIVE mystery cards (left & right columns)
 * - Dominant center holographic briefing panel with radar dial, revealed mission title & description,
 *   2x2 telemetry grid (TIME LIMIT, DIFFICULTY/CODE, ASSIGNED HERO, DEPARTMENT),
 *   and full-width emerald SYSTEM STATUS: ACTIVE / READY TO LAUNCH bar.
 */
export function MissionConfirmedArena({ snapshot }: MissionConfirmedArenaProps) {
  const { leftFlank, rightFlank, missionOrderLabel } = useMemo(() => {
    const all = snapshot.availableChallenges;
    const selectedIdx = all.findIndex((m) => m.id === snapshot.activeMissionId);
    const others = all.filter((m) => m.id !== snapshot.activeMissionId).slice(0, 4);

    const orderNum =
      selectedIdx >= 0
        ? `#${String(all[selectedIdx]?.displayOrder || selectedIdx + 1).padStart(2, '0')}`
        : snapshot.activeMissionCode ?? '#01';

    return {
      leftFlank: others.slice(0, 2),
      rightFlank: others.slice(2, 4),
      missionOrderLabel: orderNum,
    };
  }, [snapshot.availableChallenges, snapshot.activeMissionId, snapshot.activeMissionCode]);

  const formattedDuration = snapshot.activeMissionDurationSeconds
    ? `${formatMissionDuration(snapshot.activeMissionDurationSeconds)} (${String(
        Math.floor(snapshot.activeMissionDurationSeconds / 60),
      ).padStart(2, '0')}:${String(snapshot.activeMissionDurationSeconds % 60).padStart(2, '0')})`
    : 'UNLIMITED';

  return (
    <div className="fixed inset-0 z-10 flex h-screen w-screen flex-col overflow-hidden select-none">
      {/* Shared AAA Cosmic Space Backdrop */}
      <SpaceBackdrop animState="HERO_REVEAL" />

      <div className="relative z-20 flex h-full w-full flex-col justify-between px-10 pt-12 pb-6">
        {/* Top-Center Emerald/Cyan [✓] MISSION CONFIRMED Pill */}
        <div className="flex justify-center">
          <div
            className="flex items-center gap-3.5 px-9 py-2.5 shadow-[0_0_32px_rgba(16,185,129,0.28)] backdrop-blur-md"
            style={{
              clipPath:
                'polygon(18px 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 18px 100%, 0 50%)',
              background:
                'linear-gradient(90deg, rgba(6, 18, 36, 0.92) 0%, rgba(10, 32, 52, 0.94) 50%, rgba(6, 18, 36, 0.92) 100%)',
              border: '1.5px solid rgba(52, 211, 153, 0.72)',
            }}
          >
            <CheckSquare className="h-6 w-6 text-emerald-400" />
            <div className="text-left">
              <h1 className="font-display text-xl font-black tracking-[0.2em] text-emerald-300 uppercase sm:text-2xl">
                MISSION CONFIRMED
              </h1>
              <p className="font-mono-tech text-[10px] tracking-[0.26em] text-[#94A3B8] uppercase">
                HERO: {snapshot.activePlayerName ?? 'GALACTIC HERO'}
                {snapshot.activePlayerDepartment ? ` • ${snapshot.activePlayerDepartment}` : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Center Arena: Left Locked Cards | Dominant Center Mission Briefing | Right Locked Cards */}
        <div className="flex flex-1 items-center justify-center gap-8 py-4">
          {/* Left Flank: Up to 2 Locked Mystery Cards */}
          {leftFlank.length > 0 && (
            <div className="hidden flex-col gap-5 xl:flex">
              {leftFlank.map((m, i) => (
                <LockedInactiveCard key={m.id} mission={m} displayIndex={i} />
              ))}
            </div>
          )}

          {/* Dominant Center Holographic Briefing Panel */}
          <div
            className="relative flex w-full max-w-[660px] flex-col overflow-hidden border-2 border-[#00E5FF]/75 bg-[#061128]/92 shadow-[0_0_52px_rgba(0,229,255,0.26)] backdrop-blur-md"
            style={{
              clipPath:
                'polygon(22px 0, calc(100% - 22px) 0, 100% 22px, 100% calc(100% - 22px), calc(100% - 22px) 100%, 22px 100%, 0 calc(100% - 22px), 0 22px)',
            }}
          >
            {/* Panel Top Title Bar */}
            <div className="flex items-center justify-between border-b border-[#00E5FF]/35 bg-[#040C1E]/90 px-6 py-3">
              <div className="font-mono-tech flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-[#7DD3FC] uppercase">
                <span>MISSION {missionOrderLabel}</span>
                <span className="text-slate-600">•</span>
                <span className="max-w-[310px] truncate text-[#F8FAFC]">
                  {snapshot.activeMissionName ?? 'GALACTIC MISSION'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono-tech rounded-xs border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.2em] text-emerald-300 uppercase">
                  CONFIRMED
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-md border border-emerald-400/70 bg-emerald-500/20 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.45)]">
                  <Lock className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>

            {/* Holographic Radar Dial & Mission Artwork Chamber */}
            <div className="relative flex h-[230px] w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#071633] via-[#061128] to-[#050E22]">
              {snapshot.activeMissionThumbnailUrl ? (
                <>
                  <img
                    src={snapshot.activeMissionThumbnailUrl}
                    alt={snapshot.activeMissionName ?? 'Mission'}
                    className="h-full w-full object-cover opacity-85"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#061128] via-transparent to-[#040C1E]/60" />
                </>
              ) : (
                <>
                  {/* Holographic HUD Radar Rings */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute h-48 w-48 rounded-full border border-[#00E5FF]/35 shadow-[0_0_36px_rgba(0,229,255,0.22)]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute h-36 w-36 rounded-full border border-dashed border-[#38BDF8]/40"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-14 top-1/2 flex -translate-y-1/2 justify-between font-mono text-[10px] tracking-widest text-[#38BDF8]/55"
                  >
                    <span>269</span>
                    <span>360</span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(0,229,255,0.24)_0%,rgba(16,185,129,0.08)_50%,transparent_72%)] blur-md"
                  />

                  {/* Central Glowing Mission Emblem */}
                  <div className="relative z-10 flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-[#00E5FF]/80 bg-[#041129]/85 text-[#00E5FF] shadow-[0_0_32px_rgba(0,229,255,0.45)]">
                    <MissionIcon
                      iconName={snapshot.activeMissionIconName}
                      className="h-12 w-12"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Revealed Mission Title, Description & Telemetry Grid */}
            <div className="flex flex-col items-center gap-3.5 px-7 pt-2 pb-6 text-center">
              <h2 className="font-display text-3xl font-black tracking-[0.1em] text-[#F8FAFC] uppercase drop-shadow-[0_0_16px_rgba(0,229,255,0.3)] sm:text-4xl">
                {snapshot.activeMissionName ?? 'GALACTIC MISSION'}
              </h2>

              {snapshot.activeMissionDescription && (
                <p className="max-w-xl text-sm leading-relaxed text-[#CBD5E1]">
                  {snapshot.activeMissionDescription}
                </p>
              )}

              {snapshot.activeMissionInstructions && (
                <div className="w-full rounded-md border border-[#38BDF8]/25 bg-[#040B1B]/80 px-4 py-2.5 text-xs leading-relaxed text-[#94A3B8]">
                  {snapshot.activeMissionInstructions}
                </div>
              )}

              {/* 2x2 Telemetry Grid matching reference */}
              <div className="mt-1 grid w-full grid-cols-2 gap-2.5 text-left">
                <div className="flex items-center gap-2.5 rounded-md border border-[#38BDF8]/30 bg-[#050E22]/90 px-3.5 py-2">
                  <Clock className="h-4 w-4 shrink-0 text-[#00E5FF]" />
                  <div className="min-w-0">
                    <span className="font-mono-tech text-[10px] tracking-wider text-[#94A3B8] uppercase">
                      TIME LIMIT:{' '}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[#F8FAFC]">
                      {formattedDuration}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-md border border-[#38BDF8]/30 bg-[#050E22]/90 px-3.5 py-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
                  <div className="min-w-0 truncate">
                    <span className="font-mono-tech text-[10px] tracking-wider text-[#94A3B8] uppercase">
                      {snapshot.activeMissionDifficulty ? 'DIFFICULTY: ' : 'MISSION CODE: '}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[#F8FAFC]">
                      {snapshot.activeMissionDifficulty ?? missionOrderLabel}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-md border border-[#38BDF8]/30 bg-[#050E22]/90 px-3.5 py-2">
                  <UserCheck className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  <div className="min-w-0 truncate">
                    <span className="font-mono-tech text-[10px] tracking-wider text-[#94A3B8] uppercase">
                      ASSIGNED HERO:{' '}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[#F8FAFC]">
                      {snapshot.activePlayerName ?? '—'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-md border border-[#38BDF8]/30 bg-[#050E22]/90 px-3.5 py-2">
                  <Shield className="h-4 w-4 shrink-0 text-[#8B5CF6]" />
                  <div className="min-w-0 truncate">
                    <span className="font-mono-tech text-[10px] tracking-wider text-[#94A3B8] uppercase">
                      DEPARTMENT:{' '}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[#F8FAFC]">
                      {snapshot.activePlayerDepartment ?? 'VACIF'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Full-Width Emerald System Status Bar */}
              <div className="flex w-full items-center gap-2.5 rounded-md border border-emerald-400/50 bg-emerald-500/12 px-4 py-2 text-left">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_#34D399]" />
                <span className="font-mono-tech text-xs font-bold tracking-[0.18em] text-emerald-300 uppercase">
                  SYSTEM STATUS: ACTIVE / READY TO LAUNCH
                </span>
              </div>
            </div>
          </div>

          {/* Right Flank: Up to 2 Locked Mystery Cards */}
          {rightFlank.length > 0 && (
            <div className="hidden flex-col gap-5 xl:flex">
              {rightFlank.map((m, i) => (
                <LockedInactiveCard key={m.id} mission={m} displayIndex={i + 2} />
              ))}
            </div>
          )}
        </div>

        {/* Bottom Status Pill (Admin-authoritative transition cue) */}
        <div className="flex flex-col items-center gap-1.5">
          <div
            className="inline-flex items-center gap-2.5 px-9 py-2.5 shadow-[0_0_28px_rgba(16,185,129,0.35)] backdrop-blur-md"
            style={{
              clipPath:
                'polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%)',
              background:
                'linear-gradient(90deg, rgba(14, 165, 233, 0.28) 0%, rgba(16, 185, 129, 0.32) 100%)',
              border: '1.5px solid rgba(52, 211, 153, 0.85)',
            }}
          >
            <span className="font-display text-base font-black tracking-[0.2em] text-[#F8FAFC] uppercase">
              MISSION ACTIVE
            </span>
            <Play className="h-4 w-4 fill-emerald-300 text-emerald-300" />
          </div>
          <span className="font-mono-tech text-[10px] tracking-[0.26em] text-[#94A3B8] uppercase">
            PERFORM ON STAGE • AWAITING GALACTIC COMMAND COMPLETION
          </span>
        </div>
      </div>
    </div>
  );
}
