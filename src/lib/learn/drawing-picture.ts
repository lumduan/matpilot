/**
 * A drawing as a picture to keep (ADR 0059): the robot's line alone, from straight above, on white,
 * with the site's name small under it. Drawn on a canvas in this browser from the run
 * (src/components/learn/Drawing.tsx); nothing is fetched and nothing is sent.
 */
import { drawLine, LINE_MM, type Ink, type LinePen, type LinePoint } from './drawn-line';

/** The picture's side: it is square. */
export const DRAWING_PX = 1200;
const EDGE = 90;
/** Room at the bottom for the site's name. */
const FOOT = 70;
/** A small drawing is not made bigger than one of this size, mm. */
const LEAST_MM = 220;
/** The line's width stays a pen's, whatever the size of the drawing. */
const WIDTH_PX = [9, 28] as const;
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif";

export type DrawingPen = LinePen &
  Pick<
    CanvasRenderingContext2D,
    'fillRect' | 'fillText' | 'fillStyle' | 'font' | 'textAlign' | 'textBaseline'
  > &
  Pick<CanvasRenderingContext2D, 'save' | 'restore' | 'rect' | 'clip'>;

interface MatSize {
  readonly widthMm: number;
  readonly heightMm: number;
}

/** How a drawing lies in its picture: as big as fits, in the middle, only what is on the mat. */
export function drawingPlace(points: readonly LinePoint[], mat: MatSize) {
  const on = (value: number, most: number) => Math.max(0, Math.min(most, value));
  const xs = points.map((point) => on(point.xMm, mat.widthMm));
  const ys = points.map((point) => on(point.yMm, mat.heightMm));
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [bottom, top] = [Math.min(...ys), Math.max(...ys)];
  const room = { width: DRAWING_PX - 2 * EDGE, height: DRAWING_PX - 2 * EDGE - FOOT };
  const scale = Math.min(
    room.width / Math.max(LEAST_MM, right - left),
    room.height / Math.max(LEAST_MM, top - bottom),
  );
  const place = ({ xMm, yMm }: Pick<LinePoint, 'xMm' | 'yMm'>) =>
    [
      DRAWING_PX / 2 + (xMm - (left + right) / 2) * scale,
      EDGE + room.height / 2 - (yMm - (bottom + top) / 2) * scale,
    ] as const;
  return {
    place,
    scale,
    lineWidth: Math.max(WIDTH_PX[0], Math.min(WIDTH_PX[1], LINE_MM * scale)),
  };
}

/** Draws it, `DRAWING_PX` wide and tall. */
export function drawDrawing(
  pen: DrawingPen,
  points: readonly LinePoint[],
  mat: MatSize,
  ink: Ink,
  site: string,
): void {
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, DRAWING_PX, DRAWING_PX);
  const { place, lineWidth } = drawingPlace(points, mat);
  // A line that left the mat ends at its edge, as on the page.
  const [left, top] = place({ xMm: 0, yMm: mat.heightMm });
  const [right, bottom] = place({ xMm: mat.widthMm, yMm: 0 });
  pen.save();
  pen.beginPath();
  pen.rect(left, top, right - left, bottom - top);
  pen.clip();
  drawLine(pen, points, 0, points.length - 1, ink, lineWidth, place);
  pen.restore();
  pen.font = `600 30px ${FONT}`;
  pen.textAlign = 'right';
  pen.textBaseline = 'alphabetic';
  pen.fillStyle = '#6b7480';
  pen.fillText(site, DRAWING_PX - EDGE / 2, DRAWING_PX - EDGE / 2);
}
