import { describe, expect, it } from 'vitest';
import { keepInBox, modelDistances, modelRadius, modelStart, type ModelBox } from './model-camera';
import type { Vec3 } from './run-camera';

const FOV = 35;

const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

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
  const aspects = [9 / 16, 1, 1.4, 16 / 9, 3];

  it.each(boxes.map((box, i) => [i, box] as const))(
    'put the start of model %i inside the limits',
    (_, box) => {
      const { target, position } = modelStart(box, FOV);
      expect(keepInBox(target, box)).toEqual(target);
      for (const aspect of aspects) {
        const { nearest, farthest } = modelDistances(box, aspect, FOV);
        expect(distance(target, position)).toBeGreaterThanOrEqual(nearest);
        expect(distance(target, position)).toBeLessThanOrEqual(farthest);
      }
    },
  );

  it('start from the model’s front, its right and above, looking at its middle', () => {
    const { target, position } = modelStart(robot, FOV);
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
