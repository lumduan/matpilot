/**
 * Where the robot thought it was (ADR 0027, step 17c): the navigator's `@nav` lines
 * (../blocks/navigator.ts) read back from a run, for the "ghost" beside the robot and the run's
 * review. The same lines come from the hub, so this reads a real run's Monitor as well.
 *
 *     @nav 512 300 90               where it thinks it is: x, y (mm), facing (°)
 *     @nav fix x 600 -12 588 410    a correction at the line at x = 600, by −12 mm, to (588, 410)
 *     @nav far 702 455              a crossing ignored, where the sensor thought it was
 *
 * Facing is the navigator's, in the MAT frame (counter-clockwise, 0° along +x), from 0 to 359.
 */
import type { Frame, Pose } from './engine';

export const NAV_PREFIX = '@nav';

/** Where the robot thought it was at `t` (virtual time, ms). */
export interface NavPoint {
  readonly t: number;
  readonly xMm: number;
  readonly yMm: number;
  readonly headingDeg: number;
}

/** A correction at a line: which line, by how much, and where the robot then thought it was. */
export interface NavFix {
  readonly t: number;
  readonly axis: 'x' | 'y';
  readonly atMm: number;
  readonly shiftMm: number;
  readonly xMm: number;
  readonly yMm: number;
}

/** A crossing the navigator ignored: no known line was near where it thought the sensor was. */
export interface NavFar {
  readonly t: number;
  readonly xMm: number;
  readonly yMm: number;
}

export interface NavTrace {
  readonly points: readonly NavPoint[];
  readonly fixes: readonly NavFix[];
  readonly far: readonly NavFar[];
}

/** A line the navigator printed (which the page leaves out of what the program printed). */
export const isNavLine = (text: string) => text === NAV_PREFIX || text.startsWith(`${NAV_PREFIX} `);

const numbers = (words: readonly string[]) => {
  const values = words.map(Number);
  return values.every((value) => Number.isFinite(value)) ? values : null;
};

/** The navigator's lines of a run, in order; `null` when it printed none. */
export function navTrace(
  events: readonly { readonly t: number; readonly kind: string; readonly text: string }[],
): NavTrace | null {
  const points: NavPoint[] = [];
  const fixes: NavFix[] = [];
  const far: NavFar[] = [];
  for (const event of events) {
    if (event.kind !== 'print' || !isNavLine(event.text)) continue;
    const words = event.text.trim().split(/\s+/).slice(1);
    if (words[0] === 'fix') {
      const axis = words[1];
      const values = numbers(words.slice(2));
      if ((axis === 'x' || axis === 'y') && values && values.length === 4) {
        const [atMm, shiftMm, xMm, yMm] = values as [number, number, number, number];
        fixes.push({ t: event.t, axis, atMm, shiftMm, xMm, yMm });
      }
    } else if (words[0] === 'far') {
      const values = numbers(words.slice(1));
      if (values && values.length === 2) far.push({ t: event.t, xMm: values[0]!, yMm: values[1]! });
    } else {
      const values = numbers(words);
      if (values && values.length === 3) {
        points.push({ t: event.t, xMm: values[0]!, yMm: values[1]!, headingDeg: values[2]! });
      }
    }
  }
  return points.length > 0 || fixes.length > 0 ? { points, fixes, far } : null;
}

/** The shorter way from `a` to `b`, degrees, −180 to 180. */
const turnBetween = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

/**
 * Where the robot thought it was at `t`: between two of its lines, the way from one to the next;
 * before its first line, nothing (it had not started); after its last, its last.
 */
export function ghostAt(trace: NavTrace, t: number): Pose | null {
  const points = trace.points;
  if (points.length === 0 || t < points[0]!.t) return null;
  let low = 0;
  let high = points.length - 1;
  if (t >= points[high]!.t) {
    const last = points[high]!;
    return { xMm: last.xMm, yMm: last.yMm, headingDeg: last.headingDeg };
  }
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (points[middle]!.t <= t) low = middle;
    else high = middle;
  }
  const a = points[low]!;
  const b = points[high]!;
  const k = (t - a.t) / (b.t - a.t || 1);
  return {
    xMm: a.xMm + (b.xMm - a.xMm) * k,
    yMm: a.yMm + (b.yMm - a.yMm) * k,
    headingDeg: a.headingDeg + turnBetween(a.headingDeg, b.headingDeg) * k,
  };
}

/** Where the robot was at `t`, from the run's frames (as ../../hooks/useMatRun.ts's poseAt). */
function truthAt(frames: readonly Frame[], t: number): Pose | null {
  if (frames.length === 0) return null;
  let low = 0;
  let high = frames.length - 1;
  if (t <= frames[0]!.t) return frames[0]!.pose;
  if (t >= frames[high]!.t) return frames[high]!.pose;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (frames[middle]!.t <= t) low = middle;
    else high = middle;
  }
  const a = frames[low]!;
  const b = frames[high]!;
  const k = (t - a.t) / (b.t - a.t || 1);
  return {
    xMm: a.pose.xMm + (b.pose.xMm - a.pose.xMm) * k,
    yMm: a.pose.yMm + (b.pose.yMm - a.pose.yMm) * k,
    headingDeg: a.pose.headingDeg + (b.pose.headingDeg - a.pose.headingDeg) * k,
  };
}

/** How far the robot was from where it thought it was, mm, at each of the navigator's lines. */
export function navErrors(
  trace: NavTrace,
  frames: readonly Frame[],
): readonly { readonly t: number; readonly mm: number }[] {
  return trace.points.flatMap((point) => {
    const truth = truthAt(frames, point.t);
    return truth
      ? [{ t: point.t, mm: Math.hypot(point.xMm - truth.xMm, point.yMm - truth.yMm) }]
      : [];
  });
}

export interface NavSummary {
  /** Half the time it was within this, mm (the median). */
  readonly typicalMm: number;
  /** The most it was off, mm, and when (ms). */
  readonly worstMm: number;
  readonly worstT: number;
  /** At the end. */
  readonly endMm: number;
  readonly fixes: number;
  readonly far: number;
}

/** The run's review of the navigator; `null` when it printed where it thought it was never. */
export function navSummary(trace: NavTrace, frames: readonly Frame[]): NavSummary | null {
  const errors = navErrors(trace, frames);
  if (errors.length === 0) return null;
  const sorted = errors.map((each) => each.mm).sort((a, b) => a - b);
  const worst = errors.reduce((best, each) => (each.mm > best.mm ? each : best));
  return {
    typicalMm: sorted[Math.ceil(sorted.length / 2) - 1]!,
    worstMm: worst.mm,
    worstT: worst.t,
    endMm: errors.at(-1)!.mm,
    fixes: trace.fixes.length,
    far: trace.far.length,
  };
}
