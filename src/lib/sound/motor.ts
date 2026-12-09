/**
 * How fast each of the robot's motors turns at a moment of a run, worked out from the run's
 * frames, and the sound that speed makes: a geared motor's whine rises with its speed, as a real
 * one does. Frames come every 20 ms (`src/lib/sim/engine.ts`): the drive wheels' speeds come from
 * how the robot moved and turned between two frames, the moving parts' from their angles.
 */
import type { Frame } from '../sim/engine';

/** The drive base's wheels: their diameter and the distance between them, mm. */
export interface WheelBase {
  readonly wheelDiameterMm: number;
  readonly trackMm: number;
}

/** The course robot's and the Robots page's usual wheels, for a run that made no drive base. */
export const USUAL_WHEELS: WheelBase = { wheelDiameterMm: 56, trackMm: 112 };

/** The motors' speeds at a moment, degrees a second, positive forward. */
export interface MotorSpeeds {
  readonly left: number;
  readonly right: number;
  /** Each moving part's motor (a claw, an arm), in the order of the frames' `parts`. */
  readonly parts: readonly number[];
}

const STILL: MotorSpeeds = { left: 0, right: 0, parts: [] };

/** The last frame at or before `t`, by halving (frames are in time order). */
function frameIndex(frames: readonly Frame[], t: number): number {
  let low = 0;
  let high = frames.length - 1;
  if (high < 0 || t < frames[0]!.t) return -1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (frames[middle]!.t <= t) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** -180 to 180. */
const wrap180 = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/**
 * The motors' speeds at time `t` of a run: between the frame at or before `t` and the next. At
 * the run's end, or before it starts, everything is still.
 */
export function motorSpeeds(
  frames: readonly Frame[],
  t: number,
  wheels: WheelBase = USUAL_WHEELS,
): MotorSpeeds {
  const index = frameIndex(frames, t);
  const from = frames[index];
  const to = frames[index + 1];
  if (!from || !to || to.t <= from.t) return STILL;
  const seconds = (to.t - from.t) / 1000;
  const facing = (from.pose.headingDeg * Math.PI) / 180;
  // Forward is along the robot's heading; sideways slips (a push) turn no wheel.
  const forward =
    ((to.pose.xMm - from.pose.xMm) * Math.cos(facing) +
      (to.pose.yMm - from.pose.yMm) * Math.sin(facing)) /
    seconds;
  // MAT frame: counter-clockwise positive, so the right wheel runs faster in a left turn.
  const turn = (wrap180(to.pose.headingDeg - from.pose.headingDeg) * Math.PI) / 180 / seconds;
  const half = wheels.trackMm / 2;
  const perMm = 360 / (Math.PI * wheels.wheelDiameterMm);
  const parts = (to.parts ?? []).map((angle, i) => {
    const before = from.parts?.[i];
    return before === undefined ? 0 : (angle - before) / seconds;
  });
  return {
    left: (forward - turn * half) * perMm,
    right: (forward + turn * half) * perMm,
    parts,
  };
}

/** A motor's sound at a speed: the whine's pitch, Hz, and how loud, 0 to 1. */
export interface MotorTone {
  readonly frequency: number;
  readonly level: number;
}

/** Slower than this, degrees a second, a motor is taken as still: no hum from rounding. */
export const QUIET_BELOW = 8;
/** A SPIKE motor's top speed is about 1000 °/s; the whine goes no higher than it. */
const TOP_SPEED = 1100;

/**
 * The sound of a motor turning at `degreesPerSecond`: from a low hum at a crawl to a whine near
 * top speed, louder as it goes faster, and silent when still.
 */
export function motorTone(degreesPerSecond: number): MotorTone {
  const speed = Math.min(TOP_SPEED, Math.abs(degreesPerSecond));
  if (!Number.isFinite(speed) || speed < QUIET_BELOW) return { frequency: 70, level: 0 };
  return {
    frequency: 70 + speed * 0.42,
    level: Math.min(1, 0.25 + 0.75 * Math.sqrt(speed / 800)),
  };
}
