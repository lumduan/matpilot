/**
 * A certificate as a picture to keep or to send (proposed 2026-12-30): a phone has no printer, and
 * a family passes a picture on. Drawn on a canvas in this browser from what the certificate shows
 * (src/components/learn/Certificate.tsx); nothing is fetched but the site's own level pictures, and
 * nothing is sent.
 */

export interface CertificateWords {
  readonly brand: string;
  readonly title: string;
  readonly says: string;
  /** The learner's name; empty when none was typed: its line is left out. */
  readonly name: string;
  readonly finished: string;
  /** "Unit 4: Lines". */
  readonly what: string;
  readonly about: string;
  /** "★★★★☆ 28 of 33 stars in 11 levels". */
  readonly stars: string;
  readonly date: string;
  readonly site: string;
}

export interface CertificatePart {
  /** "4-2 One edge of the road". */
  readonly label: string;
  readonly picture: CanvasImageSource | null;
}

/** What drawing needs of a canvas: a test hands in a recorder. */
export type Pen = Pick<
  CanvasRenderingContext2D,
  'drawImage' | 'fillRect' | 'fillText' | 'measureText' | 'strokeRect' | 'fillStyle' | 'font'
> &
  Pick<CanvasRenderingContext2D, 'strokeStyle' | 'lineWidth' | 'textAlign' | 'textBaseline'>;

/** The picture's width; its height follows the number of levels. */
export const CERTIFICATE_WIDTH = 1200;
const EDGE = 90;
const INSIDE = CERTIFICATE_WIDTH - 2 * EDGE;
const COLUMNS = 4;
const GAP = 22;
const THUMB_WIDTH = (INSIDE - (COLUMNS - 1) * GAP) / COLUMNS;
/** The level pictures are 400 × 250. */
const THUMB_HEIGHT = THUMB_WIDTH * (250 / 400);
/** A picture, then its level's name in up to two lines. */
const ROW = THUMB_HEIGHT + 76;
const FACE = 250;

const PAPER = '#fffdf6';
const GOLD = '#c79a1a';
const DARK_GOLD = '#8a6d12';
const INK = '#1f2328';
const GREY = '#59636e';
/** The page's own letters (globals.css). */
export const FONT =
  "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Helvetica Neue', Arial, sans-serif";

const rowsOf = (levels: number) => Math.ceil(levels / COLUMNS);

export function certificateHeight(levels: number, named: boolean): number {
  return 872 + (named ? 108 : 0) + rowsOf(levels) * ROW + 150;
}

/** `text` in lines no wider than `width`, broken at its spaces; a longer word stays whole. */
export function linesOf(pen: Pick<Pen, 'measureText'>, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && pen.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return line ? [...lines, line] : lines;
}

/** Sets the biggest font up to `size` in which `text` is no wider than `width`. */
export function fit(
  pen: Pick<Pen, 'font' | 'measureText'>,
  text: string,
  width: number,
  size: number,
  style: string,
) {
  pen.font = `${style} ${size}px ${FONT}`;
  const wide = pen.measureText(text).width;
  if (wide > width) pen.font = `${style} ${Math.floor((size * width) / wide)}px ${FONT}`;
}

/** Draws the certificate, `CERTIFICATE_WIDTH` wide and `certificateHeight` tall. */
export function drawCertificate(
  pen: Pen,
  words: CertificateWords,
  face: CanvasImageSource | null,
  levels: readonly CertificatePart[],
) {
  const middle = CERTIFICATE_WIDTH / 2;
  const height = certificateHeight(levels.length, words.name !== '');
  pen.fillStyle = PAPER;
  pen.fillRect(0, 0, CERTIFICATE_WIDTH, height);
  pen.strokeStyle = GOLD;
  pen.lineWidth = 8;
  pen.strokeRect(24, 24, CERTIFICATE_WIDTH - 48, height - 48);
  pen.lineWidth = 3;
  pen.strokeRect(40, 40, CERTIFICATE_WIDTH - 80, height - 80);
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  const say = (text: string, y: number, size: number, colour: string, style = '400') => {
    pen.fillStyle = colour;
    fit(pen, text, INSIDE, size, style);
    pen.fillText(text, middle, y);
  };
  say(words.brand, 118, 28, DARK_GOLD, '700');
  say(words.title, 206, 76, INK, '800');
  say(words.says, 268, 32, INK);
  if (face) pen.drawImage(face, middle - FACE / 2, 300, FACE, FACE);
  let y = 552;
  if (words.name) {
    say(words.name, y + 78, 64, INK, '800');
    pen.fillStyle = GOLD;
    pen.fillRect(middle - 300, y + 102, 600, 4);
    y += 108;
  }
  say(words.finished, y + 58, 32, INK);
  say(words.what, y + 116, 46, INK, '800');
  // Two lines at the most: what does not fit is made smaller.
  pen.font = `400 30px ${FONT}`;
  const about = linesOf(pen, words.about, INSIDE);
  const shown = about.length > 2 ? [about[0]!, about.slice(1).join(' ')] : about;
  const first = y + (shown.length > 1 ? 172 : 190);
  shown.forEach((line, index) => say(line, first + index * 42, 30, GREY));
  say(words.stars, y + 278, 36, DARK_GOLD, '600');
  y += 320;
  levels.forEach(({ label, picture }, index) => {
    const column = index % COLUMNS;
    const row = Math.floor(index / COLUMNS);
    // The last row stands in the middle.
    const inRow = Math.min(COLUMNS, levels.length - row * COLUMNS);
    const left = middle - (inRow * THUMB_WIDTH + (inRow - 1) * GAP) / 2;
    const x = left + column * (THUMB_WIDTH + GAP);
    const top = y + row * ROW;
    if (picture) pen.drawImage(picture, x, top, THUMB_WIDTH, THUMB_HEIGHT);
    pen.strokeStyle = GOLD;
    pen.lineWidth = 2;
    pen.strokeRect(x, top, THUMB_WIDTH, THUMB_HEIGHT);
    pen.fillStyle = INK;
    pen.font = `400 21px ${FONT}`;
    const all = linesOf(pen, label, THUMB_WIDTH);
    const name = all.length > 2 ? [all[0]!, all.slice(1).join(' ')] : all;
    name.forEach((line, at) => {
      fit(pen, line, THUMB_WIDTH, 21, '400');
      pen.fillText(line, x + THUMB_WIDTH / 2, top + THUMB_HEIGHT + 30 + at * 25);
    });
  });
  say(words.date, height - 104, 30, INK, 'italic 400');
  say(words.site, height - 62, 26, DARK_GOLD, '700');
}
