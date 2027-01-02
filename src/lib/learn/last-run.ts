/**
 * Where the robot went the last time (ADR 0022, "the last run on the mat"): a child changes one
 * thing, presses Run again, and sees on the mat what that changed. Pure: which line to lay there,
 * and whether there is anything to compare; ./last-run-picture.ts paints it. Only for the eye: the
 * robot's sensors read the mat without it.
 */
import { hasLine, lineOf, type LinePoint } from './drawn-line';
import type { Frame } from '../sim/engine';

type Pose = Frame['pose'];

/** A robot's last run: its line, and how it stood when that run was over. */
export interface LastRun {
  readonly line: readonly LinePoint[];
  readonly end: Pose;
}

/** Runs nearer to each other than this all the way are the same to the eye: mm, and degrees. */
export const SAME_MM = 15;
export const SAME_DEG = 8;

/** The line with a point every so far, mm: enough to compare two lines by. */
const STEP_MM = 10;

function thin(line: readonly LinePoint[]): LinePoint[] {
  const kept: LinePoint[] = [];
  line.forEach((point, k) => {
    const last = kept.at(-1);
    if (!last || point.alongMm - last.alongMm >= STEP_MM || k === line.length - 1) kept.push(point);
  });
  return kept;
}

/** How far a point is from the piece of a line between two of its points, mm. */
function fromPiece(p: LinePoint, a: LinePoint, b: LinePoint): number {
  const [dx, dy] = [b.xMm - a.xMm, b.yMm - a.yMm];
  const long = dx * dx + dy * dy;
  const share =
    long === 0 ? 0 : Math.max(0, Math.min(1, ((p.xMm - a.xMm) * dx + (p.yMm - a.yMm) * dy) / long));
  return Math.hypot(p.xMm - a.xMm - share * dx, p.yMm - a.yMm - share * dy);
}

/** Whether every point of a line lies on the other one, or as near as makes no difference. */
function liesOn(line: readonly LinePoint[], other: readonly LinePoint[]): boolean {
  return line.every((point) => {
    if (other.length === 1) return fromPiece(point, other[0]!, other[0]!) <= SAME_MM;
    for (let k = 1; k < other.length; k += 1) {
      if (fromPiece(point, other[k - 1]!, other[k]!) <= SAME_MM) return true;
    }
    return false;
  });
}

/** The turn between two headings, degrees, 0 to 180. */
const turned = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

/** Whether two robots stand at the same place, the same way round. */
const sameEnd = (a: Pose, b: Pose) =>
  Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm) <= SAME_MM &&
  turned(a.headingDeg, b.headingDeg) <= SAME_DEG;

/**
 * The last run to lay under this one, or `null` when there is nothing to compare: the robot did not
 * drive then, or it does the same now.
 */
export function lastRunOf(before: readonly Frame[], now: readonly Frame[]): LastRun | null {
  const end = before.at(-1)?.pose;
  const endNow = now.at(-1)?.pose;
  const line = lineOf(before);
  if (!end || !endNow || !hasLine(line)) return null;
  const was = thin(line);
  const is = thin(lineOf(now));
  if (sameEnd(end, endNow) && liesOn(was, is) && liesOn(is, was)) return null;
  return { line, end };
}
