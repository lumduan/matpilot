import { describe, expect, it } from 'vitest';
import {
  COLUMN_MM,
  NOTCH,
  ROW_MM,
  SPINE_MM,
  ifShape,
  inset,
  outline,
  repeatShapes,
  stepShape,
  type Point,
} from './shapes';

/** The corners between two heights, in order of x. */
const between = (points: readonly Point[], top: number, bottom: number) =>
  points
    .filter(([, y]) => y >= top && y <= bottom)
    .map(([x, y]) => [x, y])
    .sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);

describe('the paper cards’ shapes (ADR 0053)', () => {
  it('are high enough for small hands and scissors', () => {
    expect(ROW_MM).toBeGreaterThanOrEqual(25);
    expect(NOTCH.to - NOTCH.from).toBeGreaterThanOrEqual(20);
  });

  it('fit: the bump of a card is the notch of the next', () => {
    const upper = stepShape(0, 0, 80);
    const lower = stepShape(0, ROW_MM, 80);
    const seam = [ROW_MM, ROW_MM + NOTCH.deep] as const;
    expect(between(upper, ...seam)).toEqual(between(lower, ...seam));
  });

  it('hold the cards inside “repeat” as those hold each other', () => {
    const [arm, foot] = repeatShapes(0, 0, 4);
    const right = COLUMN_MM;
    const first = stepShape(SPINE_MM, ROW_MM, right);
    const last = stepShape(SPINE_MM, 4 * ROW_MM, right);
    for (const point of first.slice(0, 6)) expect(arm).toContainEqual(point);
    for (const point of last.slice(6)) expect(foot).toContainEqual(point);
  });

  it('let the two halves of “repeat” meet, or lie over each other', () => {
    const [arm, foot] = repeatShapes(0, 0, 4);
    const lowest = Math.max(...arm.map(([, y]) => y));
    const highest = Math.min(...foot.map(([, y]) => y));
    expect(lowest).toBe(highest);
    // Over each other with one card inside: neither half reaches past the other's arm.
    expect(lowest).toBeLessThanOrEqual(3 * ROW_MM);
  });

  it('give “if” two mouths', () => {
    const shape = ifShape(0, 0, 2, 2);
    expect(Math.max(...shape.map(([, y]) => y))).toBe(7 * ROW_MM + NOTCH.deep);
    for (const point of stepShape(SPINE_MM, 4 * ROW_MM, COLUMN_MM).slice(0, 6)) {
      expect(shape).toContainEqual(point);
    }
  });

  it('keep the coloured edge clear of the scissors all round', () => {
    const cut = stepShape(0, 0, 80);
    const edge = inset(cut, 2);
    expect(edge[0]).toEqual([2, 2]);
    expect(edge).toHaveLength(cut.length);
    for (const [x, y] of edge) {
      expect(x).toBeGreaterThanOrEqual(2 - 1e-9);
      expect(x).toBeLessThanOrEqual(78 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(2 - 1e-9);
      expect(y).toBeLessThanOrEqual(ROW_MM + NOTCH.deep - 2 + 1e-9);
    }
    expect(outline(cut)).toMatch(/^M0 0L13 0L16\.5 4\.5/);
  });
});
