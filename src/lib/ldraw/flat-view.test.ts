import { describe, expect, it } from 'vitest';
import { flatPlace } from './flat-view';

const MAT = { widthMm: 1200, heightMm: 900 };
const ROBOT = { xMm: 300, yMm: 200 };
/** Where a place on the mat is on the view, pixels. */
const at = (place: ReturnType<typeof flatPlace>, xMm: number, yMm: number) => ({
  x: place.left + xMm * place.scale,
  y: place.top + (MAT.heightMm - yMm) * place.scale,
});

describe('the view from above, drawn flat', () => {
  it.each([
    [944, 255],
    [358, 300],
    [600, 900],
  ])('keeps the whole mat in the middle of a view of %i by %i', (width, height) => {
    for (const view of ['whole', 'above'] as const) {
      const place = flatPlace(view, MAT, width, height, ROBOT);
      const low = at(place, 0, 0);
      const high = at(place, MAT.widthMm, MAT.heightMm);
      expect(low.x).toBeGreaterThan(0);
      expect(high.y).toBeGreaterThan(0);
      expect(high.x).toBeLessThan(width);
      expect(low.y).toBeLessThan(height);
      expect(low.x + high.x).toBeCloseTo(width);
      expect(low.y + high.y).toBeCloseTo(height);
    }
  });

  it('keeps the mat out from under the line of words, only where it would be', () => {
    // A phone: the mat fills the width, so it goes below the words.
    const phone = flatPlace('whole', MAT, 358, 300, ROBOT, { left: 130, bottom: 28 });
    expect(at(phone, 0, MAT.heightMm).y).toBeGreaterThanOrEqual(28);
    expect(at(phone, 0, 0).y).toBeLessThan(300);
    // A wide view: the words are beside it.
    const note = { left: 700, bottom: 28 };
    expect(flatPlace('whole', MAT, 944, 255, ROBOT, note)).toEqual(
      flatPlace('whole', MAT, 944, 255, ROBOT),
    );
  });

  it('follows the robot nearer, in the middle of the view', () => {
    const whole = flatPlace('whole', MAT, 944, 400, ROBOT);
    const follow = flatPlace('follow', MAT, 944, 400, ROBOT);
    expect(follow.scale).toBeGreaterThan(whole.scale);
    const robot = at(follow, ROBOT.xMm, ROBOT.yMm);
    expect(robot.x).toBeCloseTo(472);
    expect(robot.y).toBeCloseTo(200);
  });

  it('never goes farther than the whole mat to follow on a small mat', () => {
    const small = { widthMm: 400, heightMm: 300 };
    expect(flatPlace('follow', small, 800, 600, ROBOT)).toEqual(
      flatPlace('whole', small, 800, 600, ROBOT),
    );
  });
});
