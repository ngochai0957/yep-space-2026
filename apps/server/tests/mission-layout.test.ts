import { describe, expect, it } from 'vitest';
import { calculateMissionGalleryLayout } from '../../web/src/components/mission-selection/layout-calculator.js';

describe('Mission Gallery 2.0 — Dynamic 2:3 Auto-Layout Calculator (1920x1080)', () => {
  const viewport = { viewportWidth: 1920, viewportHeight: 1080 };

  it('fits 1, 2, and 3 missions in a large centered single-row layout', () => {
    for (const count of [1, 2, 3]) {
      const res = calculateMissionGalleryLayout({ count, ...viewport });
      expect(res.mode).toBe('fit');
      expect(res.rows).toBe(1);
      expect(res.columns).toBe(count);
      expect(res.density).toBe('large');
      expect(res.cardWidth).toBeGreaterThanOrEqual(270);
      expect(res.cardWidth / res.cardHeight).toBeCloseTo(2 / 3, 1);
    }
  });

  it('fits 4, 5, and 6 missions on one viewport in an adaptive 2-3 column grid', () => {
    for (const count of [4, 5, 6]) {
      const res = calculateMissionGalleryLayout({ count, ...viewport });
      expect(res.mode).toBe('fit');
      expect(res.rows).toBe(2);
      expect(res.columns).toBeLessThanOrEqual(3);
      expect(res.cardWidth).toBeGreaterThanOrEqual(215);
      expect(res.cardWidth / res.cardHeight).toBeCloseTo(2 / 3, 1);
    }
  });

  it('fits 9 missions in a 3x3 compact grid without dropping below readability floor', () => {
    const res = calculateMissionGalleryLayout({ count: 9, ...viewport });
    expect(res.mode).toBe('fit');
    expect(res.columns).toBe(3);
    expect(res.rows).toBe(3);
    expect(res.density).toBe('compact');
    expect(res.cardWidth).toBeGreaterThanOrEqual(164);
    expect(res.cardHeight).toBeGreaterThanOrEqual(246);
  });

  it('switches to horizontal scroll gallery mode for 12 and 20 missions instead of shrinking cards excessively', () => {
    for (const count of [12, 20]) {
      const res = calculateMissionGalleryLayout({ count, ...viewport });
      expect(res.mode).toBe('scroll');
      expect(res.rows).toBe(1);
      expect(res.cardWidth).toBeGreaterThanOrEqual(240);
      expect(res.cardHeight).toBeGreaterThanOrEqual(360);
      expect(res.cardsPerPage).toBeGreaterThanOrEqual(4);
    }
  });
});
