/**
 * The belts of a robot on tracks in a run's 3D view (./view3d.ts, ADR 0047): a belt goes round two
 * wheels of one size, flat on the floor between them, and carries cleats, which move along it as far
 * as its wheel turned. The picture shows the simulated run, in which a belt does not slip.
 *
 * Pure geometry in the plane of a belt, mm: `x` forward from the middle of what lies on the floor,
 * `z` up from the floor.
 */

export interface Belt {
  /** How high the wheel is with the belt on it. */
  readonly heightMm: number;
  /** How long the belt lies on the floor: from under one wheel's axle to under the other's. */
  readonly onFloorMm: number;
}

/** About how far apart the cleats are, mm. */
const CLEAT_MM = 12;
/** One cleat in this many is light, so the belt can be seen to move. */
export const LIGHT_EVERY = 6;

/** Once round the outside of the belt, mm. */
export const beltLength = ({ heightMm, onFloorMm }: Belt) => 2 * onFloorMm + Math.PI * heightMm;

/** How many cleats go round it: spaced evenly, the light ones too. */
export const cleatCount = (belt: Belt) =>
  LIGHT_EVERY * Math.max(2, Math.min(20, Math.round(beltLength(belt) / CLEAT_MM / LIGHT_EVERY)));

export interface OnBelt {
  readonly x: number;
  readonly z: number;
  /** Which way out of the belt is there, radians from up, turning forward. */
  readonly turn: number;
}

/**
 * The place `mm` along the outside of the belt: from its top at the back forward along the top, down
 * round the front wheel, back along the floor and up round the back wheel. Any number of times
 * round, either way.
 */
export function placeOnBelt(belt: Belt, mm: number): OnBelt {
  const { heightMm, onFloorMm } = belt;
  const r = heightMm / 2;
  const half = onFloorMm / 2;
  const bend = Math.PI * r;
  const round = beltLength(belt);
  let s = ((mm % round) + round) % round;
  if (s < onFloorMm) return { x: s - half, z: heightMm, turn: 0 };
  s -= onFloorMm;
  if (s < bend) {
    const a = s / r;
    return { x: half + r * Math.sin(a), z: r + r * Math.cos(a), turn: a };
  }
  s -= bend;
  if (s < onFloorMm) return { x: half - s, z: 0, turn: Math.PI };
  const a = Math.PI + (s - onFloorMm) / r;
  return { x: -half + r * Math.sin(a), z: r + r * Math.cos(a), turn: a };
}

/** How far the belt went round when its wheel turned `degrees`, for the diameter it drives by. */
export const beltTravel = (degrees: number, driveDiameterMm: number) =>
  (degrees * Math.PI * driveDiameterMm) / 360;
