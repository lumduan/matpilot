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
 * check that every view the buttons choose is inside the limits.
 *
 * three.js coordinates, as `./view3d.ts` draws a mat: x along the mat, y up, z = −(the MAT y).
 * Nothing here imports three.js.
 */

/** A point or a direction in three.js coordinates, mm. */
export type Vec3 = readonly [number, number, number];

/** Where a Learn level's view looks from (`./view3d.ts`). */
export type CameraView = 'whole' | 'above' | 'follow';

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

/** "From above" looks down from this many times the mat's longer side. */
const ABOVE_TIMES = 1.15;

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
 * past "From above", so choosing that view never jumps.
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

/** Where a Learn level's `view` puts the camera, and the point it looks at. */
export function cameraPlace(
  view: CameraView,
  widthMm: number,
  heightMm: number,
  robot: RobotAt,
): { readonly target: Vec3; readonly position: Vec3 } {
  const W = widthMm;
  const H = heightMm;
  const size = Math.max(W, H);
  if (view === 'above') {
    // Straight down onto the middle, a millimetre off so the view knows which way is up.
    return { target: [W / 2, 0, -H / 2], position: [W / 2, size * ABOVE_TIMES, -H / 2 + 1] };
  }
  if (view === 'follow') {
    // Behind the robot and above it, looking past it the way it faces. At an edge, it looks at
    // the edge rather than past it.
    const a = (robot.headingDeg * Math.PI) / 180;
    const ahead = [Math.cos(a), -Math.sin(a)] as const;
    const at = [robot.xMm, -robot.yMm] as const;
    return {
      target: keepOnMat([at[0] + ahead[0] * 160, 0, at[1] + ahead[1] * 160], matBounds(W, H)),
      position: [at[0] - ahead[0] * 420, 300, at[1] - ahead[1] * 420],
    };
  }
  // The whole mat, from above its near edge, a little to the left.
  return {
    target: [W / 2, 0, -H * 0.5],
    position: [W * 0.42, size * 0.62, -H * 0.5 + size * 0.72],
  };
}
