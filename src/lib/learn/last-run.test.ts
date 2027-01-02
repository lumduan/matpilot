import { describe, expect, it } from 'vitest';
import type { Frame } from '../sim/engine';
import { lastRunOf } from './last-run';
import { roomFor, wordPlace } from './last-run-picture';

/** A run through these places, a frame every 20 mm, standing at the end as it came, or as told. */
function run(places: readonly (readonly [number, number])[], endDeg?: number): Frame[] {
  const frames: Frame[] = [];
  let t = 0;
  const put = (xMm: number, yMm: number, headingDeg: number) => {
    frames.push({ t, pose: { xMm, yMm, headingDeg } });
    t += 20;
  };
  places.forEach(([x, y], k) => {
    const from = places[k - 1];
    if (!from) return put(x, y, 0);
    const far = Math.hypot(x - from[0], y - from[1]);
    const heading = (Math.atan2(y - from[1], x - from[0]) * 180) / Math.PI;
    const steps = Math.max(1, Math.round(far / 20));
    for (let n = 1; n <= steps; n += 1) {
      const share = n / steps;
      put(from[0] + (x - from[0]) * share, from[1] + (y - from[1]) * share, heading);
    }
  });
  if (endDeg !== undefined) put(places.at(-1)![0], places.at(-1)![1], endDeg);
  return frames;
}

const SQUARE = [
  [200, 200],
  [500, 200],
  [500, 500],
] as const;

describe('the last run on the mat', () => {
  it('is there when one number was changed: further along the same line', () => {
    const last = lastRunOf(
      run([
        [200, 200],
        [400, 200],
      ]),
      run([
        [200, 200],
        [500, 200],
      ]),
    );
    expect(last?.end).toMatchObject({ xMm: 400, yMm: 200 });
    expect(last?.line.at(-1)?.alongMm).toBeCloseTo(200);
  });

  it('is there when the robot came to the same place another way', () => {
    const straight = run(
      [
        [200, 200],
        [500, 500],
      ],
      90,
    );
    expect(lastRunOf(run(SQUARE), straight)).not.toBeNull();
    expect(lastRunOf(straight, run(SQUARE))).not.toBeNull();
  });

  it('is there when the robot only stands another way round', () => {
    expect(lastRunOf(run(SQUARE, 90), run(SQUARE, 180))).not.toBeNull();
  });

  it('is not there when the robot did the same', () => {
    expect(lastRunOf(run(SQUARE), run(SQUARE))).toBeNull();
    // 350 degrees and -10 are the same way round.
    expect(lastRunOf(run(SQUARE, 350), run(SQUARE, -10))).toBeNull();
    // A hair's breadth beside it.
    expect(lastRunOf(run(SQUARE), run(SQUARE.map(([x, y]) => [x + 4, y] as const)))).toBeNull();
  });

  it('is not there when the robot did not drive the last time', () => {
    expect(lastRunOf(run([[200, 200]]), run(SQUARE))).toBeNull();
    expect(lastRunOf(run([[200, 200]], 90), run(SQUARE))).toBeNull();
    expect(lastRunOf([], run(SQUARE))).toBeNull();
  });

  it('is there, whole, when the robot does not drive now', () => {
    expect(lastRunOf(run(SQUARE), run([[200, 200]]))?.line.length).toBeGreaterThan(20);
  });
});

describe('the room its picture takes', () => {
  const outline = { minX: -60, maxX: 90, minY: -70, maxY: 70 };
  const mat = { widthMm: 1200, heightMm: 800 };

  it('holds the line and the robot at its end, and no more', () => {
    const last = lastRunOf(run(SQUARE), run([[200, 200]]))!;
    const room = roomFor([last], outline, mat);
    expect(room.xMm).toBeLessThanOrEqual(193);
    expect(room.yMm).toBeLessThanOrEqual(193);
    // The robot looks up: its front, 90 mm, is over (500, 500), its side 70 mm to the right.
    expect(room.yMm + room.heightMm).toBeGreaterThanOrEqual(597);
    expect(room.yMm + room.heightMm).toBeLessThan(605);
    expect(room.xMm + room.widthMm).toBeGreaterThanOrEqual(577);
    expect(room.xMm + room.widthMm).toBeLessThan(585);
  });

  it('has its word under the outline of the robot, on the mat', () => {
    const last = lastRunOf(run(SQUARE), run([[200, 200]]))!;
    const place = wordPlace([last], outline, mat)!;
    // Looking up at (500, 500), the robot reaches 60 mm down from there.
    expect(place.xMm).toBeCloseTo(500, -1);
    expect(place.yMm).toBeLessThan(440);
    expect(place.yMm).toBeGreaterThan(420);
    const low = lastRunOf(
      run([
        [200, 500],
        [200, 40],
      ]),
      run([[200, 500]]),
    )!;
    expect(wordPlace([low], outline, mat)!.yMm).toBe(0);
  });

  it('has its word on the mat when the robot stopped far off it, or none', () => {
    const off = lastRunOf(
      run([
        [1000, 200],
        [1500, 200],
      ]),
      run([[1000, 200]]),
    )!;
    const place = wordPlace([off], outline, mat)!;
    expect(place.yMm).toBe(200);
    expect(place.xMm).toBeGreaterThan(1100);
    expect(place.xMm).toBeLessThan(1200);
    expect(wordPlace([{ ...off, line: [] }], outline, mat)).toBeNull();
  });

  it('never goes past the mat, where a robot that fell off it was', () => {
    const last = lastRunOf(
      run([
        [200, 200],
        [1190, 200],
      ]),
      run([[200, 200]]),
    )!;
    const room = roomFor([last], outline, mat);
    expect(room.xMm + room.widthMm).toBe(1200);
  });
});
