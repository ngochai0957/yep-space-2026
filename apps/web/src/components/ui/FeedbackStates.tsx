import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Synchronizing telemetry...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#00E5FF]" />
      <p className="font-mono-tech text-xs tracking-[0.18em] text-[#94A3B8] uppercase">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-[#00E5FF]/20 bg-[#0A1020]/60 px-6 py-10 text-center">
      <Inbox className="h-8 w-8 text-[#94A3B8]/70" />
      <h3 className="font-display mt-3 text-sm font-semibold tracking-wider text-[#F5F8FF] uppercase">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#94A3B8]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="font-mono-tech rounded-sm border border-[#EF4444]/50 px-3 py-1 text-xs tracking-wider text-[#FEE2E2] uppercase transition hover:bg-[#EF4444]/20"
        >
          Retry
        </button>
      )}
    </div>
  );
}
