/**
 * Where a run's 3D view may put its camera (`./view3d.ts`; the maintainer's ask of 2026-12-11:
 * on a Learn level a child zoomed out, dragged the view under the mat and then away from it,
 * until neither the robot nor the mat was on screen). Turning, zooming and moving the view stay
 * free inside these limits:
 * - the point the camera looks at, the middle of the view, stays on the mat;
 * - the camera comes no nearer that point than CLOSEST_MM, and goes no farther than where the
 *   mat, seen from straight above, would fill about 60 % of the view's width or height
 *   (`farthest`);
 * - it stays above the mat, never lower than LOWEST_DEG over it, so it never looks from below or
 *   along the mat edge on.
 *
 * It also says where each of a Learn level's views puts the camera (`cameraPlace`), so a test can
 * check that every view the buttons choose is inside the limits. "Whole mat" and "From above" fit
 * the view's shape (`fitView`): the whole mat is in sight in a wide, short view and in a tall,
 * narrow one (2026-12-16: on a guide level, whose view can be taller than it is wide, "Whole mat"
 * showed only a strip down the mat's middle, and the robot's start was off its left side).
 *
 * three.js coordinates, as `./view3d.ts` draws a mat: x along the mat, y up, z = −(the MAT y).
 * Nothing here imports three.js.
 */

/** A point or a direction in three.js coordinates, mm. */
export type Vec3 = readonly [number, number, number];

/**
 * Where a Learn level's view looks from (`./view3d.ts`). `film`, which no button chooses: the whole
 * mat for a film of the run (ADR 0062), whose pictures are less wide than the page's view.
 */
export type CameraView = 'whole' | 'above' | 'follow' | 'film';

/** Nearer than this, mm, the view would be inside the robot. */
export const CLOSEST_MM = 120;

/** The camera stays at least this many degrees above the mat. */
export const LOWEST_DEG = 9;

/** The largest angle between straight down and the camera, radians (OrbitControls' polar angle). */
export const MAX_POLAR = ((90 - LOWEST_DEG) * Math.PI) / 180;

/** Farthest: this many times the distance at which the mat, seen from straight above, just fits. */
const FIT_TIMES = 1.6;

/** Even on a very small mat, the camera may go this far, mm. */
const FARTHEST_AT_LEAST = 1200;

/**
 * Farthest is never nearer than a little past this many times the mat's longer side, where
 * "From above" looked down from until 2026-12-16.
 */
const ABOVE_TIMES = 1.15;

/** "Whole mat" and "From above" give the mat this much of the view's width or height. */
const FIT_SHARE = 0.9;

/**
 * They keep this much above the mat's edges in sight too, mm: its walls (50 mm high), and the
 * town's houses and trees (about 100 mm) that stand near them.
 */
const STANDING_MM = 100;

/** Where the middle of the view may be: the mat, in three.js x and z. */
export interface CameraBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export function matBounds(widthMm: number, heightMm: number): CameraBounds {
  return { minX: 0, maxX: widthMm, minZ: -heightMm, maxZ: 0 };
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** The point nearest `target` that the view may look at: on the mat, on its floor. */
export function keepOnMat(target: Vec3, bounds: CameraBounds): Vec3 {
  return [
    clamp(target[0], bounds.minX, bounds.maxX),
    0,
    clamp(target[2], bounds.minZ, bounds.maxZ),
  ];
}

/**
 * How far the camera may go from the middle of the view, mm, for a view `aspect` wide (its width
 * over its height) with a vertical field of view of `fovDeg`: FIT_TIMES the distance at which
 * the mat, seen from straight above, just fits (its width across the view, its depth up it), so
 * a narrow view (a phone held upright) may go farther than a wide one. Never nearer than a little
 * past ABOVE_TIMES the mat's longer side. "Whole mat" and "From above" fit the mat to FIT_SHARE
 * of the view, nearer than this, so choosing them never jumps (`run-camera.test.ts`).
 */
export function farthest(
  widthMm: number,
  heightMm: number,
  aspect: number,
  fovDeg: number,
): number {
  const wide = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  // The tangents of half the view's height and half its width, as angles.
  const up = Math.tan((fovDeg * Math.PI) / 360);
  const across = up * wide;
  const fit = Math.max(widthMm / 2 / across, heightMm / 2 / up);
  const above = ABOVE_TIMES * Math.max(widthMm, heightMm) * 1.1;
  return Math.max(FARTHEST_AT_LEAST, FIT_TIMES * fit, above);
}

/** The robot, MAT frame: where it is and which way it faces, degrees counter-clockwise from +x. */
export interface RobotAt {
  readonly xMm: number;
  readonly yMm: number;
  readonly headingDeg: number;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Where a camera looking along `look` must stand to see every one of `points` inside `share` of
 * the width and the height of a view `aspect` wide (its width over its height) with a vertical
 * field of view of `fovDeg`: as near as that allows, with the points in the middle of the view.
 * Also the point on the floor (y = 0) it then looks at. `look` must point down at the floor.
 *
 * The camera keeps three.js's way up, +y, as `./view3d.ts`'s OrbitControls do. In the camera's
 * own axes (across the view, up it, and along `look`), a point at (x, y, z) is in view when
 * |x − px| ≤ k·(z − pz), k being the tangent of half the view's width times `share`, and the same
 * for y with half its height. For each axis those are two straight lines in (px, pz) per point:
 * the nearest camera that meets them all stands where the lowest of each kind cross, and the
 * nearer of the two axes' answers is the one that fits both.
 */
export function fitView(
  points: readonly Vec3[],
  look: Vec3,
  aspect: number,
  fovDeg: number,
  share = FIT_SHARE,
): { readonly target: Vec3; readonly position: Vec3 } {
  const wide = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const length = Math.hypot(look[0], look[1], look[2]);
  const along: Vec3 = [look[0] / length, look[1] / length, look[2] / length];
  // Across the view: `along` × up, level with the floor (three.js's lookAt). Straight down, +x.
  const level = Math.hypot(along[0], along[2]);
  const across: Vec3 = level > 1e-9 ? [-along[2] / level, 0, along[0] / level] : [1, 0, 0];
  // Up the view: across × along.
  const up: Vec3 = [
    across[1] * along[2] - across[2] * along[1],
    across[2] * along[0] - across[0] * along[2],
    across[0] * along[1] - across[1] * along[0],
  ];
  const tangent = Math.tan((fovDeg * Math.PI) / 360) * share;
  /** On one of the view's axes: where the camera stands, and the farthest forward it may be. */
  const axis = (way: Vec3, k: number) => {
    let low = Infinity;
    let high = Infinity;
    for (const point of points) {
      const z = dot(point, along);
      const x = dot(point, way);
      low = Math.min(low, z - x / k);
      high = Math.min(high, z + x / k);
    }
    return { at: (k * (high - low)) / 2, forward: (low + high) / 2 };
  };
  const x = axis(across, tangent * wide);
  const y = axis(up, tangent);
  const forward = Math.min(x.forward, y.forward);
  const position: Vec3 = [
    x.at * across[0] + y.at * up[0] + forward * along[0],
    x.at * across[1] + y.at * up[1] + forward * along[1],
    x.at * across[2] + y.at * up[2] + forward * along[2],
  ];
  const reach = -position[1] / along[1];
  return {
    target: [position[0] + reach * along[0], 0, position[2] + reach * along[2]],
    position,
  };
}

/** The mat's corners, on the floor and STANDING_MM above it. */
function matCorners(widthMm: number, heightMm: number): Vec3[] {
  const corners: Vec3[] = [];
  for (const x of [0, widthMm]) {
    for (const z of [0, -heightMm]) corners.push([x, 0, z], [x, STANDING_MM, z]);
  }
  return corners;
}

/**
 * Where a Learn level's `view` puts the camera, and the point it looks at, in a view `aspect`
 * wide (its width over its height) with a vertical field of view of `fovDeg`.
 */
export function cameraPlace(
  view: CameraView,
  widthMm: number,
  heightMm: number,
  robot: RobotAt,
  aspect: number,
  fovDeg: number,
): { readonly target: Vec3; readonly position: Vec3 } {
  const W = widthMm;
  const H = heightMm;
  const size = Math.max(W, H);
  if (view === 'follow') {
    // Behind the robot and above it, looking past it the way it faces. At an edge, it looks at
    // the edge rather than past it. The robot is in the middle of the view, so the view's shape
    // changes only how much it sees beside it.
    const a = (robot.headingDeg * Math.PI) / 180;
    const ahead = [Math.cos(a), -Math.sin(a)] as const;
    const at = [robot.xMm, -robot.yMm] as const;
    return {
      target: keepOnMat([at[0] + ahead[0] * 160, 0, at[1] + ahead[1] * 160], matBounds(W, H)),
      position: [at[0] - ahead[0] * 420, 300, at[1] - ahead[1] * 420],
    };
  }
  // From above: straight down, a little off so the view knows which way is up (the mat's far
  // edge at the top). The whole mat: from above its near edge, a little to the left. Each as near
  // as the whole mat allows, in the middle of the view, however wide or tall the view is.
  // A film looks down more steeply: lower, a picture of its shape is a third table and sky.
  const look: Vec3 =
    view === 'above'
      ? [0, -1, -0.001]
      : view === 'film'
        ? [0.06 * W, -size, -0.5 * size]
        : [0.08 * W, -0.62 * size, -0.72 * size];
  const { target, position } = fitView(matCorners(W, H), look, aspect, fovDeg);
  return { target: keepOnMat(target, matBounds(W, H)), position };
}
