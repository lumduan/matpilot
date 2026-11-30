import { describe, expect, it } from 'vitest';
import {
  contactWith,
  footprintOfRect,
  insideFootprint,
  rayEntry,
  type Footprint,
} from './footprint';

const box: Footprint = { cx: 500, cy: 300, halfL: 40, halfW: 60, turnDeg: 0, round: false };
const disc: Footprint = { cx: 500, cy: 300, halfL: 33, halfW: 33, turnDeg: 0, round: true };
const robotAt = (x: number, y: number, headingDeg = 0) => ({
  x,
  y,
  headingDeg,
  minX: -70,
  maxX: 130,
  minY: -60,
  maxY: 60,
});

describe('footprints (ADR 0020, step 13a)', () => {
  it('a mat rectangle is a box at its centre', () => {
    expect(footprintOfRect({ xMm: 100, yMm: 200, widthMm: 80, heightMm: 40 })).toEqual({
      cx: 140,
      cy: 220,
      halfL: 40,
      halfW: 20,
      turnDeg: 0,
      round: false,
    });
  });

  it('knows what is inside a turned box and a disc', () => {
    const turned = { ...box, turnDeg: 90 };
    expect(insideFootprint(box, { x: 535, y: 355 })).toBe(true);
    expect(insideFootprint(turned, { x: 535, y: 355 })).toBe(false);
    expect(insideFootprint(turned, { x: 555, y: 335 })).toBe(true);
    expect(insideFootprint(disc, { x: 520, y: 320 })).toBe(true);
    expect(insideFootprint(disc, { x: 530, y: 330 })).toBe(false);
  });

  it('finds where a ray enters', () => {
    expect(rayEntry(box, { x: 100, y: 300 }, 1, 0)).toBeCloseTo(360, 9);
    expect(rayEntry(box, { x: 100, y: 300 }, -1, 0)).toBeNull();
    expect(rayEntry(disc, { x: 100, y: 300 }, 1, 0)).toBeCloseTo(367, 9);
    expect(rayEntry({ ...box, turnDeg: 90 }, { x: 100, y: 300 }, 1, 0)).toBeCloseTo(340, 9);
    expect(rayEntry(box, { x: 500, y: 300 }, 1, 0)).toBe(0);
  });

  it('says how deep the robot is in a box face, and the way out', () => {
    // The robot's front (130 mm ahead) is 5 mm into the box's left face at x 460.
    const c = contactWith(robotAt(335, 300), box)!;
    expect(c.depth).toBeCloseTo(5, 9);
    expect(c.normal.x).toBeCloseTo(-1, 9);
    expect(c.normal.y).toBeCloseTo(0, 9);
    expect(c.face).toBe(true);
    expect(contactWith(robotAt(320, 300), box)).toBeNull();
  });

  it('a corner of the box in the robot’s side is not a face to square up on', () => {
    const turned = { ...box, turnDeg: 45 };
    const c = contactWith(robotAt(330, 300), turned)!;
    expect(c.face).toBe(false);
    expect(c.normal.x).toBeLessThan(-0.99);
    expect(c.depth).toBeGreaterThan(0);
  });

  it('a disc pushes the robot out away from its centre', () => {
    const c = contactWith(robotAt(345, 300), disc)!;
    expect(c.depth).toBeCloseTo(8, 9);
    expect(c.normal.x).toBeCloseTo(-1, 9);
    expect(c.face).toBe(false);
    expect(contactWith(robotAt(330, 300), disc)).toBeNull();
  });
});
