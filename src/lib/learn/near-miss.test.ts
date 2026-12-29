/** A robot that stopped a little short of its place: what counts is its middle, and the page says so. */
import { describe, expect, it } from 'vitest';
import type { SimResult } from '../sim/runner';
import { checkRun, type Outline } from './check';
import { findLevel } from './projects';
import { GRID_LINE_SEEN, GRID_RGB, MAT_RGB, scenePixels } from './scene';

/** The claw robot's outline, mm (../robots/shape.ts). */
const OUTLINE: Outline = { minX: -92, maxX: 91.6, minY: -63, maxY: 63 };
const level = findLevel('moves-1')!;

const stopped = (xMm: number): SimResult => ({
  frames: [
    { t: 0, pose: { xMm: 250, yMm: 450, headingDeg: 0 } },
    { t: 1000, pose: { xMm, yMm: 450, headingDeg: 0 } },
  ],
  events: [],
  end: { reason: 'finished' },
  timeMs: 1000,
  sensorsMissing: [],
  wallContacts: [],
  physics: null,
  programDrive: null,
});
const goal = (xMm: number) =>
  checkRun(level, stopped(xMm), { blocks: [], loose: 0, hasStart: true }, OUTLINE).goals[0]!;

describe('level 1-1, a little short', () => {
  it('says it is the robot’s middle, once its front is on the green', () => {
    expect(goal(550)).toMatchObject({
      ok: false,
      message: 'The robot’s middle, between its wheels, stopped 50 mm from the Green house.',
    });
  });

  it('keeps to the short words while no part of the robot is there', () => {
    expect(goal(350).message).toBe('The robot stopped 25 cm from the Green house.');
  });

  it('passes with its middle in', () => {
    expect(goal(650).ok).toBe(true);
  });
});

describe('the grid', () => {
  /** The colours of a row of pixels across the grid's line at 100 mm, `perMm` pixels to a mm. */
  const across = (perMm: number, grid?: typeof GRID_LINE_SEEN) => {
    const { data, width } = scenePixels(level.scene, perMm, undefined, grid);
    const row = Math.round(50 * perMm);
    return Array.from({ length: 10 * perMm }, (_, k) => {
      const i = (row * width + 95 * perMm + k) * 4;
      return [data[i], data[i + 1], data[i + 2]].join(' ');
    });
  };

  it('is as thin as it was for the robot’s sensors', () => {
    const line = across(1);
    expect(line.filter((colour) => colour === GRID_RGB.join(' '))).toHaveLength(2);
    expect(line.filter((colour) => colour === MAT_RGB.join(' '))).toHaveLength(8);
  });

  it('is wide enough to be seen in the 3D view', () => {
    const line = across(2, GRID_LINE_SEEN);
    expect(line.filter((colour) => colour === GRID_LINE_SEEN.rgb.join(' '))).toHaveLength(6);
    expect(line.filter((colour) => colour === MAT_RGB.join(' '))).toHaveLength(14);
  });
});
