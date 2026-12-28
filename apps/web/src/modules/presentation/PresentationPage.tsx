import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AlertOctagon, Volume2, VolumeX } from 'lucide-react';
import { GalacticLootSelectionArena } from '../../components/galactic-loot/GalacticLootSelectionArena';
import { GalacticRewardRevealArena } from '../../components/galactic-loot/GalacticRewardRevealArena';
import { HeroSelectionArena } from '../../components/hero-summoning/HeroSelectionArena';
import { MissionConfirmedArena } from '../../components/mission-selection/MissionConfirmedArena';
import { MissionSelectionArena } from '../../components/mission-selection/MissionSelectionArena';
import { WelcomeWaitingArena } from '../../components/welcome/WelcomeWaitingArena';
import { GalacticStageCanvas } from '../../components/three/GalacticStageCanvas';
import { CosmicBackground } from '../../components/ui/CosmicBackground';
import { LoadingState } from '../../components/ui/FeedbackStates';
import { usePresentationRealtime } from '../../hooks/useRealtimeConnection';
import { SceneManager } from '../../scenes/SceneManager';
import { galacticAudio } from '../../services/audio-manager';
import { useSystemStore } from '../../stores/useSystemStore';

/**
 * GALACTIC STAGE — Full-Screen 16:9 Presentation with 3D WebGL + Automatic Fallback.
 * Strictly no sidebar, no navbar, no footer, no CRUD or admin controls.
 */
export function PresentationPage() {
  const { eventCode = 'VACIF2026' } = useParams();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';

  usePresentationRealtime(eventCode);

  const { presentation, socketConnected, loading, error, refreshPresentation } = useSystemStore();
  const [muted, setMuted] = useState(true);
  const isEmergencyPaused = presentation?.emergencyPaused === true;
  const currentScene = presentation?.currentScene ?? 'MISSION_INITIALIZATION';
  const isHeroArenaScene =
    currentScene === 'HERO_SUMMONING' || currentScene === 'HERO_ARRIVAL';
  const isMissionSelectionScene = currentScene === 'MISSION_SELECTION';
  const isMissionConfirmedScene = currentScene === 'MISSION_EXECUTION';
  const isLootSelectionScene = currentScene === 'GALACTIC_LOOT_SELECTION';
  const isRewardRevealScene = currentScene === 'REWARD_REVEAL';
  const isWelcomeScene = currentScene === 'MISSION_INITIALIZATION';
  const isFullBleedArena =
    isHeroArenaScene ||
    isMissionSelectionScene ||
    isMissionConfirmedScene ||
    isLootSelectionScene ||
    isRewardRevealScene ||
    isWelcomeScene;

  // Keep the Welcome overlay mounted briefly after the Admin advances the scene so it can fade out.
  const [welcomeLeaving, setWelcomeLeaving] = useState(false);
  const prevSceneRef = useRef(currentScene);
  useEffect(() => {
    const prev = prevSceneRef.current;
    prevSceneRef.current = currentScene;
    if (prev !== 'MISSION_INITIALIZATION' || currentScene === 'MISSION_INITIALIZATION') {
      return undefined;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setWelcomeLeaving(true);
    const timer = window.setTimeout(() => setWelcomeLeaving(false), reduced ? 160 : 760);
    return () => window.clearTimeout(timer);
  }, [currentScene]);

  useEffect(() => {
    if (isEmergencyPaused) {
      galacticAudio.playCue('alert');
    } else if (presentation) {
      galacticAudio.playCue('transition');
    }
  }, [currentScene, isEmergencyPaused, presentation]);

  const toggleAudio = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    galacticAudio.setMuted(nextMuted);
  };

  return (
    <CosmicBackground
      showStarfield
      showOrbitalGrid={false}
      showNebula
      className="h-screen w-screen overflow-hidden select-none"
    >
      {/* Phase 6 Three.js 3D Cosmic Environment (only 1 WebGL context at a time) */}
      {!isPreview && !isFullBleedArena && (
        <GalacticStageCanvas
          scene={currentScene}
          paused={isEmergencyPaused}
          quality="MEDIUM"
        />
      )}

      {/* Welcome / Waiting scene (data-driven; fades out when Admin advances the scene) */}
      {(isWelcomeScene || welcomeLeaving) && (
        <WelcomeWaitingArena
          snapshot={presentation}
          socketConnected={socketConnected}
          muted={muted}
          onToggleAudio={toggleAudio}
          isPreview={isPreview}
          leaving={!isWelcomeScene}
        />
      )}

      {/* Redesigned Galactic Hero Selection Arena for HERO_SUMMONING & HERO_ARRIVAL */}
      {presentation && isHeroArenaScene && (
        <HeroSelectionArena snapshot={presentation} isPreview={isPreview} />
      )}

      {/* AAA Galactic Mission Selection Arena for MISSION_SELECTION */}
      {presentation && isMissionSelectionScene && (
        <MissionSelectionArena
          snapshot={presentation}
          onRefresh={() => refreshPresentation(eventCode)}
        />
      )}

      {/* AAA Mission Confirmed / Execution Briefing Arena for MISSION_EXECUTION */}
      {presentation && isMissionConfirmedScene && (
        <MissionConfirmedArena snapshot={presentation} />
      )}

      {/* AAA Galactic Loot Selection & Lock-In Arena for GALACTIC_LOOT_SELECTION */}
      {presentation && isLootSelectionScene && (
        <GalacticLootSelectionArena
          snapshot={presentation}
          onRefresh={() => refreshPresentation(eventCode)}
        />
      )}

      {/* AAA Galactic Reward Reveal & Confirmation Arena for REWARD_REVEAL */}
      {presentation && isRewardRevealScene && (
        <GalacticRewardRevealArena snapshot={presentation} />
      )}

      <div
        className={`relative z-20 flex h-screen w-screen flex-col justify-between p-6 sm:p-10 ${
          isEmergencyPaused ? 'pointer-events-none' : ''
        } ${isFullBleedArena ? 'pointer-events-none' : ''}`}
      >
        {/* PERSISTENT SUBTLE COSMIC HUD (Top) */}
        <header
          className={`flex items-center justify-between ${isWelcomeScene ? 'invisible' : ''}`}
        >
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#00E5FF] shadow-[0_0_12px_#00E5FF]" />
            <span className="font-display text-xs font-bold tracking-[0.26em] text-[#F5F8FF]/90 uppercase sm:text-sm">
              {presentation?.eventName ?? 'VACIF GALAXY HEROES 2026'}
            </span>
          </div>

          <div className="font-mono-tech flex items-center gap-3 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
            <span>{currentScene}</span>
            {!isPreview && (
              <button
                type="button"
                onClick={toggleAudio}
                title={muted ? 'Enable stage audio' : 'Mute stage audio'}
                className="pointer-events-auto rounded-sm border border-[#00E5FF]/25 bg-[#050711]/60 p-1.5 text-[#00E5FF] transition hover:bg-[#00E5FF]/15"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            )}
            <span
              title={socketConnected ? 'Realtime connected' : 'Reconnecting'}
              className={`h-2 w-2 rounded-full ${
                socketConnected
                  ? 'bg-[#22C55E] shadow-[0_0_8px_#22C55E]'
                  : 'animate-pulse bg-[#F59E0B]'
              }`}
            />
          </div>
        </header>

        {/* CENTRAL STAGE VIEWPORT — 13-SCENE MANAGER (Full-bleed Arenas render above) */}
        {!isFullBleedArena && (
          <main className="relative flex flex-1 flex-col items-center justify-center text-center">
            {loading && !presentation ? (
              <LoadingState message="Initializing Galactic Stage..." />
            ) : error && !presentation ? (
              <div className="galactic-panel corner-cut max-w-lg px-8 py-6">
                <p className="font-display text-sm tracking-[0.2em] text-[#F59E0B] uppercase">
                  Signal Interrupted
                </p>
                <p className="mt-2 text-sm text-[#94A3B8]">
                  Awaiting connection to Galactic Command Backend. Auto-reconnecting...
                </p>
              </div>
            ) : presentation ? (
              <SceneManager
                snapshot={presentation}
                onRefresh={() => refreshPresentation(eventCode)}
              />
            ) : null}
          </main>
        )}

        {!isFullBleedArena && (
          <div className="flex items-center justify-center">
            <div className="h-px w-48 bg-gradient-to-r from-transparent via-[#00E5FF]/40 to-transparent" />
          </div>
        )}
      </div>

      {/* RULE 1: EMERGENCY PAUSE OVERLAY (Preserves underlying scene & hero state) */}
      {isEmergencyPaused && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Emergency Pause Active"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050711]/82 px-6 text-center backdrop-blur-md"
        >
          <div className="galactic-panel-accent corner-cut flex max-w-2xl flex-col items-center gap-4 border-[#EF4444]/60 px-10 py-9 shadow-[0_0_48px_rgba(239,68,68,0.22)]">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#EF4444]/60 bg-[#EF4444]/15 text-[#EF4444]">
              <AlertOctagon className="h-8 w-8" />
            </div>
            <p className="font-mono-tech text-xs tracking-[0.3em] text-[#F59E0B] uppercase">
              GALACTIC COMMAND HOLD
            </p>
            <h2 className="font-display text-3xl font-black tracking-[0.16em] text-[#F5F8FF] uppercase sm:text-4xl">
              EMERGENCY PAUSE
            </h2>
            <p className="max-w-lg text-sm text-[#94A3B8]">
              {presentation?.emergencyPauseReason ??
                'Program temporarily paused by Galactic Command. All stage progress, hero session, and reward reservations are safely preserved.'}
            </p>
            <div className="font-mono-tech mt-2 rounded-sm border border-[#00E5FF]/25 bg-[#050711]/80 px-4 py-2 text-xs tracking-widest text-[#00E5FF] uppercase">
              PRESERVED SCENE: {currentScene}
            </div>
          </div>
        </div>
      )}
    </CosmicBackground>
  );
}
