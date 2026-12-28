export type GalleryLayoutMode = 'fit' | 'scroll';
export type GalleryDensity = 'large' | 'standard' | 'compact';

export interface MissionGalleryLayoutInput {
  count: number;
  viewportWidth: number;
  viewportHeight: number;
  headerReservePx?: number;
  footerReservePx?: number;
  horizontalPaddingPx?: number;
  gapPx?: number;
}

export interface MissionGalleryLayoutResult {
  mode: GalleryLayoutMode;
  density: GalleryDensity;
  columns: number;
  rows: number;
  cardWidth: number;
  cardHeight: number;
  gapPx: number;
  containerMaxWidth: number;
  cardsPerPage: number;
}

const CARD_ASPECT_RATIO = 2 / 3; // Vertical collectible card ~2:3
const MAX_CARD_WIDTH = 340;
const MAX_CARD_HEIGHT = Math.round(MAX_CARD_WIDTH / CARD_ASPECT_RATIO); // 510
const MIN_FIT_CARD_WIDTH = 164;
const MIN_FIT_CARD_HEIGHT = Math.round(MIN_FIT_CARD_WIDTH / CARD_ASPECT_RATIO); // 246
const SCROLL_CARD_WIDTH = 280;
const SCROLL_CARD_HEIGHT = Math.round(SCROLL_CARD_WIDTH / CARD_ASPECT_RATIO); // 420

/**
 * Dynamic Auto-Layout Calculator for Mission Gallery 2.0:
 * - Calculates exact vertical 2:3 collectible card dimensions from actual available viewport space.
 * - Priority 1: Fit all active missions on one screen when readable (>= MIN_FIT_CARD_WIDTH x MIN_FIT_CARD_HEIGHT).
 * - Priority 2: If all cards cannot fit at a readable size, switch to `scroll` mode (draggable horizontal gallery)
 *   rather than shrinking cards excessively.
 */
export function calculateMissionGalleryLayout(
  input: MissionGalleryLayoutInput,
): MissionGalleryLayoutResult {
  const count = Math.max(0, Math.floor(input.count));
  const headerReserve = input.headerReservePx ?? 148;
  const footerReserve = input.footerReservePx ?? 126;
  const horizontalPadding = input.horizontalPaddingPx ?? 96;
  const gapPx = input.gapPx ?? 20;

  const availW = Math.max(320, input.viewportWidth - horizontalPadding);
  const availH = Math.max(260, input.viewportHeight - headerReserve - footerReserve);

  if (count === 0) {
    return {
      mode: 'fit',
      density: 'large',
      columns: 1,
      rows: 1,
      cardWidth: 320,
      cardHeight: 480,
      gapPx,
      containerMaxWidth: 360,
      cardsPerPage: 1,
    };
  }

  // Evaluate candidate column counts (capped at 3 for 1-9 cards to match 1-3 large / 4-6 3-col / 7-9 3x3)
  const maxCandidateCols = count <= 3 ? count : Math.min(3, count);
  let bestFit: {
    columns: number;
    rows: number;
    cardWidth: number;
    cardHeight: number;
    area: number;
  } | null = null;

  for (let cols = 1; cols <= maxCandidateCols; cols += 1) {
    const rows = Math.ceil(count / cols);
    const maxWByWidth = (availW - gapPx * (cols - 1)) / cols;
    const maxHByHeight = (availH - gapPx * (rows - 1)) / rows;
    const maxWByHeight = maxHByHeight * CARD_ASPECT_RATIO;

    const rawW = Math.min(maxWByWidth, maxWByHeight, MAX_CARD_WIDTH);
    const rawH = Math.min(rawW / CARD_ASPECT_RATIO, MAX_CARD_HEIGHT);
    const cardWidth = Math.floor(rawW);
    const cardHeight = Math.floor(rawH);

    if (cardWidth >= MIN_FIT_CARD_WIDTH && cardHeight >= MIN_FIT_CARD_HEIGHT) {
      const area = cardWidth * cardHeight;
      // Prefer largest readable card area; break ties toward fewer rows / balanced 3-col layout
      if (!bestFit || area > bestFit.area) {
        bestFit = { columns: cols, rows, cardWidth, cardHeight, area };
      }
    }
  }

  if (bestFit) {
    const density: GalleryDensity =
      bestFit.cardWidth >= 270 ? 'large' : bestFit.cardWidth >= 215 ? 'standard' : 'compact';
    const containerMaxWidth =
      bestFit.columns * bestFit.cardWidth + Math.max(0, bestFit.columns - 1) * gapPx;

    return {
      mode: 'fit',
      density,
      columns: bestFit.columns,
      rows: bestFit.rows,
      cardWidth: bestFit.cardWidth,
      cardHeight: bestFit.cardHeight,
      gapPx,
      containerMaxWidth,
      cardsPerPage: count,
    };
  }

  // Overflow: switch to horizontal draggable / swipeable / paginated gallery at comfortable readable size
  const scrollH = Math.min(SCROLL_CARD_HEIGHT, Math.max(MIN_FIT_CARD_HEIGHT, Math.floor(availH * 0.88)));
  const scrollW = Math.min(SCROLL_CARD_WIDTH, Math.floor(scrollH * CARD_ASPECT_RATIO));
  const cardsPerPage = Math.max(1, Math.floor((availW + gapPx) / (scrollW + gapPx)));

  return {
    mode: 'scroll',
    density: scrollW >= 250 ? 'standard' : 'compact',
    columns: count,
    rows: 1,
    cardWidth: scrollW,
    cardHeight: scrollH,
    gapPx,
    containerMaxWidth: availW,
    cardsPerPage,
  };
}
