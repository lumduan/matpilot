/**
 * The mat as paper (ADR 0059): the line the robot draws (./drawn-line.ts), and the dots of a
 * picture to try (./draw.ts), as the views lay them over the mat. The line's paper is cut into
 * tiles, each a picture of its own: as a run plays, only the line's new piece is painted, and only
 * the tile it is on goes to the graphics chip again. In the browser only.
 */
import { shapePoints, SHAPES, type Point, type ShapeId } from './draw';
import { drawLine, drawnBy, lineOf, LINE_MM, type Ink, type LinePoint } from './drawn-line';
import type { Frame } from '../sim/engine';

/** What is on the paper besides the run: the line's colour, and the picture to try, if any. */
export interface Paper {
  readonly ink: Ink;
  readonly shape: ShapeId | null;
}

/** A picture laid over a part of the mat; its bottom-left corner is (x, y), mm. */
export interface PaperTile {
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly picture: HTMLCanvasElement;
  /** Paints it as it is now; whether anything changed. */
  readonly repaint: () => boolean;
}

/** Pixels to a millimetre: the line is sharp when the camera follows the robot. */
const PER_MM = 2;
const TILE_MM = 300;
/** Each tile covers a little of the next one, so that no seam shows between them. */
const LAP_MM = 1;

function canvasOf(widthMm: number, heightMm: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthMm * PER_MM);
  canvas.height = Math.round(heightMm * PER_MM);
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the line.');
  return { canvas, pen };
}

/** One tile, with the pieces of the line that go over it. */
function lineTile(
  points: readonly LinePoint[],
  box: Pick<PaperTile, 'xMm' | 'yMm' | 'widthMm' | 'heightMm'>,
  now: () => number,
  paper: () => Paper,
): PaperTile {
  const { canvas, pen } = canvasOf(box.widthMm, box.heightMm);
  const place = (point: LinePoint) =>
    [
      (point.xMm - box.xMm) * PER_MM,
      // A canvas has its rows from the top, the mat from the bottom.
      (box.yMm + box.heightMm - point.yMm) * PER_MM,
    ] as const;
  const reach = LINE_MM / 2;
  const over = (a: LinePoint, b: LinePoint) =>
    Math.max(a.xMm, b.xMm) >= box.xMm - reach &&
    Math.min(a.xMm, b.xMm) <= box.xMm + box.widthMm + reach &&
    Math.max(a.yMm, b.yMm) >= box.yMm - reach &&
    Math.min(a.yMm, b.yMm) <= box.yMm + box.heightMm + reach;
  /** The points painted so far, whether they left anything here, and the ink they are in. */
  let done = 0;
  let marked = false;
  let ink: Ink | null = null;
  return {
    ...box,
    picture: canvas,
    repaint: () => {
      const to = drawnBy(points, now());
      let changed = false;
      if (to < done || ink !== paper().ink) {
        // The playback went back, or another colour: a clean sheet, and the line from its start.
        if (marked) {
          pen.clearRect(0, 0, canvas.width, canvas.height);
          changed = true;
        }
        done = 0;
        marked = false;
        ink = paper().ink;
      }
      // The pieces over this tile, those after one another in one stroke.
      let from = Math.max(0, done - 1);
      for (let k = from; k + 1 < to; k += 1) {
        const here = over(points[k]!, points[k + 1]!);
        if (here && k + 2 < to) continue;
        const end = here ? k + 1 : k;
        if (end > from) {
          drawLine(pen, points, from, end, ink, LINE_MM * PER_MM, place);
          marked = true;
          changed = true;
        }
        from = k + 1;
      }
      done = to;
      return changed;
    },
  };
}

/** Where the dots of a picture to try are, mm: every so far along it, its corners among them. */
const DOT_EVERY_MM = 20;
export function dotsOf(points: readonly Point[]): Point[] {
  const dots: Point[] = [];
  points.slice(1).forEach(([x, y], k) => {
    const [fromX, fromY] = points[k]!;
    const count = Math.max(1, Math.round(Math.hypot(x - fromX, y - fromY) / DOT_EVERY_MM));
    for (let n = 0; n < count; n += 1) {
      dots.push([fromX + ((x - fromX) * n) / count, fromY + ((y - fromY) * n) / count]);
    }
  });
  // A closed picture ends on its first dot; an open one has one more, at its end.
  const [first, last] = [points[0]!, points.at(-1)!];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 1) dots.push(last);
  return dots;
}

const DOT_MM = 3.6;

/** The dots of the picture to try, faint: the robot's line goes over them. */
function dotsTile(paper: () => Paper): PaperTile {
  const all = SHAPES.flatMap(shapePoints);
  const edge = DOT_MM + 2;
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  const xMm = Math.min(...xs) - edge;
  const yMm = Math.min(...ys) - edge;
  const widthMm = Math.max(...xs) + edge - xMm;
  const heightMm = Math.max(...ys) + edge - yMm;
  const { canvas, pen } = canvasOf(widthMm, heightMm);
  let shown: ShapeId | null = null;
  return {
    xMm,
    yMm,
    widthMm,
    heightMm,
    picture: canvas,
    repaint: () => {
      const { shape } = paper();
      if (shape === shown) return false;
      shown = shape;
      pen.clearRect(0, 0, canvas.width, canvas.height);
      if (shape) {
        pen.fillStyle = 'rgba(70, 84, 110, 0.75)';
        for (const [x, y] of dotsOf(shapePoints(shape))) {
          pen.beginPath();
          pen.arc(
            (x - xMm) * PER_MM,
            (yMm + heightMm - y) * PER_MM,
            DOT_MM * PER_MM,
            0,
            Math.PI * 2,
          );
          pen.fill();
        }
      }
      return true;
    },
  };
}

/** What lies on a mat of this size: the dots, then the line of this run at the time `now` gives. */
export function paperTiles(
  mat: { readonly widthMm: number; readonly heightMm: number },
  frames: readonly Frame[],
  now: () => number,
  paper: () => Paper,
): PaperTile[] {
  const points = lineOf(frames);
  const tiles = [dotsTile(paper)];
  // Before a run there is no line, and so no paper for it.
  if (points.length < 2) return tiles;
  for (let yMm = 0; yMm < mat.heightMm; yMm += TILE_MM) {
    for (let xMm = 0; xMm < mat.widthMm; xMm += TILE_MM) {
      const widthMm = Math.min(mat.widthMm, xMm + TILE_MM + LAP_MM) - xMm;
      const heightMm = Math.min(mat.heightMm, yMm + TILE_MM + LAP_MM) - yMm;
      tiles.push(lineTile(points, { xMm, yMm, widthMm, heightMm }, now, paper));
    }
  }
  return tiles;
}
