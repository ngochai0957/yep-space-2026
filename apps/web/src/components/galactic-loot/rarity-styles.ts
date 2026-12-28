import type { RewardRarity } from '@vacif/types';

export interface RarityVisualTheme {
  label: string;
  accentHex: string;
  borderClass: string;
  badgeClass: string;
  glowShadow: string;
}

const DEFAULT_THEME: RarityVisualTheme = {
  label: 'ARTIFACT',
  accentHex: '#00E5FF',
  borderClass: 'border-[#00E5FF]/45',
  badgeClass: 'border-[#00E5FF]/45 bg-[#00E5FF]/12 text-[#00E5FF]',
  glowShadow: '0 0 28px rgba(0, 229, 255, 0.22)',
};

const RARITY_MAP: Record<RewardRarity, RarityVisualTheme> = {
  COMMON: {
    label: 'COMMON',
    accentHex: '#00E5FF',
    borderClass: 'border-[#00E5FF]/45',
    badgeClass: 'border-[#00E5FF]/45 bg-[#00E5FF]/12 text-[#00E5FF]',
    glowShadow: '0 0 24px rgba(0, 229, 255, 0.2)',
  },
  RARE: {
    label: 'RARE',
    accentHex: '#397BFF',
    borderClass: 'border-[#397BFF]/60',
    badgeClass: 'border-[#397BFF]/60 bg-[#397BFF]/15 text-[#93C5FD]',
    glowShadow: '0 0 30px rgba(57, 123, 255, 0.3)',
  },
  EPIC: {
    label: 'EPIC',
    accentHex: '#8B5CF6',
    borderClass: 'border-[#8B5CF6]/65',
    badgeClass: 'border-[#8B5CF6]/60 bg-[#8B5CF6]/18 text-[#DDD6FE]',
    glowShadow: '0 0 36px rgba(139, 92, 246, 0.35)',
  },
  LEGENDARY: {
    label: 'LEGENDARY',
    accentHex: '#D946EF',
    borderClass: 'border-[#D946EF]/75',
    badgeClass: 'border-[#D946EF]/65 bg-[#D946EF]/18 text-[#F5D0FE]',
    glowShadow: '0 0 42px rgba(217, 70, 239, 0.42)',
  },
};

export function getRarityTheme(rarity?: RewardRarity | null): RarityVisualTheme {
  return rarity ? RARITY_MAP[rarity] : DEFAULT_THEME;
}
