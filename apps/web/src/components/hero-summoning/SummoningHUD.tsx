import { Users } from 'lucide-react';
import type { ArenaAnimState } from './CentralEnergyPlatform';

export interface SummoningHUDProps {
  animState: ArenaAnimState;
  progress: number;
  totalParticipants: number;
  eligibleCount: number;
}

/**
 * Minimal, low-profile Event HUD (Design Priority #5 — never competes with the central hero).
 */
export function SummoningHUD({
  animState,
  progress,
  totalParticipants,
  eligibleCount,
}: SummoningHUDProps) {
  const isRevealed = animState === 'HERO_REVEAL' || animState === 'HERO_ARRIVAL';
  const isSpinning = animState === 'SUMMONING' || animState === 'SLOWDOWN';

  const statusText = isRevealed
    ? 'HERO SELECTED'
    : isSpinning
      ? 'SCANNING HEROES...'
      : 'READY TO SUMMON';

  return (
    <>
      {/* Compact Top-Center Header Pill */}
      <div className="pointer-events-none absolute top-3.5 left-1/2 z-30 -translate-x-1/2">
        <div
          className="flex flex-col items-center px-8 py-1.5 text-center backdrop-blur-md"
          style={{
            clipPath:
              'polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%)',
            background: 'rgba(5, 10, 24, 0.78)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
          }}
        >
          <span className="font-display text-base font-extrabold tracking-[0.22em] text-[#F8FAFC] uppercase sm:text-lg">
            ĐANG TRIỆU HỒI
          </span>
          <span className="font-mono-tech text-[9px] tracking-[0.32em] text-[#38BDF8] uppercase">
            NEXT GALACTIC HERO
          </span>
        </div>
      </div>

      {/* Minimal Bottom HUD Bar */}
      <div className="pointer-events-none absolute inset-x-9 bottom-5 z-30 flex items-end justify-between gap-4">
        {/* Bottom-Left: Total & Eligible Count */}
        <div
          className="flex items-center gap-3 px-4 py-2.5 backdrop-blur-md"
          style={{
            clipPath:
              'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
            background: 'rgba(5, 10, 24, 0.76)',
            border: '1px solid rgba(56, 189, 248, 0.32)',
          }}
        >
          <Users className="h-6 w-6 text-[#38BDF8]" />
          <div className="text-left">
            <p className="font-mono-tech text-[9px] tracking-[0.18em] text-[#94A3B8] uppercase">
              TỔNG NGƯỜI CHƠI
            </p>
            <p className="font-display text-lg font-black text-[#F8FAFC]">
              {totalParticipants}
              <span className="font-mono-tech ml-2 text-[11px] font-normal text-[#38BDF8]">
                ({eligibleCount} đủ điều kiện)
              </span>
            </p>
          </div>
        </div>

        {/* Bottom-Center: Sleek Status Banner */}
        <div
          className={`flex min-w-[330px] items-center justify-center px-9 py-2.5 backdrop-blur-md transition-all duration-300 ${
            isRevealed
              ? 'shadow-[0_0_28px_rgba(0,229,255,0.35)]'
              : 'shadow-[0_0_12px_rgba(0,229,255,0.12)]'
          }`}
          style={{
            clipPath:
              'polygon(20px 0, calc(100% - 20px) 0, 100% 50%, calc(100% - 20px) 100%, 20px 100%, 0 50%)',
            background: isRevealed
              ? 'linear-gradient(90deg, rgba(0, 229, 255, 0.16) 0%, rgba(7, 14, 34, 0.9) 24%, rgba(7, 14, 34, 0.9) 76%, rgba(0, 229, 255, 0.16) 100%)'
              : 'rgba(5, 10, 24, 0.78)',
            border: isRevealed
              ? '1.5px solid rgba(0, 229, 255, 0.8)'
              : '1px solid rgba(56, 189, 248, 0.35)',
          }}
        >
          <span
            className={`font-display text-xl font-black tracking-[0.18em] uppercase italic sm:text-2xl ${
              isRevealed ? 'text-[#F8FAFC]' : 'text-[#38BDF8]'
            }`}
          >
            {statusText}
          </span>
        </div>

        {/* Bottom-Right: Random Progress */}
        <div
          className="w-56 px-4 py-2.5 text-left backdrop-blur-md"
          style={{
            clipPath:
              'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
            background: 'rgba(5, 10, 24, 0.76)',
            border: '1px solid rgba(56, 189, 248, 0.32)',
          }}
        >
          <div className="flex items-center justify-between">
            <p className="font-mono-tech text-[9px] tracking-[0.18em] text-[#94A3B8] uppercase">
              QUÁ TRÌNH RANDOM
            </p>
            <span className="font-display text-sm font-extrabold text-[#F8FAFC]">
              {progress}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#040712]">
            <div
              style={{ width: `${progress}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] via-[#38BDF8] to-[#D946EF] shadow-[0_0_8px_#00E5FF] transition-all duration-75"
            />
          </div>
        </div>
      </div>
    </>
  );
}
