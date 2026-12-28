import { useCallback, useEffect, useState } from 'react';
import { Award, RefreshCw } from 'lucide-react';
import type { RankingEntry } from '@vacif/types';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import { HologramPanel } from '../../components/ui/HologramPanel';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { getGlobalTop3Ranking } from '../../services/api';

export function RankingsPage() {
  const [top3, setTop3] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTop3(await getGlobalTop3Ranking());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rankings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#00E5FF] uppercase">
            Global Stop Challenge Leaderboard
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-wider text-[#F5F8FF]">
            GALACTIC RANKINGS (TOP 3)
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge label={`CHAMPIONS: ${top3.length} / 3`} tone="cyan" />
          <button
            type="button"
            onClick={() => void load()}
            className="font-mono-tech inline-flex items-center gap-1.5 rounded-sm border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-3 py-1.5 text-xs text-[#00E5FF] uppercase hover:bg-[#00E5FF]/20"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      <HologramPanel
        title="Galactic Champions Podium"
        subtitle="Computed exclusively from persisted valid Stop Challenge results across the entire event (Mini-Games excluded)"
        accent
      >
        {loading ? (
          <LoadingState message="Computing Galactic Champions..." />
        ) : top3.length === 0 ? (
          <EmptyState
            title="No Stop Challenge Results Recorded"
            description="Global Top 3 Galactic Champions will populate automatically as heroes complete the Stop Challenge on stage."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-3">
            {top3.map((entry) => (
              <div
                key={entry.resultId}
                className="galactic-panel-accent corner-cut flex flex-col items-center gap-2 p-6 text-center"
              >
                <Award className="h-8 w-8 text-[#00E5FF]" />
                <span className="font-display text-2xl font-black text-[#00E5FF]">
                  #{entry.rank}
                </span>
                <h3 className="font-display text-lg font-bold text-[#F5F8FF]">
                  {entry.participantName}
                </h3>
                <p className="text-xs text-[#94A3B8]">{entry.department}</p>
                <p className="font-mono-tech mt-2 text-2xl font-bold text-[#D946EF]">
                  {entry.score} pts
                </p>
                <p className="font-mono-tech text-xs text-[#94A3B8]">
                  STOPPED AT {entry.displayValue.toFixed(3)}s
                </p>
              </div>
            ))}
          </div>
        )}
      </HologramPanel>
    </div>
  );
}
