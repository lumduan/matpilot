import { describe, expect, it } from 'vitest';
import { GAP, MARGIN, overlaps, placeCard, type Box, type Size } from './place';

const LAPTOP: Size = { width: 1366, height: 768 };
const CARD: Size = { width: 320, height: 330 };

const cardBox = (spot: { left: number; top: number }, card: Size = CARD): Box => ({
  left: spot.left,
  top: spot.top,
  ...card,
});

function inside(box: Box, view: Size): boolean {
  return (
    box.left >= MARGIN &&
    box.top >= MARGIN &&
    box.left + box.width <= view.width - MARGIN &&
    box.top + box.height <= view.height - MARGIN
  );
}

describe('placeCard', () => {
  it('puts the card below its block when there is room, by the pointer', () => {
    const block = { left: 700, top: 200, width: 260, height: 40 };
    const spot = placeCard(CARD, block, { x: 760, y: 220 }, LAPTOP);
    expect(spot).toEqual({ left: 760, top: 248, side: 'below' });
  });

  it('puts it above a block low on the screen (the maintainer’s screenshots of 2026-12-15)', () => {
    const block = { left: 738, top: 700, width: 286, height: 52 };
    const spot = placeCard(CARD, block, { x: 800, y: 720 }, LAPTOP);
    expect(spot.side).toBe('above');
    expect(spot.top).toBe(700 - GAP - CARD.height);
    expect(inside(cardBox(spot), LAPTOP)).toBe(true);
    expect(overlaps(cardBox(spot), block)).toBe(false);
  });

  it('goes beside the block when neither below nor above has room', () => {
    const view = { width: 1366, height: 420 };
    const block = { left: 100, top: 180, width: 200, height: 40 };
    const right = placeCard(CARD, block, { x: 150, y: 200 }, view);
    expect(right.side).toBe('right');
    expect(right.left).toBe(100 + 200 + GAP);
    expect(inside(cardBox(right), view)).toBe(true);
    const nearRight = { left: 1100, top: 180, width: 200, height: 40 };
    const left = placeCard(CARD, nearRight, { x: 1150, y: 200 }, view);
    expect(left.side).toBe('left');
    expect(left.left).toBe(1100 - GAP - CARD.width);
    expect(overlaps(cardBox(left), nearRight)).toBe(false);
  });

  it('keeps the card inside the window by the right edge', () => {
    const block = { left: 1200, top: 100, width: 150, height: 40 };
    const spot = placeCard(CARD, block, { x: 1300, y: 120 }, LAPTOP);
    expect(spot.side).toBe('below');
    expect(spot.left).toBe(LAPTOP.width - CARD.width - MARGIN);
  });

  it('keeps only the pointer’s row free on a block bigger than the window', () => {
    const block = { left: 0, top: -100, width: 1366, height: 1000 };
    const pointer = { x: 400, y: 300 };
    const spot = placeCard(CARD, block, pointer, LAPTOP);
    expect(spot.side).toBe('below');
    expect(inside(cardBox(spot), LAPTOP)).toBe(true);
    const row = { left: 0, top: pointer.y - 24, width: 1366, height: 48 };
    expect(overlaps(cardBox(spot), row)).toBe(false);
  });

  it('shows the top of a card bigger than the window', () => {
    const view = { width: 390, height: 300 };
    const spot = placeCard(
      CARD,
      { left: 20, top: 100, width: 200, height: 40 },
      { x: 60, y: 120 },
      view,
    );
    expect(spot.side).toBe('over');
    expect(spot.top).toBe(MARGIN);
    expect(spot.left).toBeGreaterThanOrEqual(MARGIN);
    expect(spot.left + CARD.width).toBeLessThanOrEqual(view.width - MARGIN);
  });

  it('never leaves the window nor covers its block, wherever the block is', () => {
    const views: Size[] = [
      { width: 1366, height: 768 },
      { width: 1366, height: 657 },
      { width: 1280, height: 800 },
      { width: 1920, height: 1080 },
      { width: 900, height: 560 },
    ];
    const cards: Size[] = [CARD, { width: 320, height: 420 }, { width: 280, height: 180 }];
    let placed = 0;
    for (const view of views) {
      for (const card of cards) {
        for (let top = -20; top < view.height; top += 37) {
          for (let left = 0; left < view.width; left += 91) {
            const block = { left, top, width: 240, height: 44 };
            const pointer = { x: left + 30, y: top + 20 };
            const spot = placeCard(card, block, pointer, view);
            const box = cardBox(spot, card);
            expect(inside(box, view)).toBe(true);
            if (spot.side !== 'over') expect(overlaps(box, block)).toBe(false);
            placed += 1;
          }
        }
      }
    }
    expect(placed).toBeGreaterThan(1000);
  });
});
