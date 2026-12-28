import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gift,
  RotateCcw,
  Shield,
  Sparkles,
} from 'lucide-react';
import type { PresentationSnapshot, RewardRecord } from '@vacif/types';
import { reserveStageReward } from '../../services/api';
import { galacticAudio } from '../../services/audio-manager';
import { SpaceBackdrop } from '../hero-summoning/SpaceBackdrop';
import { calculateMissionGalleryLayout } from '../mission-selection/layout-calculator';
import { ArtifactCard, type ArtifactCardState } from './ArtifactCard';
import { getRarityTheme } from './rarity-styles';

const DRAG_THRESHOLD_PX = 8;
const HUD_CLIP =
  'polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px)';

function makeCommandId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `rwd_cmd_${crypto.randomUUID()}`
    : `rwd_cmd_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface GalacticLootSelectionArenaProps {
  snapshot: PresentationSnapshot;
  onRefresh: () => Promise<void>;
}

/**
 * COSMIC ARTIFACT SELECTION + ARTIFACT LOCK-IN (GALACTIC_LOOT_SELECTION):
 * - Renders all active rewards dynamically from Backend inventory (zero hardcoded rewards)
 * - Adapts layout to 1, 3, 6, 9, 15+ rewards, centers incomplete rows, supports drag/wheel scroll
 * - Two-step Lock-In: Select -> Enlarge/Focus + Dim others -> CONFIRM ARTIFACT / CHANGE SELECTION
 * - Atomic backend reservation with idempotent commandId and clear error recovery
 */
export function GalacticLootSelectionArena({ snapshot, onRefresh }: GalacticLootSelectionArenaProps) {
  const galleryRef = useRef<HTMLDivElement>(null);
  const scrollTrackRef = useRef<HTMLDivElement>(null);
  const pendingCommandIdRef = useRef<string | null>(null);

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1920,
    height: typeof window !== 'undefined' ? window.innerHeight : 1080,
  }));
  const [reducedMotion, setReducedMotion] = useState(false);

  const [lockedRewardId, setLockedRewardId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [transitioningOut, setTransitioningOut] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const dragRef = useRef({ active: false, startX: 0, scrollStart: 0, movedPx: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const rewards = snapshot.availableRewards;

  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onMotion = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onMotion);

    return () => {
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMotion);
    };
  }, []);

  // Clear selection if emergency pause activates or selected reward drops to 0 stock externally
  useEffect(() => {
    if (!lockedRewardId) return;
    const found = rewards.find((r) => r.id === lockedRewardId);
    if (!found || found.availableQuantity <= 0) {
      setLockedRewardId(null);
      pendingCommandIdRef.current = null;
    }
  }, [rewards, lockedRewardId]);

  const layout = useMemo(
    () =>
      calculateMissionGalleryLayout({
        count: rewards.length,
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        headerReservePx: 148,
        footerReservePx: lockedRewardId ? 186 : 112,
      }),
    [rewards.length, viewport.width, viewport.height, lockedRewardId],
  );

  const lockedReward = useMemo(
    () => rewards.find((r) => r.id === lockedRewardId) ?? null,
    [rewards, lockedRewardId],
  );

  const handleSelectCard = useCallback(
    (reward: RewardRecord) => {
      if (dragRef.current.movedPx >= DRAG_THRESHOLD_PX) return;
      if (snapshot.emergencyPaused || confirming || transitioningOut) return;
      if (reward.availableQuantity <= 0) return;

      setConfirmError(null);
      pendingCommandIdRef.current = makeCommandId();
      setLockedRewardId((prev) => (prev === reward.id ? null : reward.id));
      galacticAudio.playCue('transition');
    },
    [snapshot.emergencyPaused, confirming, transitioningOut],
  );

  const handleChangeSelection = useCallback(() => {
    if (confirming || transitioningOut) return;
    setLockedRewardId(null);
    setConfirmError(null);
    pendingCommandIdRef.current = null;
  }, [confirming, transitioningOut]);

  const handleConfirmArtifact = useCallback(async () => {
    if (!lockedReward || snapshot.emergencyPaused || confirming || transitioningOut) return;
    if (lockedReward.availableQuantity <= 0) {
      setConfirmError(`"${lockedReward.name}" đã hết hàng. Vui lòng chọn phần quà khác.`);
      return;
    }

    const commandId = pendingCommandIdRef.current ?? makeCommandId();
    pendingCommandIdRef.current = commandId;
    setConfirming(true);
    setConfirmError(null);

    try {
      await reserveStageReward(snapshot.eventCode, commandId, lockedReward.id);
      galacticAudio.playCue('summon');

      if (!reducedMotion && galleryRef.current) {
        setTransitioningOut(true);
        await gsap.to(galleryRef.current, {
          opacity: 0,
          scale: 0.96,
          duration: 0.35,
          ease: 'power2.in',
        });
      }
      await onRefresh();
    } catch (err) {
      setConfirmError(
        err instanceof Error ? err.message : 'Không thể giữ phần quà này. Vui lòng chọn phần quà khác.',
      );
      pendingCommandIdRef.current = null;
      await onRefresh();
    } finally {
      setConfirming(false);
    }
  }, [lockedReward, snapshot.emergencyPaused, snapshot.eventCode, confirming, transitioningOut, reducedMotion, onRefresh]);

  // Drag / wheel horizontal scrolling for overflow mode
  const updateScrollProgress = useCallback(() => {
    const el = scrollTrackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setScrollProgress(max > 0 ? el.scrollLeft / max : 0);
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (layout.mode !== 'scroll' || !scrollTrackRef.current) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      scrollStart: scrollTrackRef.current.scrollLeft,
      movedPx: 0,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || !scrollTrackRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    dragRef.current.movedPx = Math.max(dragRef.current.movedPx, Math.abs(dx));
    scrollTrackRef.current.scrollLeft = dragRef.current.scrollStart - dx;
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    setIsDragging(false);
    window.setTimeout(() => {
      dragRef.current.movedPx = 0;
    }, 50);
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (layout.mode !== 'scroll' || !scrollTrackRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      scrollTrackRef.current.scrollLeft += e.deltaY;
    }
  };

  const scrollByPage = (dir: -1 | 1) => {
    const el = scrollTrackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(320, el.clientWidth * 0.72), behavior: 'smooth' });
  };

  const lockedTheme = getRarityTheme(lockedReward?.rarity);

  return (
    <div className="relative z-10 flex h-screen w-screen flex-col overflow-hidden bg-[#040712] select-none">
      <SpaceBackdrop animState={lockedReward ? 'HERO_REVEAL' : 'IDLE'} />

      {/* Top Header */}
      <header className="relative z-20 flex flex-col items-center pt-12 pb-3 text-center">
        <div
          className="inline-flex items-center gap-2 px-5 py-1 backdrop-blur-md"
          style={{
            clipPath: HUD_CLIP,
            background: 'rgba(5,10,24,0.78)',
            border: '1px solid rgba(217,70,239,0.45)',
          }}
        >
          <Shield className="h-3.5 w-3.5 text-[#00E5FF]" />
          <span className="font-mono-tech text-[11px] font-semibold tracking-[0.28em] text-[#D946EF] uppercase">
            GALACTIC TREASURE VAULT • {snapshot.activePlayerName ?? 'GALACTIC HERO'}
          </span>
        </div>
        <h1 className="font-display mt-2.5 bg-gradient-to-r from-[#F5F8FF] via-[#E0F7FF] to-[#D946EF] bg-clip-text text-2xl font-black tracking-[0.16em] text-transparent uppercase sm:text-4xl">
          CHỌN VẬT PHẨM VŨ TRỤ
        </h1>
        <p className="font-mono-tech mt-1 text-xs tracking-[0.2em] text-[#94A3B8] uppercase">
          {lockedReward
            ? 'ARTIFACT LOCKED — XÁC NHẬN ĐỂ TRIỆU HỒI PHẦN THƯỞNG'
            : 'CHỌN 1 VẬT PHẨM KHẢ DỤNG ĐỂ MỞ KHÓA'}
        </p>
      </header>

      {/* Error Banner */}
      {confirmError && (
        <div className="relative z-30 mx-auto mb-2 flex max-w-2xl items-center gap-2.5 rounded-sm border border-[#F59E0B]/60 bg-[#F59E0B]/15 px-5 py-2.5 text-sm text-[#FDE68A] backdrop-blur-md">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" />
          <span>{confirmError}</span>
        </div>
      )}

      {/* Gallery Stage */}
      <main ref={galleryRef} className="relative z-20 flex flex-1 items-center justify-center overflow-hidden px-6">
        {rewards.length === 0 ? (
          <div
            className="flex max-w-lg flex-col items-center gap-3 px-10 py-8 text-center backdrop-blur-md"
            style={{
              clipPath: HUD_CLIP,
              background: 'rgba(10,16,32,0.85)',
              border: '1px solid rgba(0,229,255,0.35)',
            }}
          >
            <Gift className="h-10 w-10 text-[#00E5FF]" />
            <h2 className="font-display text-lg font-bold tracking-wider text-[#F5F8FF] uppercase">
              KHO VẬT PHẨM ĐANG TRỐNG
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Chưa có phần quà nào được kích hoạt từ Hệ thống Quản trị.
            </p>
          </div>
        ) : layout.mode === 'scroll' ? (
          <div className="relative flex w-full items-center">
            <button
              type="button"
              onClick={() => scrollByPage(-1)}
              aria-label="Cuộn trái"
              className="z-30 mr-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#00E5FF]/40 bg-[#050711]/85 text-[#00E5FF] transition hover:bg-[#00E5FF]/20"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div
              ref={scrollTrackRef}
              onScroll={updateScrollProgress}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              onWheel={handleWheel}
              className={`flex flex-1 items-center gap-5 overflow-x-auto py-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              {rewards.map((reward) => {
                const state: ArtifactCardState =
                  reward.availableQuantity <= 0
                    ? 'disabled'
                    : lockedRewardId === reward.id
                      ? 'focused'
                      : lockedRewardId
                        ? 'dimmed'
                        : 'default';
                return (
                  <ArtifactCard
                    key={reward.id}
                    reward={reward}
                    state={state}
                    widthPx={layout.cardWidth}
                    heightPx={layout.cardHeight}
                    onSelect={handleSelectCard}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollByPage(1)}
              aria-label="Cuộn phải"
              className="z-30 ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#00E5FF]/40 bg-[#050711]/85 text-[#00E5FF] transition hover:bg-[#00E5FF]/20"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center" style={{ gap: `${layout.gapPx}px` }}>
            {Array.from({ length: layout.rows }).map((_, rowIdx) => {
              const start = rowIdx * layout.columns;
              const rowItems = rewards.slice(start, start + layout.columns);
              return (
                <div
                  key={rowIdx}
                  className="flex items-center justify-center"
                  style={{ gap: `${layout.gapPx}px` }}
                >
                  {rowItems.map((reward) => {
                    const state: ArtifactCardState =
                      reward.availableQuantity <= 0
                        ? 'disabled'
                        : lockedRewardId === reward.id
                          ? 'focused'
                          : lockedRewardId
                            ? 'dimmed'
                            : 'default';
                    return (
                      <ArtifactCard
                        key={reward.id}
                        reward={reward}
                        state={state}
                        widthPx={layout.cardWidth}
                        heightPx={layout.cardHeight}
                        onSelect={handleSelectCard}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Scroll indicator (scroll mode) */}
      {layout.mode === 'scroll' && !lockedReward && (
        <div className="relative z-20 mx-auto mb-3 h-1 w-64 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#00E5FF] to-[#D946EF] transition-all duration-150"
            style={{ width: `${Math.max(18, scrollProgress * 100)}%` }}
          />
        </div>
      )}

      {/* Artifact Lock-In Action Bar */}
      <footer className="relative z-30 flex min-h-[112px] items-center justify-center px-6 pb-6">
        {lockedReward ? (
          <div
            className="flex w-full max-w-4xl flex-wrap items-center justify-between gap-4 px-6 py-4 backdrop-blur-xl"
            style={{
              clipPath: HUD_CLIP,
              background: 'rgba(10,16,32,0.9)',
              border: `1px solid ${lockedTheme.accentHex}80`,
              boxShadow: lockedTheme.glowShadow,
            }}
          >
            <div className="flex flex-col gap-1 text-left">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" style={{ color: lockedTheme.accentHex }} />
                <span className="font-mono-tech text-[11px] font-bold tracking-[0.24em] text-[#00E5FF] uppercase">
                  ARTIFACT LOCK-IN • CÒN {lockedReward.availableQuantity}/{lockedReward.totalQuantity}
                </span>
              </div>
              <h2 className="font-display text-lg font-extrabold tracking-wide text-[#F5F8FF] sm:text-xl">
                {lockedReward.name}
              </h2>
              {lockedReward.description && (
                <p className="line-clamp-2 max-w-xl text-xs text-[#94A3B8]">
                  {lockedReward.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={confirming || transitioningOut}
                onClick={handleChangeSelection}
                className="font-display inline-flex items-center gap-2 rounded-sm border border-white/25 bg-white/5 px-5 py-3 text-xs font-bold tracking-[0.16em] text-[#F5F8FF] uppercase transition hover:bg-white/10 disabled:opacity-45"
              >
                <RotateCcw className="h-4 w-4" />
                CHANGE SELECTION
              </button>
              <button
                type="button"
                disabled={confirming || transitioningOut || snapshot.emergencyPaused}
                onClick={() => void handleConfirmArtifact()}
                className="font-display inline-flex items-center gap-2 rounded-sm border border-[#00E5FF] bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] px-6 py-3 text-xs font-black tracking-[0.18em] text-[#050711] uppercase shadow-[0_0_24px_rgba(0,229,255,0.35)] transition hover:brightness-110 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {confirming ? 'RESERVING...' : 'CONFIRM ARTIFACT'}
              </button>
            </div>
          </div>
        ) : (
          <p className="font-mono-tech text-xs tracking-[0.26em] text-[#94A3B8] uppercase">
            {rewards.length} VẬT PHẨM TRONG KHO • NHẤP VÀO THẺ ĐỂ KHÓA LỰA CHỌN
          </p>
        )}
      </footer>
    </div>
  );
}
