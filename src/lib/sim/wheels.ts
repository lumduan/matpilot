/**
 * How far the drive wheels have turned at a moment of a run, for the 3D view (ADR 0020, amendment
 * of 2026-12-24): read from the run's frames, never added up while it plays, so stepping, looping,
 * going back and playing at another speed all show each wheel where it was at that moment.
 *
 * The angles are the simulated wheels' own (./engine.ts): what each wheel's motor really turned,
 * which is what a program's `motor.angle()` counts on a real robot. A wheel that turns by A degrees
 * rolls A / 360 × π × its diameter, so on a mat where nothing holds it the robot goes exactly that
 * far. The angles also know what the robot's poses do not: a wheel that a wall or an object holds
 * stands still, one that slips at a wall (solid objects off) turns on, and one robot that drives
 * "like a real robot" (./drift.ts) goes a little further, or less far, than its wheels roll.
 */

/** The left and the right drive wheel's turn since the run's start, degrees, forward positive. */
export type WheelAngles = readonly [left: number, right: number];

interface WheelFrame {
  readonly t: number;
  readonly wheels?: WheelAngles;
}

/**
 * The wheels' angles at time `t`, ms: between the two frames around it, as the robot's pose is.
 * `null` when the run says nothing of its wheels (it never started).
 */
export function wheelsAt(frames: readonly WheelFrame[], t: number): WheelAngles | null {
  if (frames.length === 0) return null;
  let low = 0;
  let high = frames.length - 1;
  if (t <= frames[0]!.t) return frames[0]!.wheels ?? null;
  if (t >= frames[high]!.t) return frames[high]!.wheels ?? null;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (frames[middle]!.t <= t) low = middle;
    else high = middle;
  }
  const a = frames[low]!;
  const b = frames[high]!;
  if (!a.wheels || !b.wheels) return a.wheels ?? null;
  const k = (t - a.t) / (b.t - a.t || 1);
  return [
    a.wheels[0] + (b.wheels[0] - a.wheels[0]) * k,
    a.wheels[1] + (b.wheels[1] - a.wheels[1]) * k,
  ];
}
