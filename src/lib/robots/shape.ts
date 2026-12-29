/**
 * A robot's shape seen from above, in the ROBOT frame (ADR 0016 section 2: the origin between
 * the drive wheels, or in the middle of what its belts have on the floor, +x forward, +y left): the
 * body, the wheels or belts, the whole footprint, and the room it needs to turn on the spot.
 */
import type { Point } from '../geometry/rect';
import type { RobotProfile } from './profile';

export interface Box {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export const boxWidth = (box: Box) => box.maxY - box.minY;
export const boxLength = (box: Box) => box.maxX - box.minX;

/** The body's rectangle. */
export function bodyBox(robot: RobotProfile): Box {
  const back = -robot.body.axleFromBackMm;
  return {
    minX: back,
    maxX: back + robot.body.lengthMm,
    minY: -robot.body.widthMm / 2,
    maxY: robot.body.widthMm / 2,
  };
}

/** What the robot stands on, two wheels or two belts (ADR 0047), as a ruler finds it. */
export interface RunningGear {
  /** How high the wheel is, with its belt on. */
  readonly diameterMm: number;
  readonly widthMm: number;
  /** From middle to middle. */
  readonly trackMm: number;
  /** How long a belt lies on the floor; 0 for a wheel. */
  readonly onFloorMm: number;
}

/**
 * For whatever draws or measures the robot. A program is told `robot.wheels`, which for belts may
 * have been measured on the floor and then says how it moves, not how it looks.
 */
export const runningGear = (robot: Pick<RobotProfile, 'wheels' | 'tracks'>): RunningGear =>
  robot.tracks
    ? {
        diameterMm: robot.tracks.heightMm,
        widthMm: robot.wheels.widthMm,
        trackMm: robot.tracks.apartMm,
        onFloorMm: robot.tracks.onFloorMm,
      }
    : { ...robot.wheels, onFloorMm: 0 };

/**
 * Each drive wheel's rectangle as seen from above: as long as its diameter, as wide as it is. A
 * belt's: what lies on the floor, and half a wheel at each end.
 */
export function wheelBoxes(robot: RobotProfile): { readonly left: Box; readonly right: Box } {
  const gear = runningGear(robot);
  const reach = (gear.onFloorMm + gear.diameterMm) / 2;
  const half = gear.widthMm / 2;
  const y = gear.trackMm / 2;
  return {
    left: { minX: -reach, maxX: reach, minY: y - half, maxY: y + half },
    right: { minX: -reach, maxX: reach, minY: -y - half, maxY: -y + half },
  };
}

/** About how far apart the lines across a belt are drawn, mm. */
const TREAD_MM = 12;

/** Where the lines across a belt go, seen from above: its x, evenly from end to end. */
export function treadsOf(belt: Box): readonly number[] {
  const count = Math.max(2, Math.min(60, Math.round(boxLength(belt) / TREAD_MM)));
  return Array.from(
    { length: count - 1 },
    (_, i) => belt.minX + ((i + 1) * boxLength(belt)) / count,
  );
}

/** The smallest rectangle around the body and the wheels: what a ruler measures. */
export function footprint(robot: RobotProfile): Box {
  const parts = [bodyBox(robot), wheelBoxes(robot).left, wheelBoxes(robot).right];
  return {
    minX: Math.min(...parts.map((p) => p.minX)),
    maxX: Math.max(...parts.map((p) => p.maxX)),
    minY: Math.min(...parts.map((p) => p.minY)),
    maxY: Math.max(...parts.map((p) => p.maxY)),
  };
}

/**
 * How wide a ruler finds the robot: over the wheels, where they stand out past the body. A LEGO
 * model's width is the body's alone (../ldraw/robot-from-model.ts), so the page says both.
 */
export const widthWithWheels = (
  bodyMm: number,
  wheels: { readonly trackMm: number; readonly widthMm: number },
) => Math.max(bodyMm, Math.round((wheels.trackMm + wheels.widthMm) * 10) / 10);

/** The robot's whole height: the body, or the wheels when they are taller. */
export const overallHeight = (robot: RobotProfile) =>
  Math.max(robot.body.heightMm, runningGear(robot).diameterMm);

const corners = (box: Box): Point[] => [
  { x: box.minX, y: box.minY },
  { x: box.maxX, y: box.minY },
  { x: box.maxX, y: box.maxY },
  { x: box.minX, y: box.maxY },
];

/**
 * The turning circle: the farthest point of the body or the wheels from the point the robot
 * turns around. Turning on the spot, the robot sweeps a circle this big.
 */
export function turningRadius(robot: RobotProfile): number {
  const wheels = wheelBoxes(robot);
  return Math.max(
    ...[bodyBox(robot), wheels.left, wheels.right]
      .flatMap(corners)
      .map((p) => Math.hypot(p.x, p.y)),
  );
}
