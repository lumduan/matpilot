/**
 * The last run laid on the mat (./last-run.ts): a dashed line where the robot went, and its outline
 * in dashes where it stopped. Dashes, pale and edged in white, so that it is never taken for a line
 * of the mat. Painted once, for the whole run. In the browser only.
 */
import type { LastRun } from './last-run';
import type { Box } from '../robots/shape';

/** The dashes' colour, and the white round them. */
const INK = '#5b34d6';
const EDGE = '#fff';

/** How wide the line is, mm, and its white edge on each side; the dashes and the room between. */
const LINE_MM = 8;
const EDGE_MM = 3;
const DASH_MM = [24, 24] as const;

/** At most 2 pixels to a millimetre, and never a picture of more than this many: a small phone's
 * graphics hold the mat's own too. */
const PER_MM = 2;
const MOST_PX = 1_500_000;

interface MatSize {
  readonly widthMm: number;
  readonly heightMm: number;
}

/** A point of the robot (ROBOT frame) on the mat, as it stood at the end. */
function onMat({ end }: LastRun, x: number, y: number): readonly [number, number] {
  const turn = (end.headingDeg * Math.PI) / 180;
  return [
    end.xMm + x * Math.cos(turn) - y * Math.sin(turn),
    end.yMm + x * Math.sin(turn) + y * Math.cos(turn),
  ];
}

/** The part of the mat these last runs need, mm: the picture is no bigger. */
export function roomFor(runs: readonly LastRun[], outline: Box, mat: MatSize) {
  const places = runs.flatMap((run) => [
    ...run.line.map(({ xMm, yMm }) => [xMm, yMm] as const),
    onMat(run, outline.minX, outline.minY),
    onMat(run, outline.minX, outline.maxY),
    onMat(run, outline.maxX, outline.minY),
    onMat(run, outline.maxX, outline.maxY),
  ]);
  const edge = LINE_MM + EDGE_MM;
  const from = (value: number) => Math.max(0, Math.floor(value - edge));
  const xMm = from(Math.min(...places.map(([x]) => x)));
  const yMm = from(Math.min(...places.map(([, y]) => y)));
  const toX = Math.min(mat.widthMm, Math.ceil(Math.max(...places.map(([x]) => x)) + edge));
  const toY = Math.min(mat.heightMm, Math.ceil(Math.max(...places.map(([, y]) => y)) + edge));
  return { xMm, yMm, widthMm: Math.max(1, toX - xMm), heightMm: Math.max(1, toY - yMm) };
}

/**
 * Where the word about them belongs: under the first robot's outline, which it must not cover. Of a
 * robot that stopped off the mat nothing is drawn there: then at the last place of its line on the mat,
 * and nowhere (`null`) when there is none.
 */
export function wordPlace(runs: readonly LastRun[], outline: Box, mat: MatSize) {
  const first = runs[0]!;
  const on = ({ xMm, yMm }: { readonly xMm: number; readonly yMm: number }) =>
    xMm > 0 && xMm < mat.widthMm && yMm > 0 && yMm < mat.heightMm;
  const { xMm, yMm, widthMm, heightMm } = roomFor([{ ...first, line: [] }], outline, mat);
  if (on({ xMm: xMm + widthMm / 2, yMm: yMm + heightMm / 2 }))
    return { xMm: xMm + widthMm / 2, yMm };
  const last = [...first.line].reverse().find(on);
  return last ? { xMm: last.xMm, yMm: last.yMm } : null;
}

/** The picture of the last runs (one, or robot A's and B's), and where on the mat it lies. */
export function lastRunPicture(runs: readonly LastRun[], outline: Box, mat: MatSize) {
  const room = roomFor(runs, outline, mat);
  const perMm = Math.min(PER_MM, Math.sqrt(MOST_PX / (room.widthMm * room.heightMm)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(room.widthMm * perMm));
  canvas.height = Math.max(1, Math.round(room.heightMm * perMm));
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the last run.');
  // In mm of the mat from here, with its rows from the bottom.
  pen.setTransform(perMm, 0, 0, -perMm, -room.xMm * perMm, (room.yMm + room.heightMm) * perMm);
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.setLineDash([...DASH_MM]);
  const stroke = (path: Path2D) => {
    pen.lineWidth = LINE_MM + 2 * EDGE_MM;
    pen.strokeStyle = EDGE;
    pen.stroke(path);
    pen.lineWidth = LINE_MM;
    pen.strokeStyle = INK;
    pen.stroke(path);
  };
  for (const run of runs) {
    const line = new Path2D();
    // The first lineTo of a new path begins it, as moveTo does.
    for (const { xMm, yMm } of run.line) line.lineTo(xMm, yMm);
    stroke(line);
    const { minX, minY, maxX, maxY } = outline;
    const robot = new Path2D();
    robot.moveTo(...onMat(run, minX, minY));
    robot.lineTo(...onMat(run, maxX, minY));
    robot.lineTo(...onMat(run, maxX, maxY));
    robot.lineTo(...onMat(run, minX, maxY));
    robot.closePath();
    pen.fillStyle = INK;
    pen.globalAlpha = 0.25;
    pen.fill(robot);
    pen.globalAlpha = 1;
    stroke(robot);
  }
  return { ...room, picture: canvas };
}
