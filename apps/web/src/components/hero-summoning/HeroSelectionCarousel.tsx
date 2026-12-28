import type { HeroAvatarAssetRecord, StageHeroCardSummary } from '@vacif/types';
import type { ArenaAnimState } from './CentralEnergyPlatform';
import { HeroCharacterCard } from './HeroCharacterCard';

export interface HeroSelectionCarouselProps {
  cards: StageHeroCardSummary[];
  orbitPosition: number;
  animState: ArenaAnimState;
  avatarCatalog?: readonly HeroAvatarAssetRecord[];
}

/**
 * AAA Perspective Character Selection Carousel (1920x1080):
 * - Center card: ~420px x 620px (visually dominant focal point)
 * - Adjacent cards (+/-1): ~300px wide, angled smoothly inward along a curved arc
 * - Outer cards (+/-2, +/-3): progressively smaller, deeper Z, softer atmospheric fade
 * - Shows 5-7 cards simultaneously with ZERO overlapping player names
 */
export function HeroSelectionCarousel({
  cards,
  orbitPosition,
  animState,
  avatarCatalog,
}: HeroSelectionCarouselProps) {
  if (cards.length === 0) {
    return (
      <div className="galactic-panel corner-cut px-10 py-8 text-center">
        <p className="font-display text-lg font-bold tracking-widest text-[#00E5FF] uppercase">
          KHÔNG CÒN NGƯỜI CHƠI ĐỦ ĐIỀU KIỆN
        </p>
      </div>
    );
  }

  const total = cards.length;
  const maxOffset = Math.min(3, Math.floor((total - 1) / 2));
  const isRevealed = animState === 'HERO_REVEAL' || animState === 'HERO_ARRIVAL';
  const isFastSpin = animState === 'SUMMONING';

  return (
    <div
      className="relative flex h-[660px] w-full items-center justify-center"
      style={{ perspective: '1900px', transformStyle: 'preserve-3d' }}
    >
      {cards.map((hero, index) => {
        let diff = (((index - orbitPosition) % total) + total) % total;
        if (diff > total / 2) diff -= total;

        const absDiff = Math.abs(diff);
        if (absDiff > maxOffset + 0.55) return null;

        const isCenter = absDiff < 0.35;
        const isHighlighted = isCenter && isRevealed;

        // Smooth curved perspective spacing tailored for 400x590 base card at 1920x1080
        // diff=0 -> 0px | diff=1 -> ~380px | diff=2 -> ~675px | diff=3 -> ~895px
        const sign = Math.sign(diff);
        const translateX =
          sign * (absDiff * 412 - Math.pow(absDiff, 1.72) * 34);

        const translateY = Math.pow(absDiff, 1.45) * 16 + (isHighlighted ? -8 : 0);

        // Push surrounding roster further back on HERO_REVEAL / HERO_ARRIVAL
        const revealRecedeZ = !isCenter && isRevealed ? -95 : 0;
        const translateZ = isHighlighted
          ? 90
          : isCenter
            ? 45
            : -Math.pow(absDiff, 1.35) * 145 + revealRecedeZ;

        const rotateY = -diff * 19;

        // Exact proportions:
        // Center: 1.05x (420x620px) | Reveal: 1.08x (~432x637px)
        // Adjacent (+/-1): ~0.75x (300px wide)
        // Outer (+/-2): ~0.58x (232px wide) | Far (+/-3): ~0.44x (176px wide)
        const scale = isHighlighted
          ? 1.08
          : isCenter
            ? 1.05
            : Math.max(0.42, 0.91 - absDiff * 0.16);

        const baseOpacity = isCenter ? 1 : Math.max(0.28, 0.95 - absDiff * 0.21);
        const opacity = !isCenter && isRevealed ? baseOpacity * 0.52 : baseOpacity;

        const depthBlurPx = isCenter
          ? isFastSpin
            ? 1.2
            : 0
          : Math.min(3.0, Math.max(0, (absDiff - 0.6) * 0.95) + (isFastSpin ? 1.4 : 0));

        const zIndex = Math.round(60 - absDiff * 12);

        return (
          <div
            key={hero.id}
            className="absolute will-change-transform"
            style={{
              zIndex,
              opacity,
              filter: depthBlurPx > 0.15 ? `blur(${depthBlurPx.toFixed(1)}px)` : undefined,
              transform: `translate3d(${translateX}px, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
              transition: isRevealed
                ? 'opacity 0.6s ease, filter 0.5s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)'
                : undefined,
            }}
          >
            <HeroCharacterCard
              hero={hero}
              index={index}
              isCenter={isCenter}
              isHighlighted={isHighlighted}
              avatarCatalog={avatarCatalog}
            />
          </div>
        );
      })}
    </div>
  );
}
