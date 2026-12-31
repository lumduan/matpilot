/**
 * The line the robot draws (ADR 0059): where the point between its drive wheels has been, as a pen
 * there would draw it, so that a turn on the spot is a sharp corner. Pure: ./paper-picture.ts lays
 * it on the mat as the run plays, and ./drawing-picture.ts makes a picture to keep. Only for the
 * eye: the robot's sensors read the mat without it.
 */
import { PALETTE_RGB, readPaletteColour, type PaletteColour } from '../palette';
import type { Frame } from '../sim/engine';

/** How wide the line is, mm: a thick felt pen's. */
export const LINE_MM = 10;

/** The line's colour: one of the list's, or all of them along the way. */
export type Ink = Exclude<PaletteColour, 'grey'> | 'rainbow';

export const INKS: readonly Ink[] = [
  'rainbow',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
];

/** The colour kept, or the first when it is none of these. */
export function readInk(value: unknown): Ink {
  const colour = readPaletteColour(value);
  return colour && colour !== 'grey' ? colour : 'rainbow';
}

/** The rainbow's colours, and how long the line is, mm, when it has gone through them all. */
const RAINBOW = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'] as const;
export const RAINBOW_MM = 600;

/** The ink's colour after so much of the line, mm. */
export function inkAt(ink: Ink, alongMm: number): string {
  if (ink !== 'rainbow') return `rgb(${PALETTE_RGB[ink].join(', ')})`;
  const at = ((alongMm / RAINBOW_MM) % 1) * RAINBOW.length;
  const from = PALETTE_RGB[RAINBOW[Math.floor(at)]!];
  const to = PALETTE_RGB[RAINBOW[Math.ceil(at) % RAINBOW.length]!];
  const share = at - Math.floor(at);
  return `rgb(${from.map((part, k) => Math.round(part + (to[k]! - part) * share)).join(', ')})`;
}

/** A point of the line, mm (the MAT frame). */
export interface LinePoint {
  readonly xMm: number;
  readonly yMm: number;
  /** When the robot came there, ms of the run. */
  readonly t: number;
  /** How much line there is before it, mm. */
  readonly alongMm: number;
}

/** A robot that has moved less than this, mm, has only turned. */
const STILL_MM = 0.5;

/** The line of a run: a point for each frame in which the robot had driven on. */
export function lineOf(frames: readonly Frame[]): LinePoint[] {
  const points: LinePoint[] = [];
  for (const { t, pose } of frames) {
    const last = points.at(-1);
    const far = last ? Math.hypot(pose.xMm - last.xMm, pose.yMm - last.yMm) : 0;
    if (last && far < STILL_MM) continue;
    points.push({ xMm: pose.xMm, yMm: pose.yMm, t, alongMm: (last?.alongMm ?? 0) + far });
  }
  return points;
}

/** How many of the line's points the robot has come to by `time`. */
export function drawnBy(points: readonly LinePoint[], time: number): number {
  let low = 0;
  let high = points.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (points[middle]!.t <= time) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Whether there is a line to see: more than the wobble of a robot that turns. */
export const hasLine = (points: readonly LinePoint[]): boolean =>
  (points.at(-1)?.alongMm ?? 0) >= LINE_MM;

/** What drawing the line needs of a canvas: a test hands in a recorder. */
export type LinePen = Pick<
  CanvasRenderingContext2D,
  'beginPath' | 'moveTo' | 'lineTo' | 'stroke' | 'strokeStyle' | 'lineWidth' | 'lineCap'
> &
  Pick<CanvasRenderingContext2D, 'lineJoin'>;

/** Draws the line from its point number `from` to number `to`, each put on the canvas by `place`. */
export function drawLine(
  pen: LinePen,
  points: readonly LinePoint[],
  from: number,
  to: number,
  ink: Ink,
  widthPx: number,
  place: (point: LinePoint) => readonly [number, number],
): void {
  if (to <= from) return;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.lineWidth = widthPx;
  pen.strokeStyle = inkAt(ink, points[from]!.alongMm);
  pen.beginPath();
  pen.moveTo(...place(points[from]!));
  for (let k = from + 1; k <= to; k += 1) {
    pen.lineTo(...place(points[k]!));
    if (ink !== 'rainbow' || k === to) continue;
    // Each piece in its own colour, the next one from where it ends.
    pen.stroke();
    pen.strokeStyle = inkAt(ink, points[k]!.alongMm);
    pen.beginPath();
    pen.moveTo(...place(points[k]!));
  }
  pen.stroke();
}
