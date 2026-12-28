import type { ArenaAnimState } from './CentralEnergyPlatform';
import { AAA_SPACE_BACKDROP_URL } from './portrait-resolver';

export interface SpaceBackdropProps {
  animState: ArenaAnimState;
}

/**
 * High-resolution photographic AAA space environment:
 * - Spiral galaxy nebula (upper-left)
 * - Realistically textured planet with cyan atmospheric rim (upper-right)
 * - Deep starfield & subtle lower planetary horizon
 * - Controlled localized light haze beneath the central hero card (NO giant circular platform)
 */
export function SpaceBackdrop({ animState }: SpaceBackdropProps) {
  const isRevealed = animState === 'HERO_REVEAL' || animState === 'HERO_ARRIVAL';
  const isSpinning = animState === 'SUMMONING' || animState === 'SLOWDOWN';

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#040712]">
      {/* Full-bleed high-res AAA galaxy + planet texture */}
      <img
        src={AAA_SPACE_BACKDROP_URL}
        alt=""
        className={`h-full w-full object-cover object-center transition-transform duration-[1800ms] ease-out ${
          isRevealed ? 'scale-[1.06]' : isSpinning ? 'scale-[1.03]' : 'scale-[1.01]'
        }`}
      />

      {/* Subtle cinematic vignette for strong foreground/background separation */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 72% 68% at 50% 48%, rgba(4, 7, 18, 0.08) 0%, rgba(4, 7, 18, 0.42) 70%, rgba(3, 5, 14, 0.78) 100%)',
        }}
      />

      {/* Localized soft energy light directly beneath the central card (NO solid disc/rings) */}
      <div
        className={`absolute bottom-[8%] left-1/2 -translate-x-1/2 rounded-full transition-all duration-700 ${
          isRevealed ? 'h-40 w-[560px] opacity-90' : 'h-28 w-[420px] opacity-55'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0, 229, 255, 0.28) 0%, rgba(139, 92, 246, 0.16) 42%, rgba(4, 7, 18, 0) 74%)',
          filter: 'blur(20px)',
        }}
      />

      {/* Subtle upward atmospheric backlight behind the central hero portrait */}
      <div
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-700 ${
          isRevealed ? 'h-[620px] w-[520px] opacity-85' : 'h-[500px] w-[420px] opacity-40'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0, 229, 255, 0.16) 0%, rgba(139, 92, 246, 0.12) 45%, transparent 72%)',
          filter: 'blur(32px)',
        }}
      />
    </div>
  );
}
