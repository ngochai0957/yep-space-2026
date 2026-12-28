import type { ReactNode } from 'react';

export interface MetricCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon?: ReactNode;
  accentTone?: 'cyan' | 'purple' | 'magenta' | 'success';
}

const ACCENT_TOP: Record<NonNullable<MetricCardProps['accentTone']>, string> = {
  cyan: 'border-t-[#00E5FF]',
  purple: 'border-t-[#8B5CF6]',
  magenta: 'border-t-[#D946EF]',
  success: 'border-t-[#22C55E]',
};

export function MetricCard({
  label,
  value,
  helper,
  icon,
  accentTone = 'cyan',
}: MetricCardProps) {
  return (
    <div
      className={`galactic-panel rounded-md border-t-2 p-4 transition hover:border-[#00E5FF]/40 ${ACCENT_TOP[accentTone]}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono-tech text-[11px] tracking-[0.14em] text-[#94A3B8] uppercase">
          {label}
        </p>
        {icon && <span className="text-[#00E5FF]/70">{icon}</span>}
      </div>
      <p className="font-display mt-2.5 text-3xl font-bold tracking-wide text-[#F5F8FF]">{value}</p>
      {helper && <p className="mt-1 text-xs text-[#94A3B8]">{helper}</p>}
    </div>
  );
}
