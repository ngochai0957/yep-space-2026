import { Component, useCallback, useMemo, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import type { PresentationSnapshot } from '@vacif/types';
import { CentralEnergyPlatform, type ArenaAnimState } from './CentralEnergyPlatform';
import { CinematicLighting } from './CinematicLighting';
import { GalacticBackground } from './GalacticBackground';
import { HeroRevealSequence } from './HeroRevealSequence';
import { HeroSelectionCarousel } from './HeroSelectionCarousel';
import { SpaceBackdrop } from './SpaceBackdrop';
import { SummoningAnimation } from './SummoningAnimation';
import { SummoningHUD } from './SummoningHUD';

class CanvasErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; fallback?: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) return this.props.fallback ?? null;
    return this.props.children;
  }
}

export interface HeroSelectionArenaProps {
  snapshot: PresentationSnapshot;
  isPreview?: boolean;
}

/**
 * AAA Galactic Hero Selection Arena (1920x1080):
 * - High-resolution cinematic space backdrop texture (galaxy, spiral nebula, textured planet)
 * - Subtle R3F 3D cosmic dust & localized atmospheric backlight (no giant platform/rings)
 * - Perspective-based 3D character carousel with realistic human portraits
 * - GSAP automatic backend-driven spin -> slowdown -> reveal -> arrival
 */
export function HeroSelectionArena({ snapshot, isPreview = false }: HeroSelectionArenaProps) {
  const [orbitPosition, setOrbitPosition] = useState(0);
  const [animState, setAnimState] = useState<ArenaAnimState>(
    snapshot.currentScene === 'HERO_ARRIVAL' ? 'HERO_ARRIVAL' : 'IDLE',
  );
  const [progress, setProgress] = useState(snapshot.currentScene === 'HERO_ARRIVAL' ? 100 : 0);

  const cards = useMemo(() => {
    const list = [...(snapshot.eligibleParticipants ?? [])];
    if (
      snapshot.activePlayerId &&
      snapshot.activePlayerName &&
      !list.some((h) => h.id === snapshot.activePlayerId)
    ) {
      list.unshift({
        id: snapshot.activePlayerId,
        employeeCode: snapshot.activePlayerEmployeeCode ?? 'HERO',
        fullName: snapshot.activePlayerName,
        department: snapshot.activePlayerDepartment ?? 'VACIF',
        avatarUrl: snapshot.activePlayerAvatarUrl ?? null,
        avatarAssetId: snapshot.activePlayerAvatarAssetId ?? null,
      });
    }
    return list;
  }, [
    snapshot.eligibleParticipants,
    snapshot.activePlayerId,
    snapshot.activePlayerName,
    snapshot.activePlayerEmployeeCode,
    snapshot.activePlayerDepartment,
    snapshot.activePlayerAvatarUrl,
    snapshot.activePlayerAvatarAssetId,
  ]);

  const handleOrbitChange = useCallback((pos: number) => setOrbitPosition(pos), []);
  const handleStateChange = useCallback((next: ArenaAnimState) => setAnimState(next), []);
  const handleProgressChange = useCallback((val: number) => setProgress(val), []);

  return (
    <div className="fixed inset-0 z-10 h-screen w-screen overflow-hidden select-none">
      {/* Layer 0: High-Resolution AAA Cinematic Space Environment */}
      <SpaceBackdrop animState={animState} />

      {/* Layer 1: Subtle 3D Cosmic Dust & Localized Backlight (No Giant Platform / No Primitive Planet) */}
      {!isPreview && (
        <CanvasErrorBoundary>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
            <Canvas
              camera={{ position: [0, 0, 12], fov: 46 }}
              dpr={[1, 1.5]}
              gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            >
              <CinematicLighting animState={animState} paused={snapshot.emergencyPaused} />
              <GalacticBackground paused={snapshot.emergencyPaused} />
              <CentralEnergyPlatform animState={animState} paused={snapshot.emergencyPaused} />
            </Canvas>
          </div>
        </CanvasErrorBoundary>
      )}

      {/* GSAP Automatic Random & Slowdown Timeline Controller */}
      <SummoningAnimation
        scene={snapshot.currentScene}
        cards={cards}
        targetHeroId={snapshot.activePlayerId}
        activeSessionId={snapshot.activePlayerSessionId}
        paused={snapshot.emergencyPaused}
        onOrbitChange={handleOrbitChange}
        onStateChange={handleStateChange}
        onProgressChange={handleProgressChange}
      />

      {/* Layer 2: Dominant Curved 3D Character Selection Carousel */}
      <div className="relative z-20 flex h-full w-full items-center justify-center pb-6">
        <HeroSelectionCarousel
          cards={cards}
          orbitPosition={orbitPosition}
          animState={animState}
          avatarCatalog={snapshot.heroAvatars}
        />
      </div>

      {/* Layer 3: Controlled Scanner, Light Burst & Hero Introduction Tag */}
      <HeroRevealSequence animState={animState} />

      {/* Layer 4: Minimal Event HUD */}
      <SummoningHUD
        animState={animState}
        progress={progress}
        totalParticipants={snapshot.totalParticipantsCount || cards.length}
        eligibleCount={snapshot.eligibleParticipants?.length ?? cards.length}
      />
    </div>
  );
}
