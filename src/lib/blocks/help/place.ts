/**
 * Where a block's help card goes (the maintainer's ask of 2026-12-15): wholly inside the window,
 * and never over the block the pointer is on. Blockly 13 puts its tooltip box inside the
 * workspace, which cuts off whatever passes its edge, and its test for the bottom of the window
 * compares a point in the workspace with one in the page, so a card for a block low on the screen
 * ran off the bottom. The card is fixed to the window instead (src/app/globals.css) and placed
 * here: below the block, as before, or else above it, to its right, or to its left, the first
 * that fits.
 *
 * Pure: ./card.ts measures the card, the block and the window and moves the card.
 */

/** A box in the window, in CSS pixels. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Which side of the block the card went, or `over` when no side had room. */
export type Side = 'below' | 'above' | 'right' | 'left' | 'over';

export interface Spot {
  left: number;
  top: number;
  side: Side;
}

/** Room kept free at the window's edges. */
export const MARGIN = 8;
/** Room between the card and its block. */
export const GAP = 8;
/** How much of a very big block is kept free when no side of the whole block has room: the
 * pointer's row, about a block's height. */
export const ROW = 48;

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), Math.max(low, high));
}

/** The part of `box` inside the window (a box of no size when none of it is). */
function visible(box: Box, view: Size): Box {
  const left = clamp(box.left, 0, view.width);
  const top = clamp(box.top, 0, view.height);
  const right = clamp(box.left + box.width, 0, view.width);
  const bottom = clamp(box.top + box.height, 0, view.height);
  return { left, top, width: right - left, height: bottom - top };
}

/** The first side of `block` where the card fits in the window, if any. */
function besides(card: Size, block: Box, pointer: Point, view: Size): Spot | null {
  const across = clamp(pointer.x, MARGIN, view.width - card.width - MARGIN);
  const down = clamp(block.top, MARGIN, view.height - card.height - MARGIN);
  const fitsAcross = card.width <= view.width - 2 * MARGIN;
  const fitsDown = card.height <= view.height - 2 * MARGIN;
  const below = block.top + block.height + GAP;
  if (fitsAcross && below + card.height <= view.height - MARGIN) {
    return { left: across, top: below, side: 'below' };
  }
  const above = block.top - GAP - card.height;
  if (fitsAcross && above >= MARGIN) return { left: across, top: above, side: 'above' };
  const right = block.left + block.width + GAP;
  if (fitsDown && right + card.width <= view.width - MARGIN) {
    return { left: right, top: down, side: 'right' };
  }
  const left = block.left - GAP - card.width;
  if (fitsDown && left >= MARGIN) return { left, top: down, side: 'left' };
  return null;
}

/**
 * Where the card's top-left corner goes, in the window. `block` is the block's own shape (not the
 * blocks joined under it), `pointer` where the pointer rests, `view` the window without its
 * scroll bars. When no side of the block has room (a block bigger than the window), only the
 * pointer's row of it is kept free; when the card is bigger than the window, it is kept as far
 * inside as it goes, its top first.
 */
export function placeCard(card: Size, block: Box, pointer: Point, view: Size): Spot {
  const shown = visible(block, view);
  const whole = besides(card, shown, pointer, view);
  if (whole) return whole;
  const row = visible(
    { left: shown.left, top: pointer.y - ROW / 2, width: shown.width, height: ROW },
    view,
  );
  const part = besides(card, row, pointer, view);
  if (part) return part;
  return {
    left: clamp(pointer.x + GAP, MARGIN, view.width - card.width - MARGIN),
    top: clamp(pointer.y + GAP, MARGIN, view.height - card.height - MARGIN),
    side: 'over',
  };
}

/** Whether two boxes share any area (touching edges do not). */
export function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.left + b.width &&
    b.left < a.left + a.width &&
    a.top < b.top + b.height &&
    b.top < a.top + a.height
  );
}
