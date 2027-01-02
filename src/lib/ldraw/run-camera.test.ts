import { describe, expect, it } from 'vitest';
import {
  CLOSEST_MM,
  MAX_POLAR,
  cameraPlace,
  farthest,
  fitView,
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

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v: Vec3): Vec3 => {
  const length = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / length, v[1] / length, v[2] / length];
};

/**
 * Where `point` is in a view `aspect` wide, as three.js draws it with the camera at `position`
 * looking at `target` (OrbitControls' lookAt, +y up): −1 to 1 across the view (left to right)
 * and up it (bottom to top); in sight when both are in that range. Worked out here on its own,
 * not with run-camera.ts's arithmetic, so the test checks that too.
 */
function onScreen(
  point: Vec3,
  target: Vec3,
  position: Vec3,
  aspect: number,
): { x: number; y: number } {
  const back = unit(minus(position, target));
  const right = unit(cross([0, 1, 0], back));
  const up = cross(back, right);
  const v = minus(point, position);
  const depth = -dot(v, back);
  const tangent = Math.tan((FOV * Math.PI) / 360);
  return { x: dot(v, right) / (depth * tangent * aspect), y: dot(v, up) / (depth * tangent) };
}

/** The mat's four corners on the floor, three.js coordinates. */
const corners = (W: number, H: number): Vec3[] => [
  [0, 0, 0],
  [W, 0, 0],
  [0, 0, -H],
  [W, 0, -H],
];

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
    for (const aspect of [2.5, 1, 9 / 16]) {
      const above = cameraPlace(
        'above',
        1600,
        400,
        { xMm: 800, yMm: 200, headingDeg: 0 },
        aspect,
        FOV,
      );
      expect(farthest(1600, 400, aspect, FOV)).toBeGreaterThan(
        distance(above.target, above.position),
      );
    }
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
  // From a phone held upright, and a guide level's view taller than it is wide (0.82, P1-5 at
  // 1280 × 800 on 2026-12-16), to the Learn page's wide, short views on a laptop (3.8, P1-4).
  const aspects = [9 / 16, 0.82, 1, 1.4, 16 / 9, 3, 3.8];
  const views: readonly CameraView[] = ['whole', 'above', 'follow', 'film'];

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
        for (const aspect of aspects) {
          const { target, position } = cameraPlace(view, W, H, robot, aspect, FOV);
          expect(keepOnMat(target, bounds)).toEqual(target);
          expect(polar(target, position)).toBeLessThanOrEqual(MAX_POLAR);
          expect(distance(target, position)).toBeGreaterThanOrEqual(CLOSEST_MM);
          expect(distance(target, position)).toBeLessThanOrEqual(farthest(W, H, aspect, FOV));
        }
      }
    }
  });

  // The bug found on 2026-12-16: on a guide level the view can be taller than it is wide, and
  // "Whole mat" then showed only a strip down the mat's middle.
  it.each(mats)(
    'show the whole %i × %i mm mat in “Whole mat” and “From above”, in a tall view and a wide one',
    (W, H) => {
      const robot = { xMm: W / 2, yMm: H / 2, headingDeg: 0 };
      const farthestOut = (seen: readonly { x: number; y: number }[]) =>
        Math.max(...seen.map(({ x, y }) => Math.max(Math.abs(x), Math.abs(y))));
      for (const view of ['whole', 'above', 'film'] as const) {
        for (const aspect of aspects) {
          const { target, position } = cameraPlace(view, W, H, robot, aspect, FOV);
          const floor = corners(W, H).map((corner) => onScreen(corner, target, position, aspect));
          // Walls and houses at the mat's edges: 100 mm above its corners.
          const tops = corners(W, H).map(([x, , z]) =>
            onScreen([x, 100, z], target, position, aspect),
          );
          // All in sight, with a margin: 0.9 of the view's half-width and half-height.
          expect(farthestOut([...floor, ...tops])).toBeLessThanOrEqual(0.9 + 1e-9);
          // And no farther away than that: one of them is on the margin, so the mat is as big as
          // it can be (most of the view's width or height).
          expect(farthestOut([...floor, ...tops])).toBeCloseTo(0.9, 6);
          expect(farthestOut(floor)).toBeGreaterThan(0.75);
          // Across a tall view, the mat's width is what fits it.
          if (aspect < 1) {
            expect(Math.max(...[...floor, ...tops].map(({ x }) => Math.abs(x)))).toBeCloseTo(
              0.9,
              6,
            );
          }
        }
      }
    },
  );

  it('keep the robot’s start in sight in the views the bug was found in', () => {
    // A lane-keeping level's 1200 × 900 mat, the robot starting at (150, 250) mm, in the views
    // measured at a 1280 × 800 window: P1-4, 860 × 227; lines-8, 860 × 774; P1-5, 860 × 1048.
    // Until 2026-12-16 its start was at x = 291, −43 (half cut) and −211 px (out of sight).
    const start: Vec3 = [150, 0, -250];
    for (const [width, height] of [
      [860, 227],
      [860, 774],
      [860, 1048],
    ] as const) {
      const aspect = width / height;
      const { target, position } = cameraPlace(
        'whole',
        1200,
        900,
        { xMm: 150, yMm: 250, headingDeg: 90 },
        aspect,
        FOV,
      );
      const { x, y } = onScreen(start, target, position, aspect);
      const px = ((x + 1) / 2) * width;
      const py = ((1 - y) / 2) * height;
      // With room for the robot round it: 60 px from each side.
      expect(px).toBeGreaterThan(60);
      expect(px).toBeLessThan(width - 60);
      expect(py).toBeGreaterThan(0);
      expect(py).toBeLessThan(height);
    }
  });

  it('fit a view straight down to the mat, a square view when its shape is not known yet', () => {
    // 1000 × 500 mm in a view twice as wide as it is tall: both its width and its depth just fit.
    const mat: Vec3[] = [
      [0, 0, 0],
      [1000, 0, 0],
      [0, 0, -500],
      [1000, 0, -500],
    ];
    const { target, position } = fitView(mat, [0, -1, 0], 2, FOV, 0.9);
    expect(target[0]).toBeCloseTo(500, 6);
    expect(target[2]).toBeCloseTo(-250, 6);
    expect(position[0]).toBeCloseTo(500, 6);
    expect(position[2]).toBeCloseTo(-250, 6);
    expect(position[1]).toBeCloseTo(250 / 0.9 / Math.tan((FOV * Math.PI) / 360), 6);
    expect(fitView(mat, [0, -1, -0.2], Number.NaN, FOV)).toEqual(
      fitView(mat, [0, -1, -0.2], 1, FOV),
    );
    expect(fitView(mat, [0, -1, -0.2], 0, FOV)).toEqual(fitView(mat, [0, -1, -0.2], 1, FOV));
  });

  it('follow the robot from behind it, looking the way it faces', () => {
    const { target, position } = cameraPlace(
      'follow',
      1200,
      800,
      { xMm: 400, yMm: 300, headingDeg: 90 },
      1.4,
      FOV,
    );
    // Facing up the mat (MAT +y is three.js −z): it looks 160 mm ahead, from 420 mm behind.
    expect(target[0]).toBeCloseTo(400, 6);
    expect(target[2]).toBeCloseTo(-460, 6);
    expect(position[0]).toBeCloseTo(400, 6);
    expect(position[2]).toBeCloseTo(120, 6);
    expect(position[1]).toBe(300);
  });
});
