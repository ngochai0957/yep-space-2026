import type { HeroAvatarAssetRecord } from '@vacif/types';

export const DEFAULT_HERO_AVATAR_ID = 'cyber-hero-01';

/**
 * Standardized Cyberpunk / Sci-Fi Full-Helmet Hero Avatar Collection (12 archetypes).
 * Stored in JSON storage (hero-avatars.json) with versioned asset paths — never base64.
 */
export const DEFAULT_HERO_AVATARS: HeroAvatarAssetRecord[] = [
  {
    id: 'cyber-hero-01',
    name: 'Cyber Warrior',
    archetype: 'Cyber Warrior',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-01.jpg',
    accentColor: '#00E5FF',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-02',
    name: 'Neon Guardian',
    archetype: 'Neon Guardian',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-02.jpg',
    accentColor: '#D946EF',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-03',
    name: 'Galactic Sentinel',
    archetype: 'Galactic Sentinel',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-03.jpg',
    accentColor: '#38BDF8',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-04',
    name: 'Shadow Operative',
    archetype: 'Shadow Operative',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-04.jpg',
    accentColor: '#8B5CF6',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-05',
    name: 'Quantum Soldier',
    archetype: 'Quantum Soldier',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-05.jpg',
    accentColor: '#00E5FF',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-06',
    name: 'Mecha Defender',
    archetype: 'Mecha Defender',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-06.jpg',
    accentColor: '#3B82F6',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-07',
    name: 'Cosmic Ranger',
    archetype: 'Cosmic Ranger',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-07.jpg',
    accentColor: '#A855F7',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-08',
    name: 'Energy Knight',
    archetype: 'Energy Knight',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-08.jpg',
    accentColor: '#06B6D4',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-09',
    name: 'Void Striker',
    archetype: 'Void Striker',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-09.jpg',
    accentColor: '#C026D3',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-10',
    name: 'Nova Vanguard',
    archetype: 'Nova Vanguard',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-10.jpg',
    accentColor: '#0EA5E9',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-11',
    name: 'Plasma Warden',
    archetype: 'Plasma Warden',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-11.jpg',
    accentColor: '#6366F1',
    version: 1,
    active: true,
  },
  {
    id: 'cyber-hero-12',
    name: 'Astral Ronin',
    archetype: 'Astral Ronin',
    imagePath: '/assets/hero-avatars/v1/cyber-hero-12.jpg',
    accentColor: '#EC4899',
    version: 1,
    active: true,
  },
];

export function pickDefaultAvatarAssetId(seedText: string, catalog: HeroAvatarAssetRecord[]): string {
  const active = catalog.filter((a) => a.active);
  if (active.length === 0) return DEFAULT_HERO_AVATAR_ID;
  const digits = seedText.match(/\d+/)?.[0];
  if (digits) {
    const idx = Math.abs(Number.parseInt(digits, 10) - 1) % active.length;
    return active[idx]?.id ?? DEFAULT_HERO_AVATAR_ID;
  }
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return active[(hash >>> 0) % active.length]?.id ?? DEFAULT_HERO_AVATAR_ID;
}
