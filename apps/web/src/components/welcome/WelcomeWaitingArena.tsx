import { Radio, Users, UserCheck, Volume2, VolumeX, Wifi, WifiOff, Dices } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PresentationSnapshot } from '@vacif/types';
import { AAA_SPACE_BACKDROP_URL } from '../hero-summoning/portrait-resolver';

export interface WelcomeWaitingArenaProps {
  /** Latest backend snapshot (null until first fetch / reconnect restoration). */
  snapshot: PresentationSnapshot | null;
  socketConnected: boolean;
  muted: boolean;
  onToggleAudio: () => void;
  isPreview?: boolean;
  /** True while the Admin has moved on to the next scene: plays the exit transition. */
  leaving?: boolean;
}

const HUD_CLIP =
  'polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px)';

function fmt(value: number | null | undefined): string {
  return typeof value === 'number' ? value.toLocaleString('vi-VN') : '—';
}

/**
 * Welcome / Waiting scene (MISSION_INITIALIZATION).
 * Fully data-driven: every number and status comes from the backend snapshot / socket state.
 * Never triggers the random engine; the Admin transition arrives via Socket.IO as a new snapshot.
 */
export function WelcomeWaitingArena({
  snapshot,
  socketConnected,
  muted,
  onToggleAudio,
  isPreview = false,
  leaving = false,
}: WelcomeWaitingArenaProps) {
  const total = snapshot ? snapshot.totalParticipantsCount : null;
  const ready = snapshot ? snapshot.eligibleParticipants.length : null;
  // Randomization has not started in this scene: progress is authoritative-zero.
  const progress = 0;
  const eventName = snapshot?.eventName ?? 'VACIF GALAXY HEROES 2026';
  const sceneLabel = snapshot?.currentScene ?? 'MISSION_INITIALIZATION';

  return (
    <div
      className={`welcome-arena pointer-events-none absolute inset-0 z-30 overflow-hidden bg-[#040712] select-none ${
        leaving ? 'welcome-leaving' : ''
      }`}
    >
      {/* Backdrop: galaxy nebula (left) + planet (right) */}
      <div aria-hidden="true" className="absolute inset-0">
        <img
          src={AAA_SPACE_BACKDROP_URL}
          alt=""
          className="welcome-nebula h-full w-full object-cover object-center"
        />
        <div className="welcome-nebula-glow absolute inset-y-0 left-0 w-[55%]" />
        <div className="welcome-atmosphere absolute top-[8%] right-[-6%] h-[78%] w-[42%]" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 70% at 50% 50%, rgba(4,7,18,0.05) 0%, rgba(4,7,18,0.45) 70%, rgba(3,5,14,0.82) 100%)',
          }}
        />
      </div>

      {/* TOP BAR */}
      <header className="absolute inset-x-[2.2vw] top-[2.2vh] z-10 flex items-start justify-between">
        <div className="flex items-center gap-3">
          <VMark className="h-9 w-9" />
          <div className="flex flex-col leading-tight">
            <span className="font-display text-[clamp(11px,0.9vw,17px)] font-bold tracking-[0.24em] text-[#F5F8FF] uppercase">
              {eventName}
            </span>
            <span className="font-mono-tech text-[clamp(8px,0.6vw,11px)] tracking-[0.3em] text-[#00E5FF]/80 uppercase">
              {snapshot?.eventCode ?? 'GALACTIC COMMAND'}
            </span>
          </div>
        </div>

        <div
          className="flex flex-col items-center px-[2.4vw] py-[0.9vh] backdrop-blur-md"
          style={{
            clipPath: HUD_CLIP,
            background: 'rgba(5,10,24,0.72)',
            border: '1px solid rgba(0,229,255,0.38)',
          }}
        >
          <span className="font-display text-[clamp(13px,1.15vw,22px)] font-extrabold tracking-[0.22em] text-[#F5F8FF] uppercase">
            WELCOME TO THE EVENT
          </span>
          <span className="font-mono-tech text-[clamp(8px,0.62vw,12px)] tracking-[0.36em] text-[#D946EF] uppercase">
            AWAKEN THE UNIVERSE
          </span>
        </div>

        <div className="font-mono-tech flex items-center gap-3 text-[clamp(9px,0.7vw,13px)] tracking-[0.2em] text-[#94A3B8] uppercase">
          <span>{sceneLabel}</span>
          {!isPreview && (
            <button
              type="button"
              onClick={onToggleAudio}
              aria-label={muted ? 'Enable stage audio' : 'Mute stage audio'}
              title={muted ? 'Enable stage audio' : 'Mute stage audio'}
              className="pointer-events-auto rounded-sm border border-[#00E5FF]/30 bg-[#050711]/60 p-1.5 text-[#00E5FF] transition hover:bg-[#00E5FF]/15"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          )}
          <span
            className={`inline-flex items-center gap-1.5 ${
              socketConnected ? 'text-[#22C55E]' : 'text-[#F59E0B]'
            }`}
            title={socketConnected ? 'Realtime connected' : 'Reconnecting'}
          >
            {socketConnected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            <span className="sr-only">{socketConnected ? 'Connected' : 'Reconnecting'}</span>
          </span>
        </div>
      </header>

      {/* CENTER: title + slogan + waiting panel */}
      <main className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-[2.4vh] px-[6vw] pb-[6vh] text-center">
        <div className="welcome-logo flex flex-col items-center gap-[1.6vh]">
          <VMark className="h-[10vh] w-[10vh] drop-shadow-[0_0_24px_rgba(0,229,255,0.45)]" />
          <h1 className="font-display bg-gradient-to-b from-[#FFFFFF] via-[#DDF6FF] to-[#38BDF8] bg-clip-text text-[clamp(32px,4.6vw,92px)] leading-[1.05] font-black tracking-[0.12em] text-transparent uppercase">
            {eventName}
          </h1>
          <p className="max-w-[60vw] text-[clamp(13px,1.2vw,24px)] tracking-[0.1em] text-[#C7D2E6]">
            Every Hero Has a Mission. Every Mission Creates a Legend.
          </p>
        </div>

        <section
          aria-live="polite"
          className="welcome-panel relative mt-[1.4vh] flex w-[min(46vw,880px)] flex-col items-center gap-[1.2vh] px-[3vw] py-[3vh] backdrop-blur-md"
          style={{ clipPath: HUD_CLIP }}
        >
          <span className="welcome-panel-edge absolute inset-x-[8%] top-0 h-px" />
          <Radio className="h-[3vh] w-[3vh] text-[#00E5FF]" />
          <h2 className="font-display text-[clamp(18px,2vw,40px)] font-extrabold tracking-[0.2em] text-[#F5F8FF] uppercase">
            CHƯƠNG TRÌNH SẮP BẮT ĐẦU
          </h2>
          <p className="text-[clamp(12px,1.05vw,21px)] tracking-[0.08em] text-[#9FB3D1]">
            Vui lòng chờ trong giây lát...
          </p>
          <span className="welcome-panel-edge absolute inset-x-[8%] bottom-0 h-px" />
        </section>
      </main>

      {/* BOTTOM BAR */}
      <footer className="absolute inset-x-[2.2vw] bottom-[2.6vh] z-10 flex items-end justify-between gap-4">
        <div className="flex items-stretch gap-3">
          <Stat icon={<Users className="h-5 w-5" />} label="TỔNG THAM GIA" value={fmt(total)} />
          <Stat
            icon={<UserCheck className="h-5 w-5" />}
            label="SẴN SÀNG"
            value={fmt(ready)}
            accent="#22C55E"
          />
        </div>

        <div
          className="font-display px-[2.4vw] py-[1.2vh] text-[clamp(11px,0.95vw,18px)] font-bold tracking-[0.3em] text-[#00E5FF] uppercase backdrop-blur-md"
          style={{
            clipPath: HUD_CLIP,
            background: 'rgba(5,10,24,0.72)',
            border: '1px solid rgba(0,229,255,0.35)',
          }}
        >
          {socketConnected ? 'READY FOR THE ADVENTURE' : 'RECONNECTING TO COMMAND'}
        </div>

        <div
          className="flex min-w-[15vw] flex-col gap-1.5 px-4 py-2.5 backdrop-blur-md"
          style={{
            clipPath: HUD_CLIP,
            background: 'rgba(5,10,24,0.72)',
            border: '1px solid rgba(217,70,239,0.35)',
          }}
        >
          <div className="font-mono-tech flex items-center justify-between gap-4 text-[clamp(8px,0.62vw,12px)] tracking-[0.22em] text-[#94A3B8] uppercase">
            <span className="inline-flex items-center gap-1.5">
              <Dices className="h-3.5 w-3.5 text-[#D946EF]" /> RANDOM PROGRESS
            </span>
            <span className="text-[#F5F8FF] tabular-nums">{progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-1.5 w-full overflow-hidden rounded-xs bg-[#101a35]"
          >
            <div
              className="h-full bg-gradient-to-r from-[#00E5FF] to-[#D946EF]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </footer>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  accent = '#00E5FF',
}: {
  icon: ReactNode;
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div
      className="flex min-w-[9vw] items-center gap-3 px-4 py-2.5 backdrop-blur-md"
      style={{
        clipPath: HUD_CLIP,
        background: 'rgba(5,10,24,0.72)',
        border: `1px solid ${accent}55`,
      }}
    >
      <span style={{ color: accent }}>{icon}</span>
      <div className="flex flex-col leading-tight">
        <span className="font-mono-tech text-[clamp(8px,0.58vw,11px)] tracking-[0.22em] text-[#94A3B8] uppercase">
          {label}
        </span>
        <span className="font-display text-[clamp(16px,1.5vw,30px)] font-bold text-[#F5F8FF] tabular-nums">
          {value}
        </span>
      </div>
    </div>
  );
}

/** V emblem (inline SVG, no decorative rings). */
function VMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="vmark-grad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#00E5FF" />
          <stop offset="1" stopColor="#D946EF" />
        </linearGradient>
      </defs>
      <path d="M8 10h14l10 26 10-26h14L38 54H26L8 10Z" fill="url(#vmark-grad)" opacity="0.92" />
      <path d="M32 36 42 10h-6l-4 11-4-11h-6l10 26Z" fill="#050711" opacity="0.35" />
    </svg>
  );
}

