import { describe, expect, it } from 'vitest';
import { overlaps, type Box } from './help/place';
import { inside, NOTE_GAP, NOTE_MARGIN, placeNote, rowOf } from './name-place';

const box = (left: number, top: number, width: number, height: number): Box => ({
  left,
  top,
  width,
  height,
});

const NOTE = { width: 300, height: 60 };
/** A laptop's blocks: right of the toolbox, under the buttons. */
const AREA = box(200, 150, 900, 550);

/** Where the note goes, as a box; it must be in the area and off the block's top row. */
function placed(name: Box, block: Box, area = AREA) {
  const spot = placeNote(NOTE, name, block, area);
  const note = { ...box(spot.left, spot.top, NOTE.width, NOTE.height) };
  expect(note.left).toBeGreaterThanOrEqual(area.left + NOTE_MARGIN);
  expect(note.top).toBeGreaterThanOrEqual(area.top + NOTE_MARGIN);
  expect(note.left + note.width).toBeLessThanOrEqual(area.left + area.width - NOTE_MARGIN);
  expect(note.top + note.height).toBeLessThanOrEqual(area.top + area.height - NOTE_MARGIN);
  expect(overlaps(note, rowOf(block, name))).toBe(false);
  return { ...spot, covers: overlaps(note, block) };
}

describe('where the note about a name goes', () => {
  it('above the block, along with the name', () => {
    const block = box(300, 400, 260, 90);
    expect(placed(box(380, 408, 90, 24), block)).toEqual({
      left: 380,
      top: 400 - NOTE_GAP - NOTE.height,
      side: 'above',
      covers: false,
    });
  });

  it('below the whole block when it is at the top', () => {
    const block = box(300, 170, 260, 200);
    expect(placed(box(380, 178, 90, 24), block)).toMatchObject({ side: 'below', covers: false });
  });

  it('beside the top row of a block as tall as its window', () => {
    expect(placed(box(380, 168, 90, 24), box(300, 160, 260, 900))).toMatchObject({
      side: 'right',
      left: 300 + 260 + NOTE_GAP,
      covers: false,
    });
    expect(placed(box(900, 168, 90, 24), box(800, 160, 260, 900))).toMatchObject({
      side: 'left',
      covers: false,
    });
  });

  it('over the blocks inside, never over the name, when nothing else has room', () => {
    const narrow = box(0, 150, 390, 500);
    expect(placed(box(100, 168, 90, 24), box(20, 160, 260, 900), narrow)).toMatchObject({
      side: 'inside',
      top: 160 + 40 + NOTE_GAP,
    });
  });

  it('inside the blocks’ part of the page, for a name at its right edge', () => {
    expect(placed(box(1040, 408, 90, 24), box(960, 400, 260, 90)).left).toBe(
      200 + 900 - NOTE_MARGIN - NOTE.width,
    );
  });
});

describe('a box inside another', () => {
  it('is their common part, or nothing', () => {
    expect(inside(box(-20, 10, 100, 40), box(0, 0, 60, 30))).toEqual(box(0, 10, 60, 20));
    expect(inside(box(200, 10, 100, 40), box(0, 0, 60, 30))).toMatchObject({ width: 0 });
  });
});
