import { useState } from 'react';
import { Check, Gift, Lock, Sparkles } from 'lucide-react';
import type { RewardRecord } from '@vacif/types';
import { getRarityTheme } from './rarity-styles';

export type ArtifactCardState = 'default' | 'focused' | 'dimmed' | 'disabled';

export interface ArtifactCardProps {
  reward: RewardRecord;
  state: ArtifactCardState;
  widthPx: number;
  heightPx: number;
  onSelect: (reward: RewardRecord) => void;
}

const CARD_CLIP =
  'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)';

export function ArtifactCard({ reward, state, widthPx, heightPx, onSelect }: ArtifactCardProps) {
  const [imgError, setImgError] = useState(false);
  const outOfStock = reward.availableQuantity <= 0;
  const isDisabled = state === 'disabled' || outOfStock;
  const isFocused = state === 'focused';
  const isDimmed = state === 'dimmed';
  const theme = getRarityTheme(reward.rarity);

  const showImage = Boolean(reward.imageUrl) && !imgError;

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => onSelect(reward)}
      aria-pressed={isFocused}
      style={{
        width: `${widthPx}px`,
        height: `${heightPx}px`,
        clipPath: CARD_CLIP,
        boxShadow: isFocused ? theme.glowShadow : undefined,
      }}
      className={`group relative flex shrink-0 flex-col overflow-hidden border text-left transition-all duration-300 select-none ${
        isDisabled
          ? 'cursor-not-allowed border-slate-700/50 bg-[#050711]/75 opacity-45 grayscale'
          : isFocused
            ? `z-20 scale-[1.06] bg-[#0A1020]/95 ${theme.borderClass}`
            : isDimmed
              ? 'scale-[0.95] border-white/10 bg-[#050711]/80 opacity-40 hover:opacity-75'
              : `border-[#00E5FF]/30 bg-[#0A1020]/85 hover:-translate-y-1.5 hover:border-[#00E5FF]/80 hover:shadow-[0_0_26px_rgba(0,229,255,0.22)]`
      }`}
    >
      {/* Top accent bar */}
      <div
        className="h-1 w-full shrink-0"
        style={{
          background: isDisabled
            ? 'rgba(148,163,184,0.25)'
            : `linear-gradient(90deg, ${theme.accentHex}, #8B5CF6, #D946EF)`,
        }}
      />

      {/* Header metadata: Rarity (only if configured) + Stock */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5">
        {reward.rarity ? (
          <span
            className={`font-mono-tech inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[10px] font-bold tracking-[0.18em] uppercase ${theme.badgeClass}`}
          >
            <Sparkles className="h-2.5 w-2.5" />
            {theme.label}
          </span>
        ) : (
          <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[#94A3B8] uppercase">
            COSMIC ARTIFACT
          </span>
        )}

        <span
          className={`font-mono-tech text-[10px] font-semibold tracking-wider uppercase tabular-nums ${
            outOfStock ? 'text-[#EF4444]' : 'text-[#22C55E]'
          }`}
        >
          {outOfStock ? 'OUT OF STOCK' : `${reward.availableQuantity}/${reward.totalQuantity}`}
        </span>
      </div>

      {/* Visual Stage (handles any image aspect ratio cleanly without distortion) */}
      <div className="relative mx-3.5 mt-2.5 flex flex-1 items-center justify-center overflow-hidden rounded-sm border border-white/10 bg-[#050711]/90 p-2">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${theme.accentHex}26, transparent 70%)`,
          }}
        />
        {showImage ? (
          <img
            src={reward.imageUrl!}
            alt={reward.name}
            onError={() => setImgError(true)}
            className="relative z-10 max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="relative z-10 flex flex-col items-center gap-2 text-center">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-full border bg-[#0A1020]/90"
              style={{ borderColor: `${theme.accentHex}55`, color: theme.accentHex }}
            >
              {outOfStock ? <Lock className="h-7 w-7 text-slate-500" /> : <Gift className="h-8 w-8" />}
            </div>
          </div>
        )}
      </div>

      {/* Title & Description */}
      <div className="flex flex-col gap-1 px-3.5 pt-2.5 pb-3">
        <h3 className="font-display line-clamp-2 text-sm leading-snug font-bold tracking-wide text-[#F5F8FF] group-hover:text-[#00E5FF]">
          {reward.name}
        </h3>
        {reward.description && (
          <p className="line-clamp-2 text-xs leading-relaxed text-[#94A3B8]">{reward.description}</p>
        )}

        <div className="font-mono-tech mt-1.5 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] font-semibold tracking-[0.2em] uppercase">
          {outOfStock ? (
            <span className="text-[#EF4444]">KHÔNG KHẢ DỤNG</span>
          ) : isFocused ? (
            <span className="inline-flex items-center gap-1 text-[#00E5FF]">
              <Check className="h-3.5 w-3.5" /> ĐÃ KHÓA MỤC TIÊU
            </span>
          ) : (
            <span className="text-[#00E5FF]/85 group-hover:text-[#00E5FF]">CHỌN VẬT PHẨM →</span>
          )}
        </div>
      </div>
    </button>
  );
}
