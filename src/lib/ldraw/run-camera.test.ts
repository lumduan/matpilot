import { describe, expect, it } from 'vitest';
import {
  CLOSEST_MM,
  MAX_POLAR,
  cameraPlace,
  farthest,
  keepOnMat,
  matBounds,
  type CameraView,
  type Vec3,
} from './run-camera';

const FOV = 40;

const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The angle between straight down onto `target` and the camera at `position`, radians. */
const polar = (target: Vec3, position: Vec3) =>
  Math.acos((position[1] - target[1]) / distance(target, position));

describe('the 3D view’s camera limits', () => {
  it('keep the middle of the view on the mat, on its floor', () => {
    const bounds = matBounds(1200, 800);
    expect(keepOnMat([600, 0, -400], bounds)).toEqual([600, 0, -400]);
    // Dragged far off to the right and below the mat's near edge, and lifted.
    expect(keepOnMat([5000, 300, 900], bounds)).toEqual([1200, 0, 0]);
    // Off to the left and beyond the far edge.
    expect(keepOnMat([-40, -50, -3000], bounds)).toEqual([0, 0, -800]);
  });

  it('let the camera go farther in a narrow view, so the whole mat still fits across it', () => {
    const wide = farthest(1200, 800, 16 / 9, FOV);
    const upright = farthest(1200, 800, 9 / 16, FOV);
    expect(upright).toBeGreaterThan(wide);
    // A wide view is limited by its height: the mat's depth fits 1.6 times over at the farthest.
    expect(wide).toBeCloseTo((1.6 * 800) / 2 / Math.tan((FOV * Math.PI) / 360), 6);
    // An upright one by its width.
    const across = Math.tan((FOV * Math.PI) / 360) * (9 / 16);
    expect(upright).toBeCloseTo((1.6 * 1200) / 2 / across, 6);
    // A view of no size yet (aspect NaN or 0) is taken as square.
    expect(farthest(1200, 800, Number.NaN, FOV)).toBe(farthest(1200, 800, 1, FOV));
    expect(farthest(1200, 800, 0, FOV)).toBe(farthest(1200, 800, 1, FOV));
  });

  it('let the camera go a little way back even over a tiny mat', () => {
    expect(farthest(200, 150, 1.5, FOV)).toBe(1200);
  });

  it('let the camera go a little past “From above”, even over a long, narrow mat', () => {
    const above = cameraPlace('above', 1600, 400, { xMm: 800, yMm: 200, headingDeg: 0 });
    expect(farthest(1600, 400, 2.5, FOV)).toBeGreaterThan(above.position[1]);
  });

  it('keep the camera above the mat, never edge on', () => {
    expect(MAX_POLAR).toBeLessThan(Math.PI / 2);
    expect((MAX_POLAR * 180) / Math.PI).toBeCloseTo(81, 6);
  });

  // Every view a Learn level's buttons choose is inside the limits, so choosing one never jumps.
  // The course's mats (1200 × 900, 1600 × 900, the competition tables' 2362 × 1143), and a small
  // and a long one such as a level made on the page might have.
  const mats: readonly (readonly [number, number])[] = [
    [1200, 900],
    [1600, 900],
    [2362, 1143],
    [600, 400],
    [1600, 400],
  ];
  // From a phone held upright to the Learn page's wide, short view on a laptop.
  const aspects = [9 / 16, 1, 1.4, 16 / 9, 3];
  const views: readonly CameraView[] = ['whole', 'above', 'follow'];

  it.each(mats)('put each view of a %i × %i mm mat inside the limits', (W, H) => {
    const robots = [
      { xMm: W / 2, yMm: H / 2, headingDeg: 0 },
      // In a corner, facing out of the mat: the follow view looks at the edge.
      { xMm: W - 50, yMm: H - 50, headingDeg: 45 },
      { xMm: 60, yMm: 60, headingDeg: -135 },
    ];
    const bounds = matBounds(W, H);
    for (const view of views) {
      for (const robot of robots) {
        const { target, position } = cameraPlace(view, W, H, robot);
        expect(keepOnMat(target, bounds)).toEqual(target);
        expect(polar(target, position)).toBeLessThanOrEqual(MAX_POLAR);
        expect(distance(target, position)).toBeGreaterThanOrEqual(CLOSEST_MM);
        for (const aspect of aspects) {
          expect(distance(target, position)).toBeLessThanOrEqual(farthest(W, H, aspect, FOV));
        }
      }
    }
  });

  it('follow the robot from behind it, looking the way it faces', () => {
    const { target, position } = cameraPlace('follow', 1200, 800, {
      xMm: 400,
      yMm: 300,
      headingDeg: 90,
    });
    // Facing up the mat (MAT +y is three.js −z): it looks 160 mm ahead, from 420 mm behind.
    expect(target[0]).toBeCloseTo(400, 6);
    expect(target[2]).toBeCloseTo(-460, 6);
    expect(position[0]).toBeCloseTo(400, 6);
    expect(position[2]).toBeCloseTo(120, 6);
    expect(position[1]).toBe(300);
  });
});
