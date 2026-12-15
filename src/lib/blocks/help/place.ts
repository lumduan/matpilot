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

/**
 * On a touch screen the card is a sheet (./sheet.ts, the maintainer's ask of 2026-12-15): across
 * the bottom of a narrow window, or across the top when the bottom would cover the block; in a
 * window this wide or wider, a card beside the block as the pointer's is.
 */
export const SHEET_WIDE = 700;

/** Where a sheet goes: `bottom` or `top` across a narrow window, `float` beside the block. */
export type SheetSide = 'bottom' | 'top' | 'float';

export interface SheetSpot {
  side: SheetSide;
  left: number;
  top: number;
}

/** Where the sheet goes for `block` (its own shape) in the window, `sheet` its measured size. */
export function placeSheet(sheet: Size, block: Box, pointer: Point, view: Size): SheetSpot {
  if (view.width >= SHEET_WIDE) {
    const spot = placeCard(sheet, block, pointer, view);
    return { side: 'float', left: spot.left, top: spot.top };
  }
  const shown = visible(block, view);
  const bottomTop = Math.max(0, view.height - sheet.height);
  // How much of the block each side would cover (none when it stays clear by GAP).
  const underBottom = Math.max(0, shown.top + shown.height + GAP - bottomTop);
  const underTop = Math.max(0, Math.min(sheet.height, view.height) + GAP - shown.top);
  if (underBottom === 0 || underBottom <= underTop)
    return { side: 'bottom', left: 0, top: bottomTop };
  return { side: 'top', left: 0, top: 0 };
}

/** The smallest a sheet is made, so its card still shows its picture and title. */
export const SHEET_LEAST = 220;

/**
 * How tall a sheet across a narrow window may be so that one side of `block` always stays clear:
 * at most half of what the block leaves, less the gaps (an 844 px phone with a 42 px block: 393 px).
 * The card scrolls inside the sheet when it is taller.
 */
export function sheetMaxHeight(block: Box, view: Size): number {
  const shown = visible(block, view);
  return Math.max(SHEET_LEAST, Math.floor((view.height - shown.height - 2 * GAP) / 2));
}
