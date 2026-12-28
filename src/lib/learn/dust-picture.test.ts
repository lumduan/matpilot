import { afterEach, describe, expect, it, vi } from 'vitest';
import { dustPicture } from './dust-picture';
import type { Cleaning } from './tiles';

/** A canvas that only notes which squares were cleared and filled. */
function fakeCanvas() {
  const calls: string[] = [];
  const context = {
    fillStyle: '',
    clearRect: (x: number, y: number) => calls.push(`clear ${x},${y}`),
    fillRect: (x: number, y: number) => calls.push(`dust ${x - 1},${y - 1}`),
    beginPath: () => undefined,
    arc: () => undefined,
    fill: () => undefined,
  };
  const canvas = { width: 0, height: 0, getContext: () => context };
  vi.stubGlobal('document', { createElement: () => canvas });
  return { calls, canvas };
}

const cleaning: Cleaning = {
  floor: { xMm: 50, yMm: 50, columns: 2, rows: 2, sizeMm: 100 },
  tiles: [
    { column: 0, row: 0, xMm: 100, yMm: 100 },
    { column: 1, row: 1, xMm: 200, yMm: 200 },
  ],
  at: [1000, null],
};

afterEach(() => vi.unstubAllGlobals());

describe('the dust on the floor (project 6, ADR 0033)', () => {
  it('lies on each tile until the run has cleaned it, and comes back when the time goes back', () => {
    const { calls, canvas } = fakeCanvas();
    const dust = dustPicture(cleaning);
    expect([canvas.width, canvas.height]).toEqual([100, 100]);
    expect(dust.paint(0)).toBe(true);
    // The bottom-left tile is at the bottom of the canvas; the sofa's tiles are never painted.
    expect(calls).toEqual(['clear 0,50', 'dust 0,50', 'clear 50,0', 'dust 50,0']);
    calls.length = 0;
    expect(dust.paint(999)).toBe(false);
    expect(calls).toEqual([]);
    expect(dust.paint(1000)).toBe(true);
    expect(calls).toEqual(['clear 0,50']);
    calls.length = 0;
    expect(dust.paint(500)).toBe(true);
    expect(calls).toEqual(['clear 0,50', 'dust 0,50']);
  });
});
