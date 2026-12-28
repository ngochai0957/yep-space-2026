import {
  Compass,
  Cpu,
  Crosshair,
  Flame,
  Orbit,
  Radio,
  Rocket,
  Shield,
  Sparkles,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { MissionDifficulty } from '@vacif/types';

export const MISSION_ICON_MAP: Record<string, LucideIcon> = {
  target: Target,
  zap: Zap,
  shield: Shield,
  rocket: Rocket,
  compass: Compass,
  flame: Flame,
  cpu: Cpu,
  radio: Radio,
  sparkles: Sparkles,
  crosshair: Crosshair,
  orbit: Orbit,
  trophy: Trophy,
};

export const MISSION_ICON_OPTIONS: readonly { key: string; label: string }[] = [
  { key: 'target', label: 'Target' },
  { key: 'zap', label: 'Energy' },
  { key: 'shield', label: 'Shield' },
  { key: 'rocket', label: 'Rocket' },
  { key: 'compass', label: 'Compass' },
  { key: 'flame', label: 'Flame' },
  { key: 'cpu', label: 'Cyber Core' },
  { key: 'radio', label: 'Signal' },
  { key: 'sparkles', label: 'Cosmic' },
  { key: 'crosshair', label: 'Precision' },
  { key: 'orbit', label: 'Orbit' },
  { key: 'trophy', label: 'Champion' },
] as const;

export function MissionIcon({
  iconName,
  className = 'h-6 w-6',
}: {
  iconName?: string | null;
  className?: string;
}) {
  const key = iconName?.toLowerCase() ?? 'target';
  const Icon = MISSION_ICON_MAP[key] ?? Target;
  return <Icon className={className} />;
}

export function getDifficultyBadgeStyle(difficulty: MissionDifficulty): {
  label: string;
  className: string;
} {
  switch (difficulty) {
    case 'EASY':
      return {
        label: 'EASY',
        className: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300',
      };
    case 'MEDIUM':
      return {
        label: 'MEDIUM',
        className: 'border-sky-400/45 bg-sky-500/15 text-sky-300',
      };
    case 'HARD':
      return {
        label: 'HARD',
        className: 'border-violet-400/50 bg-violet-500/18 text-violet-200',
      };
    case 'EXTREME':
      return {
        label: 'EXTREME',
        className: 'border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200',
      };
  }
}

export function formatMissionDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}
