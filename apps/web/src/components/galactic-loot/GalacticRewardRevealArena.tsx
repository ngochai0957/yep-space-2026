import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Award,
  CheckCircle2,
  Gift,
  Lock,
  PackageCheck,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';
import type { PresentationSnapshot } from '@vacif/types';
import { galacticAudio } from '../../services/audio-manager';
import { SpaceBackdrop } from '../hero-summoning/SpaceBackdrop';
import { getRarityTheme } from './rarity-styles';

type RevealVisualPhase = 'CAPSULE_LOCKED' | 'TRANSITION' | 'SUMMONING' | 'REVEAL' | 'ACQUIRED' | 'AWARDED';

const HUD_CLIP =
  'polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px), 0 16px)';

export interface GalacticRewardRevealArenaProps {
  snapshot: PresentationSnapshot;
}

/**
 * GALACTIC REVEAL + REWARD CONFIRMATION (REWARD_REVEAL):
 * Respects exact Backend lifecycle:
 * - RESERVED -> Capsule Locked, waiting for Admin to trigger reveal
 * - REVEALED -> Multi-stage GSAP cinematic reveal (Phase A->B->C->D), ends at ARTIFACT ACQUIRED (status REVEALED, never auto-AWARDED)
 * - AWARDED  -> Final Reward Confirmation card with image, name, description, optional rewardCode & deliveryInstructions
 */
export function GalacticRewardRevealArena({ snapshot }: GalacticRewardRevealArenaProps) {
  const status = snapshot.activeRewardStatus ?? 'RESERVED';
  const reward = snapshot.activeReward ?? null;
  const rewardName = reward?.name ?? snapshot.activeRewardName ?? 'COSMIC ARTIFACT';
  const rewardDescription = reward?.description ?? '';
  const theme = getRarityTheme(reward?.rarity);

  const [imgError, setImgError] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [phase, setPhase] = useState<RevealVisualPhase>(() => {
    if (status === 'AWARDED') return 'AWARDED';
    if (status === 'REVEALED') return 'ACQUIRED';
    return 'CAPSULE_LOCKED';
  });

  const prevStatusRef = useRef(status);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const capsuleRef = useRef<HTMLDivElement>(null);
  const beamRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setImgError(false);
  }, [reward?.imageUrl]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Pause/resume GSAP timeline immediately on Admin Emergency Pause
  useEffect(() => {
    if (!timelineRef.current) return;
    if (snapshot.emergencyPaused) {
      timelineRef.current.pause();
    } else {
      timelineRef.current.resume();
    }
  }, [snapshot.emergencyPaused]);

  // Drive phase from authoritative Backend status transitions
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;

    if (status === 'RESERVED') {
      timelineRef.current?.kill();
      setPhase('CAPSULE_LOCKED');
      return;
    }

    if (status === 'AWARDED') {
      timelineRef.current?.kill();
      setPhase('AWARDED');
      galacticAudio.playCue('reward');
      return;
    }

    // status === 'REVEALED'
    if (prev !== 'RESERVED' || reducedMotion) {
      // Page refresh / reconnect while already REVEALED, or reduced-motion: land cleanly on ACQUIRED
      setPhase('ACQUIRED');
      return;
    }

    // Full 4-stage GSAP cinematic reveal on RESERVED -> REVEALED
    const totalSec = Math.max(2.2, Math.min(8, (reward?.revealDurationMs ?? 3600) / 1000));
    const phaseASec = totalSec * 0.22;
    const phaseBSec = totalSec * 0.34;
    const phaseCSec = totalSec * 0.44;

    timelineRef.current?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        setPhase('ACQUIRED');
      },
    });
    timelineRef.current = tl;

    setPhase('TRANSITION');
    galacticAudio.playCue('summon');

    if (capsuleRef.current) {
      tl.to(capsuleRef.current, {
        scale: 0.72,
        opacity: 0,
        duration: phaseASec,
        ease: 'power2.in',
      });
    }

    tl.call(() => setPhase('SUMMONING'));
    if (beamRef.current) {
      tl.fromTo(
        beamRef.current,
        { opacity: 0, scaleY: 0.2 },
        { opacity: 1, scaleY: 1, duration: phaseBSec * 0.65, ease: 'power2.out' },
      );
    }
    if (cardRef.current) {
      tl.fromTo(
        cardRef.current,
        { opacity: 0, scale: 0.65, y: 24 },
        { opacity: 1, scale: 1, y: 0, duration: phaseBSec, ease: 'back.out(1.4)' },
        '<0.15',
      );
    }

    tl.call(() => {
      setPhase('REVEAL');
      galacticAudio.playRevealSound(reward?.revealSound);
    });
    if (burstRef.current) {
      tl.fromTo(
        burstRef.current,
        { opacity: 0, scale: 0.4 },
        { opacity: 0.9, scale: 1.5, duration: phaseCSec * 0.55, ease: 'power2.out' },
      ).to(burstRef.current, { opacity: 0, duration: phaseCSec * 0.45 });
    }
    if (titleRef.current) {
      tl.fromTo(
        titleRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: phaseCSec * 0.6, ease: 'power3.out' },
        '<',
      );
    }

    return () => {
      tl.kill();
    };
  }, [status, reducedMotion, reward?.revealDurationMs, reward?.revealSound]);

  const showImage = Boolean(reward?.imageUrl) && !imgError;

  return (
    <div
      ref={containerRef}
      className="relative z-10 flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#040712] px-6 select-none"
    >
      <SpaceBackdrop animState={phase === 'CAPSULE_LOCKED' ? 'IDLE' : 'HERO_REVEAL'} />

      {/* Controlled Cyan-Purple Energy Stream (Phase B+) */}
      <div
        ref={beamRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-1/2 z-10 w-[340px] -translate-x-1/2 transition-opacity duration-500 ${
          phase === 'CAPSULE_LOCKED' ? 'opacity-0' : 'opacity-60'
        }`}
        style={{
          background: `linear-gradient(180deg, transparent 0%, ${theme.accentHex}28 35%, rgba(139,92,246,0.22) 65%, transparent 100%)`,
          filter: 'blur(26px)',
        }}
      />

      {/* Cinematic Energy Burst (Phase C) */}
      <div
        ref={burstRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 z-10 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0"
        style={{
          background: `radial-gradient(circle, ${theme.accentHex}66 0%, rgba(217,70,239,0.28) 42%, transparent 72%)`,
          filter: 'blur(18px)',
        }}
      />

      {/* STATE 1: CAPSULE LOCKED (status === 'RESERVED') */}
      {phase === 'CAPSULE_LOCKED' && (
        <div
          ref={capsuleRef}
          className="relative z-20 flex w-full max-w-2xl flex-col items-center gap-5 px-10 py-10 text-center backdrop-blur-xl"
          style={{
            clipPath: HUD_CLIP,
            background: 'rgba(10,16,32,0.88)',
            border: `1px solid ${theme.accentHex}70`,
            boxShadow: theme.glowShadow,
          }}
        >
          <div
            className="flex h-20 w-20 items-center justify-center rounded-full border bg-[#050711]/90"
            style={{ borderColor: `${theme.accentHex}80`, color: theme.accentHex }}
          >
            <Lock className="h-9 w-9" />
          </div>
          <span className="font-mono-tech text-xs font-bold tracking-[0.32em] text-[#D946EF] uppercase">
            CAPSULE LOCKED • PREPARING REVEAL
          </span>
          <h2 className="font-display text-3xl font-black tracking-[0.12em] text-[#F5F8FF] uppercase sm:text-4xl">
            {rewardName}
          </h2>
          <p className="font-mono-tech text-xs tracking-[0.22em] text-[#94A3B8] uppercase">
            HERO: {snapshot.activePlayerName ?? 'GALACTIC HERO'} • STATUS: RESERVED
          </p>
        </div>
      )}

      {/* STATE 2 & 3: REVEAL / ARTIFACT ACQUIRED / REWARD CONFIRMATION */}
      {phase !== 'CAPSULE_LOCKED' && (
        <div
          ref={cardRef}
          className="relative z-20 flex w-full max-w-3xl flex-col items-center gap-5 px-10 py-9 text-center backdrop-blur-xl"
          style={{
            clipPath: HUD_CLIP,
            background: 'rgba(10,16,32,0.9)',
            border: `1px solid ${phase === 'AWARDED' ? 'rgba(34,197,94,0.75)' : `${theme.accentHex}85`}`,
            boxShadow:
              phase === 'AWARDED'
                ? '0 0 44px rgba(34, 197, 94, 0.25)'
                : theme.glowShadow,
          }}
        >
          {/* Status Header */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {reward?.rarity && (
              <span
                className={`font-mono-tech inline-flex items-center gap-1.5 rounded-xs border px-3 py-1 text-[11px] font-bold tracking-[0.22em] uppercase ${theme.badgeClass}`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {theme.label}
              </span>
            )}
            <span
              className={`font-mono-tech inline-flex items-center gap-1.5 rounded-xs border px-3 py-1 text-[11px] font-bold tracking-[0.22em] uppercase ${
                phase === 'AWARDED'
                  ? 'border-[#22C55E]/60 bg-[#22C55E]/15 text-[#86EFAC]'
                  : 'border-[#00E5FF]/55 bg-[#00E5FF]/12 text-[#00E5FF]'
              }`}
            >
              {phase === 'AWARDED' ? (
                <>
                  <PackageCheck className="h-3.5 w-3.5" />
                  ĐÃ XÁC NHẬN TRAO QUÀ (AWARDED)
                </>
              ) : (
                <>
                  <Award className="h-3.5 w-3.5" />
                  ARTIFACT ACQUIRED • STATUS: REVEALED
                </>
              )}
            </span>
          </div>

          {/* Configured Reward Image / Asset */}
          <div className="relative flex h-52 w-full max-w-md items-center justify-center overflow-hidden rounded-sm border border-white/12 bg-[#050711]/90 p-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-50"
              style={{
                background: `radial-gradient(circle at 50% 50%, ${theme.accentHex}30, transparent 70%)`,
              }}
            />
            {showImage ? (
              <img
                src={reward!.imageUrl!}
                alt={rewardName}
                onError={() => setImgError(true)}
                className="relative z-10 max-h-full max-w-full object-contain"
              />
            ) : (
              <div
                className="relative z-10 flex h-24 w-24 items-center justify-center rounded-full border bg-[#0A1020]"
                style={{ borderColor: `${theme.accentHex}70`, color: theme.accentHex }}
              >
                <Gift className="h-12 w-12" />
              </div>
            )}
          </div>

          {/* Animated Title & Description */}
          <div ref={titleRef} className="flex flex-col items-center gap-2">
            {phase === 'ACQUIRED' && (
              <p className="font-mono-tech text-xs font-bold tracking-[0.28em] text-[#00E5FF] uppercase">
                BẠN ĐÃ NHẬN ĐƯỢC PHẦN THƯỞNG
              </p>
            )}
            {phase === 'AWARDED' && (
              <p className="font-mono-tech inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.28em] text-[#22C55E] uppercase">
                <CheckCircle2 className="h-4 w-4" />
                PHẦN THƯỞNG ĐÃ ĐƯỢC TRAO THÀNH CÔNG
              </p>
            )}
            <h2 className="font-display text-3xl font-black tracking-[0.1em] text-[#F5F8FF] uppercase sm:text-5xl">
              {rewardName}
            </h2>
            {rewardDescription && (
              <p className="max-w-xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                {rewardDescription}
              </p>
            )}
          </div>

          {/* Optional Configured Metadata (only shown if configured; zero fake points) */}
          {(reward?.rewardCode || reward?.deliveryInstructions) && (
            <div className="grid w-full max-w-xl gap-3 text-left sm:grid-cols-2">
              {reward.rewardCode && (
                <div className="rounded-sm border border-[#00E5FF]/30 bg-[#050711]/85 px-4 py-3">
                  <span className="font-mono-tech inline-flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-[#94A3B8] uppercase">
                    <Tag className="h-3 w-3 text-[#00E5FF]" /> MÃ PHẦN THƯỞNG
                  </span>
                  <p className="font-mono-tech mt-1 text-sm font-bold text-[#00E5FF]">
                    {reward.rewardCode}
                  </p>
                </div>
              )}
              {reward.deliveryInstructions && (
                <div className="rounded-sm border border-[#D946EF]/30 bg-[#050711]/85 px-4 py-3 sm:col-span-1">
                  <span className="font-mono-tech inline-flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-[#94A3B8] uppercase">
                    <Truck className="h-3 w-3 text-[#D946EF]" /> HƯỚNG DẪN NHẬN QUÀ
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-[#E2E8F0]">
                    {reward.deliveryInstructions}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Footer Hero & Continuation Status */}
          <div className="font-mono-tech flex flex-wrap items-center justify-center gap-3 border-t border-white/10 pt-3 text-xs tracking-[0.2em] text-[#94A3B8] uppercase">
            <span>HERO: {snapshot.activePlayerName ?? 'GALACTIC HERO'}</span>
            <span>•</span>
            <span>
              {phase === 'AWARDED'
                ? 'CHỜ BAN TỔ CHỨC CHUYỂN BƯỚC TIẾP THEO'
                : 'CHỜ BAN TỔ CHỨC XÁC NHẬN ĐÃ TRAO QUÀ'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
