/**
 * The shape of a robot with no LEGO model in a run's 3D view (./view3d.ts): a box round its outline,
 * with a wheel well on each side. The outline goes round the wheels, so a plain box hides them; the
 * wells leave them open to the side, where they are seen to turn (ADR 0020, amendment of 2026-12-24).
 * A robot on tracks has them as long as its belts, and open above too: a run is looked at from above,
 * and there the body would hide the belts (ADR 0047; ./belts.ts).
 */
import type { Vec3 } from './model';

/** A box in the ROBOT frame (+x forward, +y left, +z up from the floor), mm. */
export interface BodyBox {
  readonly min: Vec3;
  readonly max: Vec3;
}

/** The room left round a wheel in its well, mm. */
const ROOM_MM = 4;

/**
 * The boxes that make the body: the middle, between the wheels, as long as the outline; and on each
 * side what is behind, ahead of and above the wheel (above a belt, nothing). A part with no size is left out. It starts half
 * a wheel's radius above the floor and is four fifths of the robot's height tall.
 */
export function bodyBoxes(robot: {
  readonly outline: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
  };
  readonly heightMm: number;
  readonly wheels: {
    readonly diameterMm: number;
    readonly widthMm: number;
    readonly trackMm: number;
    /** How long a belt lies on the floor; absent or 0: wheels. */
    readonly onFloorMm?: number;
  };
}): BodyBox[] {
  const { minX, maxX, minY, maxY } = robot.outline;
  const { diameterMm, widthMm, trackMm, onFloorMm = 0 } = robot.wheels;
  const bottom = diameterMm / 4;
  const top = bottom + robot.heightMm * 0.8;
  /** The wheels' inner faces, and the wells' ends and roof. */
  const inner = Math.max(0, (trackMm - widthMm) / 2 - ROOM_MM);
  const reach = (onFloorMm + diameterMm) / 2 + ROOM_MM;
  const roof = Math.max(bottom, diameterMm + ROOM_MM);
  const box = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
  ): BodyBox => ({
    min: [Math.max(x0, minX), Math.max(y0, minY), z0],
    max: [Math.min(x1, maxX), Math.min(y1, maxY), z1],
  });
  const side = (y0: number, y1: number) => [
    box(minX, -reach, y0, y1, bottom, top),
    box(reach, maxX, y0, y1, bottom, top),
    ...(onFloorMm > 0 ? [] : [box(-reach, reach, y0, y1, roof, top)]),
  ];
  return [
    box(minX, maxX, -inner, inner, bottom, top),
    ...side(inner, maxY),
    ...side(minY, -inner),
  ].filter(({ min, max }) => max.every((value, i) => value - min[i]! > 0.01));
}
