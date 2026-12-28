import { useState, type MouseEvent } from 'react';
import { CheckCircle2, Lock, Sparkles } from 'lucide-react';
import type { ChallengeRecord } from '@vacif/types';
import type { GalleryDensity } from './layout-calculator';

export type MissionCardVisualState =
  | 'DEFAULT'
  | 'HOVER'
  | 'PREVIEW_SELECTED'
  | 'CONFIRMED'
  | 'DISABLED';

export interface MissionCardProps {
  mission: ChallengeRecord;
  index: number;
  width: number;
  height: number;
  density: GalleryDensity;
  state: MissionCardVisualState;
  isDimmed: boolean;
  reducedMotion: boolean;
  onSelect: (mission: ChallengeRecord) => void;
}

const ACCENT_PALETTE = [
  { hex: '#00E5FF', glow: 'rgba(0, 229, 255, 0.45)', soft: 'rgba(0, 229, 255, 0.14)' }, // Cyan
  { hex: '#8B5CF6', glow: 'rgba(139, 92, 246, 0.45)', soft: 'rgba(139, 92, 246, 0.14)' }, // Purple
  { hex: '#D946EF', glow: 'rgba(217, 70, 239, 0.45)', soft: 'rgba(217, 70, 239, 0.14)' }, // Magenta
  { hex: '#FACC15', glow: 'rgba(250, 204, 21, 0.42)', soft: 'rgba(250, 204, 21, 0.13)' }, // Neon Yellow
] as const;

/**
 * 100% Secret Cyberpunk Mystery Collectible Card (vertical ~2:3):
 * - Strictly hides mission title, description, duration & difficulty until CONFIRMED!
 * - Shows ONLY Mission Number (#01..#N), large holographic Question Mark (?), and Classified status.
 */
export function MissionCard({
  mission,
  index,
  width,
  height,
  density,
  state,
  isDimmed,
  reducedMotion,
  onSelect,
}: MissionCardProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [hovered, setHovered] = useState(false);

  const accent = ACCENT_PALETTE[index % ACCENT_PALETTE.length]!;
  const isDisabled = state === 'DISABLED' || !mission.active;
  const isPreview = state === 'PREVIEW_SELECTED';
  const isConfirmed = state === 'CONFIRMED';
  const isActiveHighlight = isPreview || isConfirmed;

  const effectiveState: MissionCardVisualState = isDisabled
    ? 'DISABLED'
    : isConfirmed
      ? 'CONFIRMED'
      : isPreview
        ? 'PREVIEW_SELECTED'
        : hovered
          ? 'HOVER'
          : 'DEFAULT';

  const missionNumber = `#${String(mission.displayOrder || index + 1).padStart(2, '0')}`;

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (isDisabled || reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 8, ry: x * 8 });
  };

  const handleMouseLeave = () => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0 });
  };

  const questionMarkSize =
    density === 'large'
      ? 'text-[128px]'
      : density === 'compact'
        ? 'text-[76px]'
        : 'text-[104px]';

  const labelSize =
    density === 'large'
      ? 'text-sm'
      : density === 'compact'
        ? 'text-[10px]'
        : 'text-xs';

  const borderColor = isConfirmed
    ? '#10B981'
    : isPreview
      ? '#00E5FF'
      : hovered && !isDisabled
        ? accent.hex
        : `${accent.hex}66`;

  const boxShadow = isConfirmed
    ? '0 0 42px rgba(16, 185, 129, 0.55), 0 0 22px rgba(0, 229, 255, 0.45)'
    : isPreview
      ? '0 0 34px rgba(0, 229, 255, 0.5), 0 0 18px rgba(139, 92, 246, 0.42)'
      : hovered && !isDisabled
        ? `0 16px 34px rgba(0, 0, 0, 0.72), 0 0 24px ${accent.glow}`
        : '0 10px 26px rgba(0, 0, 0, 0.65)';

  return (
    <button
      type="button"
      disabled={isDisabled}
      data-mission-id={mission.id}
      data-mission-state={effectiveState}
      onMouseEnter={() => {
        if (!isDisabled) setHovered(true);
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={() => {
        if (!isDisabled) onSelect(mission);
      }}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        transform:
          !reducedMotion && (hovered || isActiveHighlight)
            ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${
                isActiveHighlight ? -8 : -5
              }px) scale(${isConfirmed ? 1.05 : isPreview ? 1.04 : 1.02})`
            : undefined,
      }}
      className={`mission-gallery-card group relative shrink-0 select-none text-left transition-all duration-300 ease-out will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF] ${
        isActiveHighlight
          ? 'z-30'
          : isDimmed
            ? 'opacity-35 brightness-75'
            : isDisabled
              ? 'cursor-not-allowed opacity-45 grayscale'
              : 'cursor-pointer'
      }`}
    >
      {/* Collectible Angular Chamfered Frame */}
      <div
        className="relative flex h-full w-full flex-col overflow-hidden bg-[#060D21]/92"
        style={{
          clipPath:
            'polygon(18px 0, calc(100% - 18px) 0, 100% 18px, 100% calc(100% - 24px), calc(100% - 24px) 100%, 18px 100%, 0 calc(100% - 18px), 0 18px)',
          border: `1.5px solid ${borderColor}`,
          boxShadow,
        }}
      >
        {/* Top Header Strip: Mission Number + State */}
        <div className="relative z-10 flex items-center justify-between border-b border-white/10 bg-[#040918]/85 px-3.5 py-2">
          <span
            className="font-mono-tech text-[11px] font-bold tracking-[0.22em] uppercase"
            style={{ color: isActiveHighlight ? '#00E5FF' : accent.hex }}
          >
            MISSION {missionNumber}
          </span>

          {isDisabled ? (
            <span className="font-mono-tech inline-flex items-center gap-1 rounded-xs border border-slate-600 bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-slate-300 uppercase">
              <Lock className="h-2.5 w-2.5" /> LOCKED
            </span>
          ) : isConfirmed ? (
            <span className="font-mono-tech inline-flex items-center gap-1 rounded-xs border border-emerald-400 bg-emerald-500/20 px-2 py-0.5 text-[9px] font-bold tracking-wider text-emerald-200 uppercase">
              <CheckCircle2 className="h-3 w-3 text-emerald-400" /> CONFIRMED
            </span>
          ) : isPreview ? (
            <span className="font-mono-tech inline-flex items-center gap-1 rounded-xs border border-[#8B5CF6] bg-[#8B5CF6]/25 px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#E9D5FF] uppercase">
              <Sparkles className="h-2.5 w-2.5 text-[#00E5FF]" /> SELECTED
            </span>
          ) : (
            <span className="font-mono-tech text-[9px] tracking-[0.2em] text-slate-500 uppercase">
              CLASSIFIED
            </span>
          )}
        </div>

        {/* Main Collectible Artwork Zone — Full-Focus Holographic Question Mark (?) */}
        <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-gradient-to-b from-[#08122C] via-[#060E24] to-[#050B1C]">
          {/* Subtle Sci-Fi Grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(rgba(56,189,248,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.18) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          {/* Holographic Backlight Aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-40 w-40 rounded-full transition-all duration-300"
            style={{
              background: `radial-gradient(circle, ${
                isActiveHighlight ? 'rgba(0,229,255,0.44)' : accent.soft
              } 0%, transparent 72%)`,
              transform: hovered || isActiveHighlight ? 'scale(1.25)' : 'scale(0.95)',
              filter: 'blur(14px)',
            }}
          />

          {/* Angular Targeting Reticle Corners */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 opacity-50 transition-opacity duration-300 group-hover:opacity-95"
          >
            <span
              className="absolute top-0 left-0 h-4 w-4 border-t-2 border-l-2"
              style={{ borderColor: isActiveHighlight ? '#00E5FF' : accent.hex }}
            />
            <span
              className="absolute top-0 right-0 h-4 w-4 border-t-2 border-r-2"
              style={{ borderColor: isActiveHighlight ? '#00E5FF' : accent.hex }}
            />
            <span
              className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2"
              style={{ borderColor: isActiveHighlight ? '#00E5FF' : accent.hex }}
            />
            <span
              className="absolute right-0 bottom-0 h-4 w-4 border-r-2 border-b-2"
              style={{ borderColor: isActiveHighlight ? '#00E5FF' : accent.hex }}
            />
          </div>

          {/* Large Holographic Question Mark (?) */}
          <span
            aria-hidden="true"
            className={`font-display relative z-10 leading-none font-black transition-all duration-300 select-none ${questionMarkSize}`}
            style={{
              color: isActiveHighlight ? '#F8FAFC' : accent.hex,
              textShadow: isActiveHighlight
                ? '0 0 28px rgba(0, 229, 255, 0.95), 0 0 52px rgba(139, 92, 246, 0.72)'
                : hovered && !isDisabled
                  ? `0 0 26px ${accent.glow}, 0 0 46px ${accent.glow}`
                  : `0 0 14px ${accent.glow}`,
              transform: hovered || isActiveHighlight ? 'scale(1.08)' : 'scale(1)',
            }}
          >
            ?
          </span>
        </div>

        {/* Bottom Mystery Strip — NO Mission Title / Description Spoilers! */}
        <div className="relative z-10 flex items-center justify-between border-t border-[#38BDF8]/25 bg-gradient-to-b from-[#0A1634]/96 to-[#050B1C] px-3.5 py-3">
          <span
            className={`font-display font-bold tracking-[0.18em] text-[#E2E8F0] uppercase ${labelSize}`}
          >
            {isDisabled ? 'INACTIVE' : 'MYSTERY CARD'}
          </span>

          <span
            className="font-mono-tech text-[10px] font-bold tracking-[0.18em] uppercase"
            style={{
              color: isConfirmed
                ? '#10B981'
                : isPreview
                  ? '#00E5FF'
                  : isDisabled
                    ? '#64748B'
                    : accent.hex,
            }}
          >
            {isConfirmed
              ? 'UNLOCKED'
              : isPreview
                ? 'CONFIRM ↓'
                : isDisabled
                  ? 'LOCKED'
                  : 'SELECT'}
          </span>
        </div>
      </div>
    </button>
  );
}
