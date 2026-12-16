import { describe, expect, it } from 'vitest';
import { keepInBox, modelDistances, modelRadius, modelStart, type ModelBox } from './model-camera';
import type { Vec3 } from './run-camera';

const FOV = 35;

const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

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
 * not with model-camera.ts's arithmetic, so the test checks that too.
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

/** A box's eight corners. */
const cornersOf = (box: ModelBox): Vec3[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
    (i & 4 ? box.max : box.min)[0],
    (i & 2 ? box.max : box.min)[1],
    (i & 1 ? box.max : box.min)[2],
  ]);

/** The example claw robot's size, roughly: 200 mm long, 120 mm high, 160 mm wide. */
const robot: ModelBox = { min: [-60, 0, -80], max: [140, 120, 80] };

describe('the Robots page 3D view’s camera limits', () => {
  it('keep the middle of the view inside the model’s box', () => {
    expect(keepInBox([40, 60, 0], robot)).toEqual([40, 60, 0]);
    // Dragged far off to the right, up and away.
    expect(keepInBox([900, 500, -700], robot)).toEqual([140, 120, -80]);
    // Below the floor and behind the robot.
    expect(keepInBox([-300, -90, 400], robot)).toEqual([-60, 0, 80]);
  });

  it('take a tiny model as a little bigger, so the view never comes right up to it', () => {
    expect(modelRadius({ min: [0, 0, 0], max: [10, 10, 10] })).toBe(50);
    expect(modelRadius(robot)).toBeCloseTo(Math.hypot(200, 120, 160) / 2, 6);
  });

  it('let the camera go farther in a narrow view, so the whole model still fits across it', () => {
    const wide = modelDistances(robot, 16 / 9, FOV);
    const upright = modelDistances(robot, 9 / 16, FOV);
    expect(upright.farthest).toBeGreaterThan(wide.farthest);
    // A wide view is limited by its height: the model's sphere fits three times over.
    const r = modelRadius(robot);
    expect(wide.farthest).toBeCloseTo((3 * r) / Math.sin((FOV * Math.PI) / 360), 6);
    // The nearest is the model's radius, whatever the view's shape.
    expect(wide.nearest).toBe(r);
    expect(upright.nearest).toBe(r);
    // A view of no size yet (aspect NaN or 0) is taken as square.
    expect(modelDistances(robot, Number.NaN, FOV)).toEqual(modelDistances(robot, 1, FOV));
    expect(modelDistances(robot, 0, FOV)).toEqual(modelDistances(robot, 1, FOV));
  });

  // The start is inside the limits, so the view never jumps when it opens or is put back: for
  // the example robot, a tiny model, a long one and a tall one, from a phone held upright to a
  // wide screen.
  const boxes: readonly ModelBox[] = [
    robot,
    { min: [0, 0, 0], max: [16, 10, 16] },
    { min: [-200, 0, -60], max: [300, 90, 60] },
    { min: [-40, 0, -40], max: [40, 400, 40] },
  ];
  // From a phone held upright (9:16, and the dialog's view on a phone, about 340 × 384 px) to a
  // wide screen.
  const aspects = [9 / 16, 3 / 4, 0.88, 1, 1.4, 16 / 9, 3];

  it.each(boxes.map((box, i) => [i, box] as const))(
    'put the start of model %i inside the limits',
    (_, box) => {
      for (const aspect of aspects) {
        const { target, position } = modelStart(box, aspect, FOV);
        expect(keepInBox(target, box)).toEqual(target);
        const { nearest, farthest } = modelDistances(box, aspect, FOV);
        expect(distance(target, position)).toBeGreaterThanOrEqual(nearest);
        expect(distance(target, position)).toBeLessThanOrEqual(farthest);
      }
    },
  );

  // The bug found on 2026-12-16: the start fitted the view's height only, so in a view taller
  // than wide the model's sides could be cut off.
  it.each(boxes.map((box, i) => [i, box] as const))(
    'show the whole of model %i at the start, in a tall view and a wide one',
    (_, box) => {
      for (const aspect of [9 / 16, 3 / 4, 0.88, 1, 1.4, 16 / 9]) {
        const { target, position } = modelStart(box, aspect, FOV);
        const seen = cornersOf(box).map((corner) => onScreen(corner, target, position, aspect));
        for (const { x, y } of seen) {
          expect(Math.abs(x)).toBeLessThan(1);
          expect(Math.abs(y)).toBeLessThan(1);
        }
      }
    },
  );

  it('fit the start to a tall view’s width, and to a wide view’s height as before', () => {
    const r = modelRadius(robot);
    const up = (FOV * Math.PI) / 360;
    const height = (1.05 * r) / Math.sin(up);
    // A square view or a wider one: unchanged, the model's sphere fits the view's height.
    for (const aspect of [1, 1.4, 16 / 9, 3]) {
      const { target, position } = modelStart(robot, aspect, FOV);
      expect(distance(target, position)).toBeCloseTo(height, 6);
    }
    // A phone held upright: farther, so the sphere fits the view's width.
    const { target, position } = modelStart(robot, 9 / 16, FOV);
    const across = Math.atan(Math.tan(up) * (9 / 16));
    expect(distance(target, position)).toBeCloseTo((1.05 * r) / Math.sin(across), 6);
    expect(distance(target, position)).toBeGreaterThan(height * 1.5);
    // A view of no size yet (aspect NaN or 0) is taken as square.
    expect(modelStart(robot, Number.NaN, FOV)).toEqual(modelStart(robot, 1, FOV));
    expect(modelStart(robot, 0, FOV)).toEqual(modelStart(robot, 1, FOV));
  });

  it('start from the model’s front, its right and above, looking at its middle', () => {
    const { target, position } = modelStart(robot, 16 / 9, FOV);
    expect(target).toEqual([40, 60, 0]);
    // three.js x is the robot's front, y up and z its right.
    expect(position[0]).toBeGreaterThan(target[0]);
    expect(position[1]).toBeGreaterThan(target[1]);
    expect(position[2]).toBeGreaterThan(target[2]);
    // Far enough for the whole model to fit the view's height, a little more.
    expect(distance(target, position)).toBeCloseTo(
      (1.05 * modelRadius(robot)) / Math.sin((FOV * Math.PI) / 360),
      6,
    );
  });
});
