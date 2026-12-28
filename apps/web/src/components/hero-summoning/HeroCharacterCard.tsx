import type { HeroAvatarAssetRecord, StageHeroCardSummary } from '@vacif/types';
import { HeroCardFrame } from './HeroCardFrame';
import { resolveCyberpunkAvatar } from './portrait-resolver';

export interface HeroCharacterCardProps {
  hero: StageHeroCardSummary;
  index: number;
  isCenter: boolean;
  isHighlighted: boolean;
  avatarCatalog?: readonly HeroAvatarAssetRecord[];
}

/**
 * AAA Cyberpunk Hero Selection Card:
 * - Full-helmet Cyberpunk Hero avatar occupies ~71% of total card height (420px / 590px)
 * - Subtle helmet-visor illumination & energy activation when selected (isHighlighted)
 * - High-contrast stage-readable participant name & department in lower 29%
 */
export function HeroCharacterCard({
  hero,
  index,
  isCenter,
  isHighlighted,
  avatarCatalog,
}: HeroCharacterCardProps) {
  const avatar = resolveCyberpunkAvatar(hero, avatarCatalog, index);

  return (
    <HeroCardFrame isCenter={isCenter} isHighlighted={isHighlighted}>
      {/* Top 71% — Full-Bleed Cyberpunk Armored Hero Portrait */}
      <div className="relative h-[420px] w-full overflow-hidden bg-[#060C20]">
        <img
          src={avatar.imagePath}
          alt={`${hero.fullName} — ${avatar.archetype}`}
          draggable={false}
          className={`h-full w-full object-cover object-top transition-all duration-700 ${
            isHighlighted
              ? 'scale-[1.04] brightness-110 contrast-105'
              : 'scale-100 brightness-95'
          }`}
        />

        {/* Subtle Helmet-Visor Illumination & Rim Activation on Reveal */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
            isHighlighted ? 'opacity-100' : 'opacity-35'
          }`}
          style={{
            background: isHighlighted
              ? 'radial-gradient(ellipse 68% 28% at 50% 34%, rgba(0, 229, 255, 0.22) 0%, rgba(139, 92, 246, 0.08) 52%, transparent 80%)'
              : 'radial-gradient(ellipse 90% 80% at 50% 25%, transparent 58%, rgba(7, 14, 36, 0.38) 100%)',
          }}
        />

        {/* Top-Right Subtle Hero ID Badge */}
        <div className="font-mono-tech absolute top-4 right-5 rounded-xs border border-[#00E5FF]/35 bg-[#040816]/75 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.2em] text-[#7DD3FC] uppercase backdrop-blur-xs">
          {hero.employeeCode}
        </div>

        {/* Smooth Bottom Gradient Blend into Nameplate */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#070E24] via-[#070E24]/75 to-transparent"
        />
      </div>

      {/* Bottom 29% — Bold Stage-Readable Nameplate */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center border-t border-[#00E5FF]/30 bg-gradient-to-b from-[#0A1533]/95 to-[#050B1D] px-5 pb-4 text-center">
        <h3
          className={`font-display w-full truncate font-black tracking-wider text-[#F8FAFC] uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] ${
            isHighlighted ? 'text-[28px]' : 'text-[24px]'
          }`}
        >
          {hero.fullName}
        </h3>
        <div className="my-2.5 h-px w-28 bg-gradient-to-r from-transparent via-[#00E5FF]/75 to-transparent" />
        <p className="font-mono-tech w-full truncate text-xs font-semibold tracking-[0.3em] text-[#38BDF8] uppercase">
          {hero.department}
        </p>
      </div>
    </HeroCardFrame>
  );
}
