import { describe, expect, it } from 'vitest';
import { type Box, GAP, MARGIN, pickerSpot } from './place';

/** The Blocks page's block area at 1280 × 720, and the port window with a robot's names. */
const AREA: Box = { left: 0, top: 187, width: 1280, height: 490 };
const WINDOW = { width: 417, height: 312 };
const box = (left: number, top: number, width: number, height: number): Box => ({
  left,
  top,
  width,
  height,
});
/** A block with its port letter near its left end, 38 high. */
const blockAt = (left: number, top: number, width = 380) => ({
  block: box(left, top, width, 38),
  field: box(left + 90, top + 6, 30, 26),
});

describe('where a picker’s window goes', () => {
  it('stays where Blockly put it when all of it is inside the area', () => {
    const { block, field } = blockAt(300, 230);
    expect(pickerSpot({ ...WINDOW, left: 200, top: 278 }, field, block, AREA)).toBeNull();
  });

  it('goes to the right of its block when its top would be cut off, the arrow at the field', () => {
    const { block, field } = blockAt(140, 388);
    const spot = pickerSpot({ ...WINDOW, left: 42, top: 62 }, field, block, AREA);
    expect(spot?.side).toBe('right');
    expect(spot?.left).toBe(140 + 380 + GAP);
    expect(spot!.top).toBeGreaterThanOrEqual(AREA.top + MARGIN);
    expect(spot!.top + WINDOW.height).toBeLessThanOrEqual(AREA.top + AREA.height - MARGIN);
    expect(spot!.top + spot!.arrow + 8).toBe(field.top + field.height / 2);
  });

  it('goes to the left where the right has no room, and over the block where neither has', () => {
    const far = blockAt(800, 400);
    const cut = { ...WINDOW, left: 700, top: 74 };
    const left = pickerSpot(cut, far.field, far.block, AREA);
    expect(left?.side).toBe('left');
    expect(left!.left + WINDOW.width + GAP).toBe(800);

    const phone = box(0, 300, 390, 400);
    const { block, field } = blockAt(60, 470, 320);
    const over = pickerSpot({ width: 330, height: 340, left: -20, top: 114 }, field, block, phone);
    expect(over).toMatchObject({ side: 'over', left: 0 });
    expect(over!.top).toBeGreaterThanOrEqual(phone.top + MARGIN);
    expect(over!.top + 340).toBeLessThanOrEqual(700 - MARGIN);
  });

  it('is never outside the area, whatever the block’s place and the area’s height', () => {
    for (const height of [170, 240, 330, 490, 800]) {
      const area = { ...AREA, height };
      const size = { width: 417, height: Math.min(312, height - 6) };
      for (let left = -300; left <= 1300; left += 130) {
        for (let top = area.top - 60; top <= area.top + height + 40; top += 45) {
          const { block, field } = blockAt(left, top);
          for (const at of [top + 54, top - size.height - 16]) {
            const from = { ...size, left: Math.max(0, left - 60), top: at };
            const spot = pickerSpot(from, field, block, area) ?? from;
            const where = `${left}, ${top} in ${height}`;
            expect(spot.top, where).toBeGreaterThanOrEqual(area.top);
            expect(spot.top + size.height, where).toBeLessThanOrEqual(area.top + height);
            expect(spot.left, where).toBeGreaterThanOrEqual(area.left);
            expect(spot.left + size.width, where).toBeLessThanOrEqual(area.left + area.width);
          }
        }
      }
    }
  });
});
