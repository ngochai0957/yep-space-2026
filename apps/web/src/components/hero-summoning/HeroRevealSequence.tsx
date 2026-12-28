import type { ArenaAnimState } from './CentralEnergyPlatform';

export interface HeroRevealSequenceProps {
  animState: ArenaAnimState;
}

/**
 * Controlled cinematic reveal overlay:
 * - SUMMONING / SLOWDOWN: subtle targeting corner reticles + horizontal scanline
 * - HERO_REVEAL: controlled cyan/violet radial light burst behind/around the winner
 * - HERO_ARRIVAL: sleek PLAYER IDENTIFIED badge positioned cleanly above the central card
 */
export function HeroRevealSequence({ animState }: HeroRevealSequenceProps) {
  const isScanning = animState === 'SUMMONING' || animState === 'SLOWDOWN';
  const isBurst = animState === 'HERO_REVEAL';
  const isArrival = animState === 'HERO_ARRIVAL';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden"
    >
      {/* Subtle Scanner Reticles during SUMMONING / SLOWDOWN */}
      {isScanning && (
        <div className="relative mb-6 h-[630px] w-[440px]">
          <span className="absolute top-0 left-0 h-8 w-8 border-t-2 border-l-2 border-[#00E5FF]/90" />
          <span className="absolute top-0 right-0 h-8 w-8 border-t-2 border-r-2 border-[#00E5FF]/90" />
          <span className="absolute bottom-0 left-0 h-8 w-8 border-b-2 border-l-2 border-[#00E5FF]/90" />
          <span className="absolute right-0 bottom-0 h-8 w-8 border-r-2 border-b-2 border-[#00E5FF]/90" />
          <div className="absolute inset-x-4 top-1/2 h-0.5 animate-pulse bg-gradient-to-r from-transparent via-[#00E5FF] to-transparent shadow-[0_0_22px_#00E5FF]" />
        </div>
      )}

      {/* Controlled Light Burst on HERO_REVEAL */}
      {isBurst && (
        <div
          className="h-[640px] w-[640px] animate-ping rounded-full opacity-65"
          style={{
            background:
              'radial-gradient(circle, rgba(0, 229, 255, 0.36) 0%, rgba(139, 92, 246, 0.2) 45%, transparent 72%)',
          }}
        />
      )}

      {/* Clean Hero Introduction Tag on HERO_ARRIVAL */}
      {isArrival && (
        <div className="absolute top-[10.5%] flex flex-col items-center text-center">
          <span className="font-mono-tech rounded-xs border border-[#00E5FF]/40 bg-[#040816]/80 px-4 py-1 text-[11px] font-semibold tracking-[0.32em] text-[#7DD3FC] uppercase backdrop-blur-xs">
            PLAYER IDENTIFIED • WELCOME TO THE STAGE
          </span>
        </div>
      )}
    </div>
  );
}
