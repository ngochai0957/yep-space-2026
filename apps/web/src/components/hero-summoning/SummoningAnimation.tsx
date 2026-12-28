import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import type { SceneCode, StageHeroCardSummary } from '@vacif/types';
import { galacticAudio } from '../../services/audio-manager';
import type { ArenaAnimState } from './CentralEnergyPlatform';

export interface SummoningAnimationProps {
  scene: SceneCode;
  cards: StageHeroCardSummary[];
  targetHeroId: string | null;
  activeSessionId: string | null;
  paused: boolean;
  onOrbitChange: (position: number) => void;
  onStateChange: (state: ArenaAnimState) => void;
  onProgressChange: (progress: number) => void;
}

/**
 * GSAP Master Timeline for Automatic Backend-Driven Hero Summoning:
 * IDLE -> SUMMONING -> SLOWDOWN -> HERO_REVEAL -> HERO_ARRIVAL.
 * Purely visual playback of the Backend-persisted winner; never re-rolls on reconnect.
 */
export function SummoningAnimation({
  scene,
  cards,
  targetHeroId,
  activeSessionId,
  paused,
  onOrbitChange,
  onStateChange,
  onProgressChange,
}: SummoningAnimationProps) {
  const orbitRef = useRef({ value: 0, progress: 0 });
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const sawIdleRef = useRef(scene === 'HERO_SUMMONING');
  const animatedSessionRef = useRef<string | null>(null);

  useEffect(() => {
    if (paused) {
      timelineRef.current?.pause();
    } else {
      timelineRef.current?.resume();
    }
  }, [paused]);

  useEffect(() => {
    const total = cards.length;
    if (total === 0) return;

    // IDLE State in HERO_SUMMONING: poised, calm AAA character selection stance
    if (scene === 'HERO_SUMMONING') {
      sawIdleRef.current = true;
      timelineRef.current?.kill();
      timelineRef.current = null;
      orbitRef.current.progress = 0;
      onOrbitChange(Math.round(orbitRef.current.value) % total);
      onProgressChange(0);
      onStateChange('IDLE');
      return;
    }

    if (scene === 'HERO_ARRIVAL' && targetHeroId) {
      const winnerIdx = cards.findIndex((c) => c.id === targetHeroId);
      if (winnerIdx === -1) return;

      // Reconnect or already animated this exact persisted session -> restore HERO_ARRIVAL immediately
      if (
        animatedSessionRef.current === activeSessionId ||
        (!sawIdleRef.current && animatedSessionRef.current === null)
      ) {
        timelineRef.current?.kill();
        orbitRef.current.value = winnerIdx;
        orbitRef.current.progress = 100;
        onOrbitChange(winnerIdx);
        onProgressChange(100);
        onStateChange('HERO_ARRIVAL');
        animatedSessionRef.current = activeSessionId;
        return;
      }

      // Live transition from HERO_SUMMONING -> automatic spin -> slowdown -> reveal -> arrival
      animatedSessionRef.current = activeSessionId;
      timelineRef.current?.kill();

      const startPos = orbitRef.current.value;
      const currentMod = ((startPos % total) + total) % total;
      const deltaToWinner = ((winnerIdx - currentMod) + total) % total;
      const fullSpins = Math.max(3, Math.ceil(16 / Math.max(1, total)));
      const finalTarget = startPos + fullSpins * total + deltaToWinner;

      orbitRef.current.progress = 0;
      onProgressChange(0);
      onStateChange('SUMMONING');

      const tl = gsap.timeline({ paused });
      timelineRef.current = tl;

      tl.to(
        orbitRef.current,
        {
          value: finalTarget,
          duration: 4.2,
          ease: 'power4.out',
          onUpdate: () => onOrbitChange(orbitRef.current.value),
        },
        0,
      );

      tl.to(
        orbitRef.current,
        {
          progress: 100,
          duration: 4.2,
          ease: 'power2.out',
          onUpdate: () => {
            const p = Math.round(orbitRef.current.progress);
            onProgressChange(p);
            if (p >= 52 && p < 100) {
              onStateChange('SLOWDOWN');
            }
          },
        },
        0,
      );

      // HERO_REVEAL burst
      tl.call(() => {
        onOrbitChange(winnerIdx);
        onProgressChange(100);
        onStateChange('HERO_REVEAL');
        galacticAudio.playCue('summon');
      });

      // Settle cleanly into HERO_ARRIVAL waiting for Admin Continue
      tl.to({}, { duration: 0.9 });
      tl.call(() => {
        onStateChange('HERO_ARRIVAL');
      });

      return () => {
        tl.kill();
      };
    }
  }, [
    scene,
    cards,
    targetHeroId,
    activeSessionId,
    paused,
    onOrbitChange,
    onStateChange,
    onProgressChange,
  ]);

  return null;
}
