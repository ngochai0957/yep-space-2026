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
  Lock,
  RotateCcw,
  Shield,
} from 'lucide-react';
import type { ChallengeRecord, PresentationSnapshot } from '@vacif/types';
import { selectStageChallenge } from '../../services/api';
import { galacticAudio } from '../../services/audio-manager';
import { SpaceBackdrop } from '../hero-summoning/SpaceBackdrop';
import { calculateMissionGalleryLayout } from './layout-calculator';
import { MissionCard, type MissionCardVisualState } from './MissionCard';

const DRAG_THRESHOLD_PX = 8;

export interface MissionSelectionArenaProps {
  snapshot: PresentationSnapshot;
  onRefresh: () => Promise<void>;
}

/**
 * MISSION GALLERY 2.0 — Dynamic Cyberpunk Collectible Card Experience (1920x1080):
 * - Dynamic auto-layout calculated from actual viewport width/height & 2:3 card ratio
 * - Centers incomplete rows; switches to draggable/swipeable/wheel-scrollable gallery on overflow
 * - Strict 2-step Preview -> Confirm workflow (never locks on single card click!)
 * - Idempotent confirmation command, error/retry retention, keyboard fallback & reduced-motion support
 */
export function MissionSelectionArena({ snapshot, onRefresh }: MissionSelectionArenaProps) {
  const galleryRef = useRef<HTMLDivElement>(null);
  const scrollTrackRef = useRef<HTMLDivElement>(null);

  // Viewport measurement for true dynamic auto-layout
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1920,
    height: typeof window !== 'undefined' ? window.innerHeight : 1080,
  }));
  const [reducedMotion, setReducedMotion] = useState(false);

  // Two-step workflow state: local preview -> backend confirmation
  const [previewMissionId, setPreviewMissionId] = useState<string | null>(null);
  const [confirmedMission, setConfirmedMission] = useState<ChallengeRecord | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  // Drag-to-scroll & scroll progress state (overflow mode)
  const dragRef = useRef({ active: false, startX: 0, scrollStart: 0, movedPx: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);

  const missions = snapshot.availableChallenges;

  // Listen to viewport resize & prefers-reduced-motion
  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onMotionChange);

    return () => {
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMotionChange);
    };
  }, []);

  const layout = useMemo(
    () =>
      calculateMissionGalleryLayout({
        count: missions.length,
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        headerReservePx: 148,
        footerReservePx: previewMissionId ? 168 : 116,
      }),
    [missions.length, viewport.width, viewport.height, previewMissionId],
  );

  const previewMission = useMemo(
    () => missions.find((m) => m.id === previewMissionId) ?? null,
    [missions, previewMissionId],
  );

  // Clear preview if Admin disables/removes that mission live while Presentation is open
  useEffect(() => {
    if (previewMissionId && !missions.some((m) => m.id === previewMissionId && m.active)) {
      setPreviewMissionId(null);
      setConfirmError(null);
    }
  }, [missions, previewMissionId]);

  const totalPages = useMemo(
    () =>
      layout.mode === 'scroll'
        ? Math.max(1, Math.ceil(missions.length / Math.max(1, layout.cardsPerPage)))
        : 1,
    [layout.mode, layout.cardsPerPage, missions.length],
  );

  // Staggered entrance animation (respects prefers-reduced-motion)
  useEffect(() => {
    if (reducedMotion || !galleryRef.current) return;
    const cards = galleryRef.current.querySelectorAll('.mission-gallery-card');
    if (cards.length === 0) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        cards,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
        },
      );
    }, galleryRef);

    return () => ctx.revert();
  }, [missions.length, layout.mode, reducedMotion]);

  // Keyboard fallback (Escape cancels preview, ArrowLeft/Right scrolls in overflow mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmedMission || confirming) return;
      if (e.key === 'Escape' && previewMissionId) {
        setPreviewMissionId(null);
        setConfirmError(null);
      } else if (layout.mode === 'scroll' && scrollTrackRef.current) {
        if (e.key === 'ArrowRight') {
          scrollTrackRef.current.scrollBy({
            left: layout.cardWidth + layout.gapPx,
            behavior: reducedMotion ? 'auto' : 'smooth',
          });
        } else if (e.key === 'ArrowLeft') {
          scrollTrackRef.current.scrollBy({
            left: -(layout.cardWidth + layout.gapPx),
            behavior: reducedMotion ? 'auto' : 'smooth',
          });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmedMission,
    confirming,
    previewMissionId,
    layout.mode,
    layout.cardWidth,
    layout.gapPx,
    reducedMotion,
  ]);

  const updateScrollMetrics = useCallback(() => {
    const el = scrollTrackRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const ratio = Math.min(1, Math.max(0, el.scrollLeft / maxScroll));
    setScrollProgress(ratio);
    setCurrentPage(Math.min(totalPages - 1, Math.round(ratio * (totalPages - 1))));
  }, [totalPages]);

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
    updateScrollMetrics();
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    setIsDragging(false);
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (layout.mode !== 'scroll' || !scrollTrackRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      scrollTrackRef.current.scrollLeft += e.deltaY;
      updateScrollMetrics();
    }
  };

  const scrollByPage = (dir: -1 | 1) => {
    const el = scrollTrackRef.current;
    if (!el) return;
    const step = (layout.cardWidth + layout.gapPx) * Math.max(1, layout.cardsPerPage - 1);
    el.scrollBy({ left: dir * step, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  // Step 1: Local Preview Selection ONLY (never locks or calls Backend!)
  const handleCardSelect = (mission: ChallengeRecord) => {
    // Prevent accidental card selection while dragging
    if (dragRef.current.movedPx > DRAG_THRESHOLD_PX) {
      dragRef.current.movedPx = 0;
      return;
    }
    if (snapshot.emergencyPaused || confirmedMission || confirming || !mission.active) return;

    setConfirmError(null);
    setPreviewMissionId(mission.id);
    galacticAudio.playCue('transition');
  };

  // Step 2: Explicit Confirm -> Backend Validation & Persistence -> CONFIRMED State
  const handleConfirmMission = async () => {
    if (!previewMission || snapshot.emergencyPaused || confirming || confirmedMission) return;

    setConfirming(true);
    setConfirmError(null);

    // Deterministic idempotent commandId per (playerSession, missionId)
    const sessionKey = snapshot.activePlayerSessionId ?? 'session';
    const commandId = `msn_confirm_${sessionKey}_${previewMission.id}`;

    try {
      await selectStageChallenge(snapshot.eventCode, commandId, previewMission.id);
      setConfirmedMission(previewMission);
      setConfirming(false);
      galacticAudio.playCue('summon');

      // Hold brief CONFIRMED celebration before syncing to confirmed MISSION_EXECUTION view
      window.setTimeout(() => {
        void onRefresh();
      }, reducedMotion ? 350 : 1200);
    } catch (err) {
      // Retain preview on failure so player can retry or change selection
      setConfirming(false);
      setConfirmError(
        err instanceof Error
          ? err.message
          : 'Không thể xác nhận nhiệm vụ — vui lòng thử lại hoặc chọn thẻ khác',
      );
    }
  };

  const previewIndex = useMemo(
    () => (previewMissionId ? missions.findIndex((m) => m.id === previewMissionId) : -1),
    [missions, previewMissionId],
  );
  const previewNumber =
    previewMission && previewIndex >= 0
      ? `#${String(previewMission.displayOrder || previewIndex + 1).padStart(2, '0')}`
      : '';

  return (
    <div className="fixed inset-0 z-10 flex h-screen w-screen flex-col overflow-hidden select-none">
      {/* Unified AAA Galactic Backdrop */}
      <SpaceBackdrop animState={confirmedMission ? 'HERO_REVEAL' : 'IDLE'} />

      <div className="relative z-20 flex h-full w-full flex-col justify-between px-10 pt-14 pb-5">
        {/* Top Header */}
        <div className="flex flex-col items-center text-center">
          <div
            className="flex flex-col items-center px-10 py-2 backdrop-blur-md"
            style={{
              clipPath:
                'polygon(18px 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 18px 100%, 0 50%)',
              background: 'rgba(5, 10, 24, 0.82)',
              border: confirmedMission
                ? '1.5px solid rgba(0, 229, 255, 0.9)'
                : '1px solid rgba(56, 189, 248, 0.45)',
            }}
          >
            <span className="font-display text-xl font-black tracking-[0.22em] text-[#F8FAFC] uppercase sm:text-2xl">
              {confirmedMission ? 'MISSION CONFIRMED' : 'CHOOSE YOUR MISSION'}
            </span>
            <span className="font-mono-tech mt-0.5 inline-flex items-center gap-2 text-[10px] tracking-[0.28em] text-[#38BDF8] uppercase">
              <Shield className="h-3 w-3" />
              HERO: {snapshot.activePlayerName ?? 'GALACTIC HERO'}
              {snapshot.activePlayerDepartment ? ` • ${snapshot.activePlayerDepartment}` : ''}
            </span>
          </div>
        </div>

        {/* Center Gallery Viewport (Fit Mode OR Draggable Scroll Mode) */}
        <div
          ref={galleryRef}
          data-gallery-mode={layout.mode}
          data-mission-count={missions.length}
          className="relative flex flex-1 flex-col items-center justify-center py-3"
        >
          {missions.length === 0 ? (
            <div className="galactic-panel-accent corner-cut max-w-lg px-10 py-8 text-center">
              <p className="font-display text-lg font-bold tracking-[0.18em] text-[#38BDF8] uppercase">
                NO ACTIVE MISSIONS CONFIGURED
              </p>
              <p className="mt-2 text-xs text-[#94A3B8]">
                Admin cần kích hoạt ít nhất 1 thử thách trong Kho Thử thách để bắt đầu chọn nhiệm vụ.
              </p>
            </div>
          ) : layout.mode === 'fit' ? (
            /* FIT MODE — Flex wrap with exact computed maxWidth so incomplete rows are ALWAYS centered */
            <div
              className="flex flex-wrap items-center justify-center"
              style={{
                maxWidth: `${layout.containerMaxWidth + 8}px`,
                gap: `${layout.gapPx}px`,
              }}
            >
              {missions.map((mission, idx) => {
                const isConfirmedCard = confirmedMission?.id === mission.id;
                const isPreviewCard = !confirmedMission && previewMissionId === mission.id;
                const isDisabledCard =
                  snapshot.emergencyPaused ||
                  !mission.active ||
                  (confirmedMission !== null && !isConfirmedCard);

                const state: MissionCardVisualState = isDisabledCard
                  ? 'DISABLED'
                  : isConfirmedCard
                    ? 'CONFIRMED'
                    : isPreviewCard
                      ? 'PREVIEW_SELECTED'
                      : 'DEFAULT';

                const isDimmed =
                  (confirmedMission !== null && !isConfirmedCard) ||
                  (!confirmedMission && previewMissionId !== null && !isPreviewCard);

                return (
                  <MissionCard
                    key={mission.id}
                    mission={mission}
                    index={idx}
                    width={layout.cardWidth}
                    height={layout.cardHeight}
                    density={layout.density}
                    state={state}
                    isDimmed={isDimmed}
                    reducedMotion={reducedMotion}
                    onSelect={handleCardSelect}
                  />
                );
              })}
            </div>
          ) : (
            /* OVERFLOW SCROLL MODE — Draggable, swipeable, trackpad-scrollable horizontal gallery */
            <div className="relative flex w-full items-center">
              <button
                type="button"
                aria-label="Scroll missions left"
                onClick={() => scrollByPage(-1)}
                className="z-30 mr-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#38BDF8]/50 bg-[#061024]/85 text-[#7DD3FC] transition hover:border-[#00E5FF] hover:text-white"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>

              <div
                ref={scrollTrackRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerUp}
                onScroll={updateScrollMetrics}
                onWheel={handleWheel}
                className={`flex flex-1 touch-pan-x items-center overflow-x-auto py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                  isDragging ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                style={{ gap: `${layout.gapPx}px` }}
              >
                {missions.map((mission, idx) => {
                  const isConfirmedCard = confirmedMission?.id === mission.id;
                  const isPreviewCard = !confirmedMission && previewMissionId === mission.id;
                  const isDisabledCard =
                    snapshot.emergencyPaused ||
                    !mission.active ||
                    (confirmedMission !== null && !isConfirmedCard);

                  const state: MissionCardVisualState = isDisabledCard
                    ? 'DISABLED'
                    : isConfirmedCard
                      ? 'CONFIRMED'
                      : isPreviewCard
                        ? 'PREVIEW_SELECTED'
                        : 'DEFAULT';

                  const isDimmed =
                    (confirmedMission !== null && !isConfirmedCard) ||
                    (!confirmedMission && previewMissionId !== null && !isPreviewCard);

                  return (
                    <MissionCard
                      key={mission.id}
                      mission={mission}
                      index={idx}
                      width={layout.cardWidth}
                      height={layout.cardHeight}
                      density={layout.density}
                      state={state}
                      isDimmed={isDimmed}
                      reducedMotion={reducedMotion}
                      onSelect={handleCardSelect}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Scroll missions right"
                onClick={() => scrollByPage(1)}
                className="z-30 ml-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#38BDF8]/50 bg-[#061024]/85 text-[#7DD3FC] transition hover:border-[#00E5FF] hover:text-white"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Dock: Preview Confirmation Bar OR Confirmed Banner OR Minimal Status + Scroll Indicator */}
        <div className="flex flex-col items-center gap-2.5">
          {/* Overflow Scroll Position Indicator */}
          {layout.mode === 'scroll' && !confirmedMission && (
            <div className="flex items-center gap-3">
              <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-800/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] transition-all duration-150"
                  style={{ width: `${Math.max(12, Math.round(scrollProgress * 100))}%` }}
                />
              </div>
              <span className="font-mono-tech text-[10px] tracking-[0.22em] text-[#7DD3FC] uppercase">
                PAGE {currentPage + 1} / {totalPages} • DRAG OR SWIPE
              </span>
            </div>
          )}

          {confirmedMission ? (
            /* CONFIRMED STATE BANNER */
            <div
              className="flex items-center gap-4 px-10 py-3 shadow-[0_0_32px_rgba(0,229,255,0.45)] backdrop-blur-md"
              style={{
                clipPath:
                  'polygon(20px 0, calc(100% - 20px) 0, 100% 50%, calc(100% - 20px) 100%, 20px 100%, 0 50%)',
                background:
                  'linear-gradient(90deg, rgba(0,229,255,0.2) 0%, rgba(7,14,34,0.95) 22%, rgba(7,14,34,0.95) 78%, rgba(139,92,246,0.22) 100%)',
                border: '1.5px solid rgba(0, 229, 255, 0.9)',
              }}
            >
              <CheckCircle2 className="h-6 w-6 text-[#00E5FF]" />
              <div className="text-left">
                <p className="font-mono-tech text-[10px] tracking-[0.26em] text-[#00E5FF] uppercase">
                  MISSION CONFIRMED • AWAITING COMMAND TRANSITION
                </p>
                <p className="font-display text-lg font-black tracking-wider text-[#F8FAFC] uppercase">
                  {confirmedMission.name}
                </p>
              </div>
            </div>
          ) : previewMission ? (
            /* PREVIEW_SELECTED DOCK — Keeps mission 100% secret until CONFIRM MISSION! */
            <div className="flex w-full max-w-4xl flex-col gap-2.5 rounded-xl border border-[#00E5FF]/55 bg-[#060E24]/94 px-6 py-3.5 shadow-[0_0_32px_rgba(0,229,255,0.22)] backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-3.5 text-left">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#00E5FF]/45 bg-[#00E5FF]/12 text-[#00E5FF]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-mono-tech text-[10px] font-bold tracking-[0.24em] text-[#00E5FF] uppercase">
                      CLASSIFIED • READY TO DECRYPT
                    </span>
                    <h4 className="font-display mt-0.5 truncate text-lg font-black tracking-wide text-[#F8FAFC] uppercase">
                      MYSTERY MISSION {previewNumber}
                    </h4>
                    <p className="text-xs text-[#94A3B8]">
                      Nội dung thử thách được bảo mật — bấm xác nhận để mở khoá nhiệm vụ.
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={() => {
                      setPreviewMissionId(null);
                      setConfirmError(null);
                    }}
                    className="font-mono-tech inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-[#0A142B] px-4 py-2.5 text-xs font-semibold tracking-[0.16em] text-slate-200 uppercase transition hover:border-slate-400 hover:text-white disabled:opacity-45"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    CHANGE SELECTION
                  </button>
                  <button
                    type="button"
                    disabled={confirming || snapshot.emergencyPaused}
                    onClick={() => void handleConfirmMission()}
                    className="font-display inline-flex items-center gap-2 rounded-md border border-[#00E5FF] bg-gradient-to-r from-[#00E5FF]/25 to-[#10B981]/30 px-6 py-2.5 text-xs font-extrabold tracking-[0.18em] text-[#F8FAFC] uppercase shadow-[0_0_20px_rgba(0,229,255,0.35)] transition hover:from-[#00E5FF]/40 hover:to-[#10B981]/45 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#00E5FF]" />
                    {confirming
                      ? 'DECRYPTING...'
                      : confirmError
                        ? 'RETRY CONFIRM'
                        : 'CONFIRM MISSION'}
                  </button>
                </div>
              </div>

              {confirmError && (
                <div className="flex items-center gap-2 rounded-md border border-amber-500/45 bg-amber-500/12 px-3 py-1.5 text-xs text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>{confirmError}</span>
                </div>
              )}
            </div>
          ) : (
            /* MINIMAL DEFAULT FOOTER */
            <div className="flex w-full items-center justify-between">
              <div
                className="px-4 py-2 backdrop-blur-md"
                style={{
                  clipPath:
                    'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
                  background: 'rgba(5, 10, 24, 0.78)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                }}
              >
                <p className="font-mono-tech text-[10px] tracking-[0.2em] text-[#94A3B8] uppercase">
                  ACTIVE MISSIONS:{' '}
                  <span className="font-bold text-[#00E5FF]">{missions.length}</span>
                </p>
              </div>
              <div
                className="px-4 py-2 backdrop-blur-md"
                style={{
                  clipPath:
                    'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
                  background: 'rgba(5, 10, 24, 0.78)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                }}
              >
                <p className="font-mono-tech text-[10px] tracking-[0.2em] text-[#7DD3FC] uppercase">
                  CLICK ANY CARD TO PREVIEW • CONFIRM TO LOCK
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
