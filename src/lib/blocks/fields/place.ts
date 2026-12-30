/**
 * Where a picker's window goes when Blockly's own place for it does not fit. Blockly opens a
 * drop-down below its field, or else above it; where neither has room inside the block area it
 * draws it outside, and the area hides what passes its edge: the window's title was cut off, and
 * once pushed back in, it lay on its own block. It goes beside the block instead, so that the
 * block can still be read, and over it only where neither side has room (a phone).
 *
 * Pure: ./common.ts measures the window, the block and the area, and moves the window.
 */

/** A box in the browser's window, in CSS pixels. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where the window goes; `arrow` is how far down its side the arrow to the field is. */
export interface PickerSpot {
  left: number;
  top: number;
  side: 'right' | 'left' | 'over';
  arrow: number;
}

/** Room kept free at the block area's edges. */
export const MARGIN = 8;
/** Room between the window and its block, enough for the arrow. */
export const GAP = 14;
/** The arrow's own size in Blockly, and how near the window's corner it may be. */
export const ARROW = 16;
const ARROW_INSET = 12;

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/** `null` when the window is wholly inside the area where it is. */
export function pickerSpot(box: Box, field: Box, block: Box, area: Box): PickerSpot | null {
  const right = area.left + area.width;
  const bottom = area.top + area.height;
  const inside =
    box.left >= area.left &&
    box.top >= area.top &&
    box.left + box.width <= right &&
    box.top + box.height <= bottom;
  if (inside) return null;

  // As much room above as below a window that is nearly as high as the area.
  const spare = Math.max(0, area.height - box.height);
  const edge = Math.min(MARGIN, spare / 2);
  const middle = field.top + field.height / 2;
  const top = clamp(middle - box.height / 2, area.top + edge, bottom - edge - box.height);
  const arrow = clamp(middle - top - ARROW / 2, ARROW_INSET, box.height - ARROW - ARROW_INSET);

  const toRight = Math.max(area.left, block.left + block.width) + GAP;
  if (toRight + box.width + MARGIN <= right) return { left: toRight, top, side: 'right', arrow };
  const toLeft = Math.min(right, block.left) - GAP - box.width;
  if (toLeft - MARGIN >= area.left) return { left: toLeft, top, side: 'left', arrow };
  const left = clamp(box.left, area.left, Math.max(area.left, right - box.width));
  return { left, top, side: 'over', arrow };
}
