/**
 * Where the note about a name goes (./name-note.ts): beside the block being named, never over it,
 * and inside the blocks' own part of the page, so it covers neither a level's goal nor Run.
 *
 * Above the block first: a "define" block starts a stack, so there is room, and its name is in
 * its top row. Then below the whole block, to the right of its top row, or to the left. A block
 * bigger than its window leaves only the blocks inside it: the note goes over those, under the
 * name.
 *
 * Pure: ./name-field.ts measures.
 */
import type { Box, Size } from './help/place';

/** Room kept free at the edges, and between the note and the block. */
export const NOTE_MARGIN = 6;
export const NOTE_GAP = 8;

export type NoteSide = 'above' | 'below' | 'right' | 'left' | 'inside';

export interface NoteSpot {
  readonly left: number;
  readonly top: number;
  readonly side: NoteSide;
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), Math.max(low, high));

/** The part of `box` inside `other`. */
export function inside(box: Box, other: Box): Box {
  const left = clamp(box.left, other.left, other.left + other.width);
  const top = clamp(box.top, other.top, other.top + other.height);
  const right = clamp(box.left + box.width, left, other.left + other.width);
  const bottom = clamp(box.top + box.height, top, other.top + other.height);
  return { left, top, width: right - left, height: bottom - top };
}

/** The row of `block` its name is in: as much room under the name as there is over it. */
export function rowOf(block: Box, name: Box): Box {
  const over = Math.max(0, name.top - block.top);
  return { ...block, height: Math.min(block.height, over + name.height + over) };
}

/**
 * Where the note's top-left corner goes, in the window. `name` is the name's box on the block,
 * `block` the block's own shape, `area` the part of the window the blocks are in.
 */
export function placeNote(note: Size, name: Box, block: Box, area: Box): NoteSpot {
  const row = rowOf(block, name);
  const low = { left: area.left + NOTE_MARGIN, top: area.top + NOTE_MARGIN };
  const high = {
    left: area.left + area.width - NOTE_MARGIN - note.width,
    top: area.top + area.height - NOTE_MARGIN - note.height,
  };
  const across = clamp(name.left, low.left, high.left);
  const down = clamp(row.top, low.top, high.top);
  const above = row.top - NOTE_GAP - note.height;
  if (above >= low.top) return { left: across, top: Math.min(above, high.top), side: 'above' };
  const below = block.top + block.height + NOTE_GAP;
  if (below <= high.top) return { left: across, top: below, side: 'below' };
  const right = row.left + row.width + NOTE_GAP;
  if (right <= high.left) return { left: right, top: down, side: 'right' };
  const left = row.left - NOTE_GAP - note.width;
  if (left >= low.left) return { left, top: down, side: 'left' };
  const under = row.top + row.height + NOTE_GAP;
  return { left: across, top: clamp(under, low.top, high.top), side: 'inside' };
}
