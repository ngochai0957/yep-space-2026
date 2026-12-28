import type { ReactNode } from 'react';

export interface CosmicBackgroundProps {
  showStarfield?: boolean;
  showOrbitalGrid?: boolean;
  showNebula?: boolean;
  className?: string;
  children: ReactNode;
}

export function CosmicBackground({
  showStarfield = true,
  showOrbitalGrid = true,
  showNebula = true,
  className = '',
  children,
}: CosmicBackgroundProps) {
  return (
    <div className={`bg-void-gradient relative min-h-screen w-full overflow-x-hidden ${className}`}>
      {showStarfield && (
        <div
          aria-hidden="true"
          className="bg-starfield pointer-events-none fixed inset-0 opacity-70"
        />
      )}
      {showOrbitalGrid && (
        <div
          aria-hidden="true"
          className="bg-orbital-grid pointer-events-none fixed inset-0 opacity-60"
        />
      )}
      {showNebula && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(0,229,255,0.06),transparent_55%)]"
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
