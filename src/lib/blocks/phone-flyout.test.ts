import { describe, expect, it } from 'vitest';
import { type FlyoutPart, inColumns } from './phone-flyout';

const block = (width: number, height = 48): FlyoutPart => ({ kind: 'block', width, height });
const label = (width: number): FlyoutPart => ({ kind: 'label', width, height: 20 });
const gap: FlyoutPart = { kind: 'gap', width: 24, height: 24 };

/** Every part but the gaps, as a rectangle. */
const boxes = (parts: readonly FlyoutPart[], height: number) =>
  inColumns(parts, height)
    .map(({ x, y }, index) => ({ x, y, ...parts[index]! }))
    .filter(({ kind }) => kind !== 'gap');

describe('a category’s blocks in columns', () => {
  it('puts a hint above its blocks, however long it is', () => {
    const [hint, first, second] = boxes([label(365), gap, block(230), gap, block(140)], 210);
    expect(hint).toMatchObject({ x: 0, y: 0 });
    expect(first).toMatchObject({ x: 0, y: 30 });
    expect(second).toMatchObject({ x: 0, y: 92 });
  });

  it('starts another column when one is full, past the widest block of it', () => {
    const [, , , fourth] = boxes([block(100), block(230), block(140), block(90)], 180);
    expect(fourth).toMatchObject({ x: 254, y: 0 });
  });

  it('starts the next hint’s blocks past the last ones, or past a longer hint', () => {
    const [, , second] = boxes([label(365), block(230), label(80), block(90)], 210);
    expect(second).toMatchObject({ x: 389, y: 0 });
    const [, , next] = boxes([label(80), block(230), label(80), block(90)], 210);
    expect(next).toMatchObject({ x: 254, y: 0 });
  });

  it('gives a block higher than the room a column of its own', () => {
    const [low, high, after] = boxes([block(100), block(150, 300), block(90)], 210);
    expect(low).toMatchObject({ x: 0, y: 0 });
    expect(high).toMatchObject({ x: 124, y: 0 });
    expect(after).toMatchObject({ x: 298, y: 0 });
  });

  it('puts two hints with nothing between them under one another', () => {
    const [one, two, first] = boxes([label(80), label(120), block(90)], 210);
    expect([one!.y, two!.y, first!.y]).toEqual([0, 30, 60]);
  });

  it('never lets two parts touch', () => {
    const parts = [
      label(300),
      block(200),
      block(120, 90),
      block(80),
      label(60),
      block(300),
      block(40, 260),
      block(70),
    ];
    const all = boxes(parts, 210);
    all.forEach((a, index) => {
      for (const b of all.slice(index + 1)) {
        const apart =
          a.x + a.width < b.x ||
          b.x + b.width < a.x ||
          a.y + a.height < b.y ||
          b.y + b.height < a.y;
        expect(apart).toBe(true);
      }
    });
  });
});
