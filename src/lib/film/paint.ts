/**
 * What is on a film's pictures besides the run (ADR 0062): the ground under a mat drawn from above,
 * how fast it plays, the site's name small in a corner, and, when the run is over, what it came to:
 * the drawing (ADR 0059), or the sign of a level that passed. No name of a child and no date.
 */
import { signSide, type ViewBox } from '../ldraw/sign-side';
import { FILM } from './plan';

/** What a run came to, as the film ends. */
export type FilmEnd =
  /** A picture to end on, square and white round its edges: the drawing. */
  | { readonly kind: 'picture'; readonly picture: HTMLCanvasElement }
  /** The sign over the robot: its word in the language shown, and the stars earned. */
  | { readonly kind: 'sign'; readonly title: string; readonly stars: number };

/** What painting needs of a canvas: a test hands in a recorder. */
export type FilmPen = Pick<
  CanvasRenderingContext2D,
  | 'arcTo'
  | 'beginPath'
  | 'closePath'
  | 'drawImage'
  | 'fill'
  | 'fillRect'
  | 'fillText'
  | 'lineTo'
  | 'measureText'
  | 'moveTo'
  | 'restore'
  | 'save'
> &
  Pick<
    CanvasRenderingContext2D,
    'fillStyle' | 'font' | 'globalAlpha' | 'textAlign' | 'textBaseline'
  >;

/** The page's own letters (globals.css). */
const FONT =
  "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Helvetica Neue', Arial, sans-serif";
const INK = '#22304a';
const PLATE = 'rgb(255 255 255 / 78%)';
/** The wooden table of the 3D view (../ldraw/view3d.ts), round a mat seen from above. */
const TABLE = '#e2d2b6';
const SITE = 'matpilot.org';
const EDGE = 16;
const MARK_PX = 24;

/** A plate with round corners. */
function plate(pen: FilmPen, x: number, y: number, width: number, height: number, round: number) {
  pen.beginPath();
  pen.moveTo(x + round, y);
  pen.arcTo(x + width, y, x + width, y + height, round);
  pen.arcTo(x + width, y + height, x, y + height, round);
  pen.arcTo(x, y + height, x, y, round);
  pen.arcTo(x, y, x + width, y, round);
  pen.closePath();
  pen.fill();
}

/** The site's name, in the corner the robot is in least: under the mat, at its right. */
function site(pen: FilmPen) {
  pen.font = `600 ${MARK_PX}px ${FONT}`;
  pen.textAlign = 'left';
  pen.textBaseline = 'middle';
  const wide = pen.measureText(SITE).width + 20;
  const [x, y] = [FILM.width - EDGE - wide, FILM.height - EDGE - 34];
  pen.fillStyle = PLATE;
  plate(pen, x, y, wide, 34, 9);
  pen.fillStyle = INK;
  pen.fillText(SITE, x + 10, y + 18);
}

/** "▸▸ ×4", at the top left, while a long run plays faster than it was driven. */
function faster(pen: FilmPen, speed: number) {
  const text = `×${speed}`;
  pen.font = `700 ${MARK_PX}px ${FONT}`;
  pen.textAlign = 'left';
  pen.textBaseline = 'middle';
  const wide = pen.measureText(text).width + 58;
  pen.fillStyle = PLATE;
  plate(pen, EDGE, EDGE, wide, 34, 9);
  pen.fillStyle = INK;
  for (const x of [EDGE + 11, EDGE + 25]) {
    pen.beginPath();
    pen.moveTo(x, EDGE + 9);
    pen.lineTo(x + 13, EDGE + 17);
    pen.lineTo(x, EDGE + 25);
    pen.closePath();
    pen.fill();
  }
  pen.fillText(text, EDGE + 47, EDGE + 18);
}

/** A star with its middle at (x, y). */
function star(pen: FilmPen, x: number, y: number, size: number) {
  pen.beginPath();
  for (let k = 0; k < 10; k += 1) {
    const far = k % 2 === 0 ? size : size * 0.45;
    const turn = ((k * 36 - 90) * Math.PI) / 180;
    const [px, py] = [x + far * Math.cos(turn), y + far * Math.sin(turn)];
    if (k === 0) pen.moveTo(px, py);
    else pen.lineTo(px, py);
  }
  pen.closePath();
  pen.fill();
}

/**
 * The sign, as on the page (`.learn-banner`): white words on green, and the stars. At the top, or
 * above the site's name when the robot is at the top.
 */
function sign(pen: FilmPen, title: string, stars: number, robot: ViewBox | null) {
  const letters = 54;
  pen.font = `800 ${letters}px ${FONT}`;
  pen.textAlign = 'left';
  pen.textBaseline = 'middle';
  const said = pen.measureText(title).width;
  const wide = said + 3 * 56 + 90;
  const high = 104;
  const x = (FILM.width - wide) / 2;
  const foot = 64;
  const side = signSide(
    { width: FILM.width, height: FILM.height - foot + 12 },
    { width: wide, height: high + 22 },
    robot,
  );
  const y = side === 'top' ? 34 : FILM.height - foot - high;
  pen.fillStyle = '#15803d';
  plate(pen, x, y, wide, high, 26);
  pen.fillStyle = '#ffffff';
  pen.fillText(title, x + 36, y + high / 2 + 3);
  for (let k = 0; k < 3; k += 1) {
    pen.fillStyle = k < stars ? '#ffd84d' : 'rgb(255 255 255 / 40%)';
    star(pen, x + 36 + said + 46 + k * 56, y + high / 2, 25);
  }
}

/** One picture: the run as `view` shows it now, and over it, by `after`, what it came to. */
export function paintFilm(
  pen: FilmPen,
  view: HTMLCanvasElement,
  {
    speed,
    after,
    end,
    robot = null,
  }: {
    readonly speed: number;
    /** How much of the end is there, 0 to 1. */
    readonly after: number;
    readonly end: FilmEnd;
    /** Where the robot is, for the sign to stay off it. */
    readonly robot?: ViewBox | null;
  },
): void {
  const { width, height } = FILM;
  pen.fillStyle = TABLE;
  pen.fillRect(0, 0, width, height);
  pen.drawImage(view, 0, 0, width, height);
  if (speed > 1) faster(pen, speed);
  site(pen);
  if (after <= 0) return;
  pen.save();
  pen.globalAlpha = after;
  if (end.kind === 'picture') {
    pen.fillStyle = '#ffffff';
    pen.fillRect(0, 0, width, height);
    pen.drawImage(end.picture, (width - height) / 2, 0, height, height);
  } else sign(pen, end.title, end.stars, robot);
  pen.restore();
}
