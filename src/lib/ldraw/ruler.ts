/**
 * The ruler on a Learn level's mat (ADR 0022): where a tap puts an end, and what the two ends
 * measure. Pure; the 3D view (./view3d.ts) and the flat one (./flat-view.ts) draw it.
 */
import type { Measured, RobotPose, RulerSnap } from './view3d';

export interface RulerPoint {
  readonly xMm: number;
  readonly yMm: number;
  readonly label: string | null;
}

/** The robot's middle, among the places: ../learn/ruler-words.ts says it in each language. */
export const ROBOT_MIDDLE = 'the robot’s middle';

/** A tap this near a place with a name goes to its middle, mm. */
const NEAR_MM = 45;

/** Where a tap puts an end: the robot's, a zone's or a parcel's middle near it, else to 5 mm. */
export function snapEnd(
  xMm: number,
  yMm: number,
  robot: RobotPose,
  snaps: readonly RulerSnap[],
): RulerPoint {
  const near = [{ xMm: robot.xMm, yMm: robot.yMm, label: ROBOT_MIDDLE }, ...snaps]
    .map((place) => ({ place, far: Math.hypot(place.xMm - xMm, place.yMm - yMm) }))
    .filter((each) => each.far <= NEAR_MM)
    .sort((p, q) => p.far - q.far)[0];
  if (near) return { xMm: near.place.xMm, yMm: near.place.yMm, label: near.place.label };
  const five = (value: number) => Math.round(value / 5) * 5;
  return { xMm: five(xMm), yMm: five(yMm), label: null };
}

/** What the ends measure: the line's length and way, and the robot's turn to it from its middle. */
export function measureEnds(ends: readonly RulerPoint[], robot: RobotPose): Measured | null {
  const [a, b] = ends;
  if (!a) return null;
  const angle = b ? (Math.atan2(b.yMm - a.yMm, b.xMm - a.xMm) * 180) / Math.PI : null;
  const fromRobot = a.xMm === robot.xMm && a.yMm === robot.yMm;
  return {
    from: a,
    to: b ?? null,
    mm: b ? Math.round(Math.hypot(b.xMm - a.xMm, b.yMm - a.yMm)) : null,
    angleDeg: angle === null ? null : Math.round(angle),
    turnDeg:
      angle === null || !fromRobot
        ? null
        : Math.round(((((angle - robot.headingDeg) % 360) + 540) % 360) - 180),
  };
}
