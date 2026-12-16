/**
 * Where the 3D view of a model in the Robots page's model dialog may put its camera
 * (`./view3d.ts`, `createModelView`; the maintainer's ask of 2026-12-11, after the same kind of
 * limits on a Learn level's view, `./run-camera.ts`). Turning and zooming stay free inside them:
 * - the point the camera looks at, the middle of the view, stays inside the model's box, so a
 *   drag moves the view about the model but never off it;
 * - the camera comes no nearer that point than the model's radius (`modelDistances`), and goes no
 *   farther than FARTHEST_TIMES the distance at which the whole model just fits the view, so the
 *   model is always a good size;
 * - it may go all the way round, below the floor too: unlike a mat, a model's underside (its
 *   wheels and ball caster) is worth seeing.
 *
 * It also says where the view starts (`modelStart`), so a test can check that the start is inside
 * the limits and the view's "Put the view back" button returns there. The start fits the view's
 * shape, wide or tall; `./view3d.ts` places it again when the view changes shape, until the person
 * turns, zooms or moves it.
 *
 * three.js coordinates, mm, as `./view3d.ts` stands a model: y up. Nothing here imports three.js.
 */

import type { Vec3 } from './run-camera';

/** A model's box in the view, mm. */
export interface ModelBox {
  readonly min: Vec3;
  readonly max: Vec3;
}

/** Farthest: this many times the distance at which the whole model just fits the view. */
const FARTHEST_TIMES = 3;

/** The view starts this many times the distance at which the whole model just fits it. */
const START_TIMES = 1.05;

/** A model smaller than this, mm from its middle to a corner, is treated as this big. */
const SMALLEST_RADIUS_MM = 50;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** The point nearest `target` inside `box`. */
export function keepInBox(target: Vec3, box: ModelBox): Vec3 {
  return [
    clamp(target[0], box.min[0], box.max[0]),
    clamp(target[1], box.min[1], box.max[1]),
    clamp(target[2], box.min[2], box.max[2]),
  ];
}

const middleOf = (box: ModelBox): Vec3 => [
  (box.min[0] + box.max[0]) / 2,
  (box.min[1] + box.max[1]) / 2,
  (box.min[2] + box.max[2]) / 2,
];

/** From the model's middle to a corner of its box, mm: the sphere the whole model is inside. */
export function modelRadius(box: ModelBox): number {
  const diagonal = Math.hypot(
    box.max[0] - box.min[0],
    box.max[1] - box.min[1],
    box.max[2] - box.min[2],
  );
  return Math.max(diagonal / 2, SMALLEST_RADIUS_MM);
}

/**
 * How far from the middle of a view `aspect` wide (its width over its height), with a vertical
 * field of view of `fovDeg`, the model's sphere just fits the view: its height in a wide view,
 * its width in a tall one (a phone held upright).
 */
function fitDistance(box: ModelBox, aspect: number, fovDeg: number): number {
  const wide = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const up = (fovDeg * Math.PI) / 360;
  const across = Math.atan(Math.tan(up) * wide);
  return modelRadius(box) / Math.sin(Math.min(up, across));
}

/**
 * How far from the middle of the view the camera may be, mm, for a view `aspect` wide (its width
 * over its height) with a vertical field of view of `fovDeg`: nearest, the model's radius; farthest,
 * FARTHEST_TIMES the distance at which the model's sphere just fits the view's narrower side, so a
 * phone held upright may go farther than a wide screen.
 */
export function modelDistances(
  box: ModelBox,
  aspect: number,
  fovDeg: number,
): { readonly nearest: number; readonly farthest: number } {
  return { nearest: modelRadius(box), farthest: FARTHEST_TIMES * fitDistance(box, aspect, fovDeg) };
}

/**
 * Where the view starts, in a view `aspect` wide (its width over its height) with a vertical field
 * of view of `fovDeg`: looking at the model's middle from its front, its right and above, just far
 * enough for the whole model to fit both the view's width and its height, a little more. Until
 * 2026-12-16 it fitted the height only, so a view taller than wide (a phone held upright) could
 * cut off the model's sides.
 */
export function modelStart(
  box: ModelBox,
  aspect: number,
  fovDeg: number,
): { readonly target: Vec3; readonly position: Vec3 } {
  const target = middleOf(box);
  const distance = fitDistance(box, aspect, fovDeg) * START_TIMES;
  const way = [0.75, 0.55, 0.65];
  const length = Math.hypot(way[0]!, way[1]!, way[2]!);
  return {
    target,
    position: [
      target[0] + (way[0]! / length) * distance,
      target[1] + (way[1]! / length) * distance,
      target[2] + (way[2]! / length) * distance,
    ],
  };
}
