import { useState } from 'react';
import { FastForward, Film, Lock, ShieldAlert, SkipForward } from 'lucide-react';
import { API_ROUTES } from '@vacif/contracts';
import { ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import { HologramPanel } from '../../components/ui/HologramPanel';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { postStageCommand } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSystemStore } from '../../stores/useSystemStore';

function createCmdId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `cmd_${crypto.randomUUID()}`
    : `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function StorylinePage() {
  const session = useAuthStore((s) => s.session);
  const { commandCenter, loading, refreshCommandCenter } = useSystemStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading && !commandCenter) {
    return <LoadingState message="Loading Storyline Timeline..." />;
  }

  const state = commandCenter?.systemState;
  const allowlist = commandCenter?.skipAllowlist ?? [];

  const runAction = async (route: string) => {
    if (!session || !state) return;
    setBusy(true);
    setError(null);
    try {
      await postStageCommand(route, session.csrfToken, {
        commandId: createCmdId(),
        expectedStateVersion: state.stateVersion,
      });
      await refreshCommandCenter();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Storyline command rejected');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#00E5FF] uppercase">
            Module 08 • 13-Scene Galactic Storyline &amp; Skip Allowlist
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-wider text-[#F5F8FF]">
            STORYLINE TIMELINE
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={busy || state?.eventStatus !== 'RUNNING' || state?.emergencyPaused}
            onClick={() => void runAction(API_ROUTES.STORYLINE_CONTINUE)}
            className="font-mono-tech inline-flex items-center gap-2 rounded-sm border border-[#00E5FF]/40 bg-[#00E5FF]/15 px-4 py-2 text-xs text-[#00E5FF] uppercase transition hover:bg-[#00E5FF]/25 disabled:opacity-40"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Continue Scene
          </button>
          <button
            type="button"
            disabled={busy || state?.eventStatus !== 'RUNNING' || state?.emergencyPaused}
            onClick={() => void runAction(API_ROUTES.STORYLINE_SKIP)}
            className="font-mono-tech inline-flex items-center gap-2 rounded-sm border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-4 py-2 text-xs text-[#C4B5FD] uppercase transition hover:bg-[#8B5CF6]/25 disabled:opacity-40"
          >
            <FastForward className="h-3.5 w-3.5" />
            Attempt Skip
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}

      <HologramPanel
        title="Backend State Machine Scene Sequence"
        subtitle="Skip rules are strictly enforced by Backend Rule 2 (Allowlist + Mandatory Guards + Preconditions + State Version)"
      >
        <div className="space-y-2.5">
          {allowlist.map((rule, idx) => {
            const isCurrent = state?.currentScene === rule.sceneId;
            return (
              <div
                key={rule.sceneId}
                className={`flex flex-wrap items-center justify-between gap-4 rounded-sm border px-4 py-3.5 transition ${
                  isCurrent
                    ? 'border-[#00E5FF] bg-[#00E5FF]/10 shadow-[0_0_20px_rgba(0,229,255,0.1)]'
                    : 'border-[#00E5FF]/15 bg-[#050711]/70'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="font-mono-tech mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-xs border border-[#00E5FF]/30 bg-[#101A35] text-[11px] text-[#00E5FF]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Film className="h-3.5 w-3.5 text-[#00E5FF]" />
                      <span className="font-display text-xs font-bold tracking-wider text-[#F5F8FF]">
                        {rule.sceneId}
                      </span>
                      {isCurrent && <StatusBadge label="ACTIVE ON STAGE" tone="cyan" pulse />}
                    </div>
                    <p className="mt-1 text-xs text-[#94A3B8]">{rule.skipReason}</p>
                    {rule.requiredPreconditions.length > 0 && (
                      <p className="font-mono-tech mt-1 text-[10px] text-[#8B5CF6]">
                        PRECONDITIONS: {rule.requiredPreconditions.join(' + ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {rule.mandatoryBusinessScene ? (
                    <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-sm border border-[#EF4444]/40 bg-[#EF4444]/10 px-2.5 py-1 text-[10px] text-[#FCA5A5] uppercase">
                      <ShieldAlert className="h-3 w-3" /> Mandatory
                    </span>
                  ) : rule.skipAllowed ? (
                    <StatusBadge label={`SKIP → ${rule.nextSceneId}`} tone="success" />
                  ) : (
                    <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-sm border border-[#94A3B8]/30 bg-[#101A35] px-2.5 py-1 text-[10px] text-[#94A3B8] uppercase">
                      <Lock className="h-3 w-3" /> Non-Allowlisted
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </HologramPanel>
    </div>
  );
}
