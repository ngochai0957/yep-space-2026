export type StatusTone = 'cyan' | 'success' | 'warning' | 'danger' | 'purple' | 'neutral';

const TONE_CLASSES: Record<StatusTone, string> = {
  cyan: 'border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF]',
  success: 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]',
  warning: 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]',
  danger: 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]',
  purple: 'border-[#8B5CF6]/40 bg-[#8B5CF6]/10 text-[#C4B5FD]',
  neutral: 'border-[#94A3B8]/30 bg-[#101A35]/80 text-[#94A3B8]',
};

const DOT_CLASSES: Record<StatusTone, string> = {
  cyan: 'bg-[#00E5FF]',
  success: 'bg-[#22C55E]',
  warning: 'bg-[#F59E0B]',
  danger: 'bg-[#EF4444]',
  purple: 'bg-[#8B5CF6]',
  neutral: 'bg-[#94A3B8]',
};

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  pulse?: boolean;
}

export function StatusBadge({ label, tone = 'neutral', pulse = false }: StatusBadgeProps) {
  return (
    <span
      className={`font-mono-tech inline-flex items-center gap-2 rounded-sm border px-2.5 py-1 text-[11px] font-medium tracking-wider uppercase ${TONE_CLASSES[tone]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]} ${pulse ? 'animate-pulse' : ''}`}
      />
      {label}
    </span>
  );
}
