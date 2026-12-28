import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import { HologramPanel } from '../../components/ui/HologramPanel';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { updateEventConfig } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSystemStore } from '../../stores/useSystemStore';

export function EventControlPage() {
  const session = useAuthStore((s) => s.session);
  const { commandCenter, loading, refreshCommandCenter } = useSystemStore();

  const [eventName, setEventName] = useState('');
  const [eventCode, setEventCode] = useState('');
  const [theme, setTheme] = useState('GALACTIC_SCIFI');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (commandCenter?.event) {
      setEventName(commandCenter.event.eventName);
      setEventCode(commandCenter.event.eventCode);
      setTheme(commandCenter.event.theme);
    }
  }, [commandCenter?.event]);

  if (loading && !commandCenter) {
    return <LoadingState message="Loading event configuration..." />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      await updateEventConfig(session.csrfToken, { eventName, eventCode, theme });
      await refreshCommandCenter();
      setSavedNotice('Event configuration persisted to storage/data/event.json.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update event config');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#00E5FF] uppercase">
            Module 02 • Event Configuration
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-wider text-[#F5F8FF]">
            EVENT CONTROL
          </h1>
        </div>
        <StatusBadge
          label={`STATUS: ${commandCenter?.systemState.eventStatus ?? 'DRAFT'}`}
          tone="cyan"
        />
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}
      {savedNotice && (
        <div className="flex items-center gap-2 rounded-md border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-3 text-xs text-[#86EFAC]">
          <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
          <span>{savedNotice}</span>
        </div>
      )}

      <HologramPanel
        title="Primary Event Parameters"
        subtitle="Changes persist atomically and synchronize Presentation URL code"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="font-mono-tech block text-[11px] tracking-wider text-[#94A3B8] uppercase">
                Event Title
              </label>
              <input
                type="text"
                required
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="mt-1.5 w-full rounded-sm border border-[#00E5FF]/25 bg-[#050711] px-3 py-2 text-sm text-[#F5F8FF] outline-none focus:border-[#00E5FF]"
              />
            </div>

            <div>
              <label className="font-mono-tech block text-[11px] tracking-wider text-[#94A3B8] uppercase">
                Event Code (Presentation Route)
              </label>
              <input
                type="text"
                required
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className="font-mono-tech mt-1.5 w-full rounded-sm border border-[#00E5FF]/25 bg-[#050711] px-3 py-2 text-sm text-[#F5F8FF] outline-none focus:border-[#00E5FF]"
              />
            </div>
          </div>

          <div>
            <label className="font-mono-tech block text-[11px] tracking-wider text-[#94A3B8] uppercase">
              Visual Theme Profile
            </label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="mt-1.5 w-full rounded-sm border border-[#00E5FF]/25 bg-[#050711] px-3 py-2 text-sm text-[#F5F8FF] outline-none focus:border-[#00E5FF]"
            >
              <option value="GALACTIC_SCIFI">GALACTIC_SCIFI — Neon Cyan / Nebula Purple</option>
              <option value="DEEP_SPACE_HIGH_CONTRAST">DEEP_SPACE_HIGH_CONTRAST — Stage Optimized</option>
            </select>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="font-mono-tech inline-flex items-center gap-2 rounded-sm border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-5 py-2.5 text-xs font-semibold tracking-wider text-[#00E5FF] uppercase transition hover:bg-[#00E5FF]/25 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Persisting...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </HologramPanel>
    </div>
  );
}
