import type { ReactNode } from 'react';

export interface HeroCardFrameProps {
  isCenter: boolean;
  isHighlighted: boolean;
  children: ReactNode;
}

/**
 * Refined AAA Holographic Character Frame (base 400x590px, scales to ~420x620px at center):
 * - Sleek chamfered angular silhouette
 * - Controlled cyan / electric-blue / violet edge lighting (no heavy neon clutter)
 * - Premium dark glass surface with deep foreground shadow
 */
export function HeroCardFrame({ isCenter, isHighlighted, children }: HeroCardFrameProps) {
  const outerStroke = isHighlighted ? '#00E5FF' : isCenter ? '#38BDF8' : '#7C3AED';
  const accentStroke = isHighlighted ? '#D946EF' : '#6366F1';

  return (
    <div
      className={`relative h-[590px] w-[400px] select-none transition-all duration-500 ${
        isHighlighted
          ? 'drop-shadow-[0_24px_56px_rgba(0,0,0,0.85)] drop-shadow-[0_0_28px_rgba(0,229,255,0.48)]'
          : isCenter
            ? 'drop-shadow-[0_20px_48px_rgba(0,0,0,0.82)] drop-shadow-[0_0_18px_rgba(56,189,248,0.28)]'
            : 'drop-shadow-[0_16px_36px_rgba(0,0,0,0.75)]'
      }`}
    >
      {/* Clipped Dark Glass Card Surface */}
      <div
        className="relative flex h-full w-full flex-col overflow-hidden bg-[#070E24]"
        style={{
          clipPath:
            'polygon(24px 0, calc(100% - 24px) 0, 100% 24px, 100% calc(100% - 32px), calc(100% - 32px) 100%, 32px 100%, 0 calc(100% - 32px), 0 24px)',
        }}
      >
        {children}

        {/* Subtle Inner Top Specular Rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#7DD3FC]/70 to-transparent"
        />
      </div>

      {/* Precision Thin SVG Angular Frame */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 590"
        fill="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {/* Outer Chamfered Frame */}
        <path
          d="M25 1.5 H375 L398.5 25 V558 L368 588.5 H32 L1.5 558 V25 Z"
          stroke={outerStroke}
          strokeWidth={isHighlighted ? 2.4 : isCenter ? 1.8 : 1.25}
          strokeOpacity={isHighlighted ? 0.95 : isCenter ? 0.78 : 0.52}
        />

        {/* Delicate Inner Corner Brackets */}
        <path
          d="M32 10 H108 M292 10 H368 M390 32 V104 M10 32 V104 M10 470 V550 M390 470 V550"
          stroke={accentStroke}
          strokeWidth={1.2}
          strokeOpacity={isHighlighted ? 0.75 : 0.35}
        />

        {/* Subtle Side Energy Rails */}
        <path
          d="M2 210 V340 M398 210 V340"
          stroke={outerStroke}
          strokeWidth={isHighlighted ? 3.2 : 2}
          strokeLinecap="round"
          strokeOpacity={isHighlighted ? 0.95 : 0.65}
        />

        {/* Signature Bottom V-Chevron Crest */}
        <path
          d="M168 581 L200 589 L232 581"
          stroke={isHighlighted ? '#F5F8FF' : outerStroke}
          strokeWidth={isHighlighted ? 3 : 2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
