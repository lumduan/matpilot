import { describe, expect, it } from 'vitest';
import { contains, gapBetween, overlaps, place, rectCorners } from './rect';

const square = (x: number, y: number, size: number, degrees = 0) =>
  rectCorners({ minX: -size / 2, maxX: size / 2, minY: -size / 2, maxY: size / 2 }, degrees, {
    x,
    y,
  });

describe('rectangles', () => {
  it('turn counter-clockwise', () => {
    const p = place({ x: 10, y: 0 }, 90);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.y).toBeCloseTo(10, 9);
  });

  it('know when one lies inside another, turned or not', () => {
    const area = square(0, 0, 250);
    expect(contains(area, square(0, 0, 250))).toBe(true);
    expect(contains(area, square(0, 0, 200, 30))).toBe(false);
    expect(contains(area, square(0, 0, 170, 45))).toBe(true);
    expect(contains(area, square(10, 0, 240))).toBe(false);
  });

  it('know when two overlap, and that touching is not overlapping', () => {
    expect(overlaps(square(0, 0, 100), square(90, 0, 100))).toBe(true);
    expect(overlaps(square(0, 0, 100), square(100, 0, 100))).toBe(false);
    expect(overlaps(square(0, 0, 100), square(120, 0, 100, 45))).toBe(true);
    expect(overlaps(square(0, 0, 100), square(130, 0, 100, 45))).toBe(false);
  });

  it('know the gap between two, edge to edge, and none when they touch or overlap', () => {
    // One behind the other, 30 mm between the back of one and the front of the other.
    expect(gapBetween(square(0, 0, 100), square(130, 0, 100))).toBeCloseTo(30, 9);
    expect(gapBetween(square(0, 0, 100), square(100, 0, 100))).toBe(0);
    expect(gapBetween(square(0, 0, 100), square(50, 0, 100))).toBe(0);
    // Corner to corner, diagonally: 10 mm across each way.
    expect(gapBetween(square(0, 0, 100), square(110, 110, 100))).toBeCloseTo(Math.hypot(10, 10), 9);
    // A turned one's corner pointing at the other's edge.
    expect(gapBetween(square(0, 0, 100), square(150 + 50 * Math.SQRT2, 0, 100, 45))).toBeCloseTo(
      100,
      9,
    );
  });
});
