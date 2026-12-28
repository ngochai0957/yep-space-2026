import type { HeroAvatarAssetRecord, StageHeroCardSummary } from '@vacif/types';

export const AAA_SPACE_BACKDROP_URL = '/assets/hero-arena/space-bg.jpg';

/**
 * Fallback Cyberpunk Hero Avatar Catalog (mirrors storage/data/hero-avatars.json).
 * Strictly full-helmet sci-fi/cyberpunk warriors — ZERO realistic human faces.
 */
export const FALLBACK_CYBERPUNK_AVATARS: readonly HeroAvatarAssetRecord[] = [
  { id: 'cyber-hero-01', name: 'Cyber Warrior', archetype: 'Cyber Warrior', imagePath: '/assets/hero-avatars/v1/cyber-hero-01.jpg', accentColor: '#00E5FF', version: 1, active: true },
  { id: 'cyber-hero-02', name: 'Neon Guardian', archetype: 'Neon Guardian', imagePath: '/assets/hero-avatars/v1/cyber-hero-02.jpg', accentColor: '#D946EF', version: 1, active: true },
  { id: 'cyber-hero-03', name: 'Galactic Sentinel', archetype: 'Galactic Sentinel', imagePath: '/assets/hero-avatars/v1/cyber-hero-03.jpg', accentColor: '#38BDF8', version: 1, active: true },
  { id: 'cyber-hero-04', name: 'Shadow Operative', archetype: 'Shadow Operative', imagePath: '/assets/hero-avatars/v1/cyber-hero-04.jpg', accentColor: '#8B5CF6', version: 1, active: true },
  { id: 'cyber-hero-05', name: 'Quantum Soldier', archetype: 'Quantum Soldier', imagePath: '/assets/hero-avatars/v1/cyber-hero-05.jpg', accentColor: '#00E5FF', version: 1, active: true },
  { id: 'cyber-hero-06', name: 'Mecha Defender', archetype: 'Mecha Defender', imagePath: '/assets/hero-avatars/v1/cyber-hero-06.jpg', accentColor: '#3B82F6', version: 1, active: true },
  { id: 'cyber-hero-07', name: 'Cosmic Ranger', archetype: 'Cosmic Ranger', imagePath: '/assets/hero-avatars/v1/cyber-hero-07.jpg', accentColor: '#A855F7', version: 1, active: true },
  { id: 'cyber-hero-08', name: 'Energy Knight', archetype: 'Energy Knight', imagePath: '/assets/hero-avatars/v1/cyber-hero-08.jpg', accentColor: '#06B6D4', version: 1, active: true },
  { id: 'cyber-hero-09', name: 'Void Striker', archetype: 'Void Striker', imagePath: '/assets/hero-avatars/v1/cyber-hero-09.jpg', accentColor: '#C026D3', version: 1, active: true },
  { id: 'cyber-hero-10', name: 'Nova Vanguard', archetype: 'Nova Vanguard', imagePath: '/assets/hero-avatars/v1/cyber-hero-10.jpg', accentColor: '#0EA5E9', version: 1, active: true },
  { id: 'cyber-hero-11', name: 'Plasma Warden', archetype: 'Plasma Warden', imagePath: '/assets/hero-avatars/v1/cyber-hero-11.jpg', accentColor: '#6366F1', version: 1, active: true },
  { id: 'cyber-hero-12', name: 'Astral Ronin', archetype: 'Astral Ronin', imagePath: '/assets/hero-avatars/v1/cyber-hero-12.jpg', accentColor: '#EC4899', version: 1, active: true },
] as const;

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Resolves a participant's standardized Cyberpunk Hero Avatar asset:
 * 1. If participant has a persisted `avatarAssetId`, returns that exact asset from catalog.
 * 2. Otherwise deterministically maps participant employeeCode/id to a stable Cyberpunk Hero
 *    so existing records always remain valid and never change across page reloads.
 */
export function resolveCyberpunkAvatar(
  hero: Pick<StageHeroCardSummary, 'id' | 'employeeCode' | 'fullName' | 'avatarAssetId'>,
  catalog?: readonly HeroAvatarAssetRecord[],
  fallbackIndex = 0,
): HeroAvatarAssetRecord {
  const list = catalog && catalog.length > 0 ? catalog : FALLBACK_CYBERPUNK_AVATARS;

  if (hero.avatarAssetId) {
    const matched = list.find((a) => a.id === hero.avatarAssetId);
    if (matched) return matched;
  }

  const digits = hero.employeeCode?.match(/\d+/)?.[0];
  const idx = digits
    ? Math.abs(Number.parseInt(digits, 10) - 1) % list.length
    : stableHash(hero.id || hero.fullName || String(fallbackIndex)) % list.length;

  return list[idx] ?? FALLBACK_CYBERPUNK_AVATARS[0]!;
}
