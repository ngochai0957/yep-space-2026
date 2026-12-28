import type { ReactNode } from 'react';

export interface HologramPanelProps {
  title?: string;
  subtitle?: string;
  accent?: boolean;
  cutCorners?: boolean;
  headerRight?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function HologramPanel({
  title,
  subtitle,
  accent = false,
  cutCorners = false,
  headerRight,
  className = '',
  children,
}: HologramPanelProps) {
  return (
    <section
      className={`${accent ? 'galactic-panel-accent' : 'galactic-panel'} ${
        cutCorners ? 'corner-cut' : 'rounded-md'
      } ${className}`}
    >
      {(title || headerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#00E5FF]/15 px-5 py-3.5">
          <div>
            {title && (
              <h2 className="font-display text-xs font-bold tracking-[0.2em] text-[#00E5FF] uppercase">
                {title}
              </h2>
            )}
            {subtitle && <p className="mt-0.5 text-xs text-[#94A3B8]">{subtitle}</p>}
          </div>
          {headerRight && <div className="flex items-center gap-2">{headerRight}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
