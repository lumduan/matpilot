/**
 * Draws a program as one picture, a PNG (ADR 0042 D18), where ./picture.ts puts everything. Made on
 * this device from the blocks' own drawings (../blocks/picture.ts) and the code of the program's
 * link; only this site's own pictures of the parts are read, and nothing is sent.
 *
 * The blocks go on a canvas as SVG pictures, one for each piece. An SVG drawn as a picture reads
 * nothing from outside itself, so the pictures on the blocks (a motor, a sensor, an arrow) are drawn
 * on top of it one by one, each once loaded: not put inside, where they would be there again for
 * every block.
 *
 * Loaded when the button is pressed (src/hooks/useProgramPicture.ts).
 */
import { FONT, fit } from '../learn/certificate-picture';
import {
  JOIN,
  LEAST_WIDTH,
  MARGIN,
  NAME_SIZE,
  PAD,
  blocksBetween,
  layoutPicture,
  layoutWithCode,
  nameLines,
  pixelsPerPoint,
  readableOnPaper,
  type BlockImage,
  type Card,
  type NameLines,
  type PictureLayout,
  type PicturePiece,
  type StackDrawing,
} from './picture';
import { QR_QUIET, type QrCode } from './qr';

/** The light theme's colours in both themes: it is for paper. */
const PAPER = '#ffffff';
const INK = '#1b1f24';
const MUTED = '#59636e';
const GREEN = '#1d5c39';
const TAB = '#d5dae0';

const LOGO = '/icons/icon-192.png';
const SITE = 'matpilot.org';

export interface PictureWords {
  readonly name: string;
  /** The program's tabs, and the one on the picture: drawn when there is more than one. */
  readonly tabs: readonly string[];
  readonly shown: string;
  /** Said where the code would be, when the program is too big for one. */
  readonly noCode: string | null;
}

/** The link's code, and how the link starts (ADR 0042 D17). */
export interface PictureCode {
  readonly code: QrCode;
  readonly start: string;
}

export interface ProgramPicture {
  readonly stacks: readonly StackDrawing[];
  /** The blocks' language, which chooses their letters. */
  readonly lang: string;
  readonly words: PictureWords;
  readonly code: PictureCode | null;
}

export type MadePicture =
  | {
      readonly ok: true;
      readonly blob: Blob;
      /** Whether its words can be read on A4 (READABLE in ./picture.ts). */
      readonly readable: boolean;
    }
  | { readonly ok: false; readonly why: 'too-big' };

const LOGO_SIZE = 52;
const LINE = 100;
const TABS = 92;
const CODE_WORDS = 72;

const headHeight = (words: PictureWords, lines: number): number =>
  LOGO_SIZE + LINE * lines + (words.tabs.length > 1 ? TABS : 30);

const squaresOf = (code: QrCode) => code.size + 2 * QR_QUIET;

/** The line that says there is no code. */
const NO_CODE: Card = { width: LEAST_WIDTH - 2 * MARGIN, height: 60 };

/** Where everything goes, and how big a square of the code is (0: there is none). */
function layoutOf({ stacks, code, words }: ProgramPicture, nameHeight: number) {
  const head = headHeight(words, nameHeight);
  if (code) return layoutWithCode(stacks, squaresOf(code.code), CODE_WORDS, head);
  const layout = layoutPicture(stacks, NO_CODE, head);
  return layout && { layout, square: 0 };
}

const two = (value: number) => String(Math.round(value * 100) / 100);

/** A piece of a stack as an SVG picture `pixels` wide for each unit. */
export function pieceSvg(
  stack: StackDrawing,
  piece: Pick<PicturePiece, 'from' | 'to' | 'goesOnAt'>,
  lang: string,
  pixels: number,
): { readonly svg: string; readonly width: number; readonly height: number } {
  const blocks = blocksBetween(stack, piece.from, piece.to);
  const right = Math.max(0, ...blocks.map((block) => block.right));
  const width = right + 2 * PAD;
  // A block's tab hangs down into the next one: where a stack is cut it is seen whole.
  const height = piece.to - piece.from + 2 * PAD + (piece.goesOnAt === null ? 0 : TAB_BELOW);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" lang="${lang}" xml:lang="${lang}"` +
    ` width="${two(width * pixels)}" height="${two(height * pixels)}"` +
    ` viewBox="${-PAD} ${two(piece.from - PAD)} ${two(width)} ${two(height)}">` +
    `${blocks.map((block) => block.svg).join('')}</svg>`;
  return { svg, width, height };
}

/** How far the tab under a block reaches, in units. */
const TAB_BELOW = 9;

/** A picture ready to draw; its error when it does not come. */
function loaded(src: string): Promise<HTMLImageElement> {
  return new Promise((done, failed) => {
    const image = new Image();
    image.onload = () => {
      // Safari may still be taking it apart when it says it is loaded.
      image.decode().then(
        () => done(image),
        () => done(image),
      );
    };
    image.onerror = () => failed(new Error(`a picture did not come: ${src.slice(0, 80)}`));
    image.src = src;
  });
}

const svgAddress = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** A picture in its box, whole and in the middle of it, as an SVG `<image>` shows one. */
function drawInBox(pen: CanvasRenderingContext2D, image: HTMLImageElement, box: BlockImage) {
  const wide = image.naturalWidth || box.width;
  const high = image.naturalHeight || box.height;
  const scale = Math.min(box.width / wide, box.height / high);
  pen.drawImage(
    image,
    (box.width - wide * scale) / 2,
    (box.height - high * scale) / 2,
    wide * scale,
    high * scale,
  );
}

function drawPiece(
  pen: CanvasRenderingContext2D,
  layout: PictureLayout,
  piece: PicturePiece,
  drawing: ReturnType<typeof pieceSvg>,
  picture: HTMLImageElement,
  stack: StackDrawing,
  parts: ReadonlyMap<string, HTMLImageElement>,
) {
  const { scale } = layout;
  pen.save();
  pen.translate(piece.x, piece.y);
  pen.beginPath();
  pen.rect(0, 0, drawing.width * scale, drawing.height * scale);
  pen.clip();
  pen.drawImage(picture, 0, 0, drawing.width * scale, drawing.height * scale);
  pen.scale(scale, scale);
  pen.translate(PAD, PAD - piece.from);
  for (const block of blocksBetween(stack, piece.from, piece.to)) {
    for (const box of block.images) {
      const image = parts.get(box.href);
      if (!image) continue;
      pen.save();
      pen.transform(...box.matrix);
      drawInBox(pen, image, box);
      pen.restore();
    }
  }
  pen.restore();
}

/** The number where a stack goes on in another column, with an arrow down. */
function drawJoin(pen: CanvasRenderingContext2D, at: number, x: number, y: number) {
  const r = 24;
  pen.fillStyle = MUTED;
  pen.beginPath();
  pen.arc(x + r, y, r, 0, 2 * Math.PI);
  pen.fill();
  pen.fillStyle = PAPER;
  pen.textAlign = 'center';
  pen.font = `700 30px ${FONT}`;
  pen.fillText(String(at), x + r, y + 11);
  pen.strokeStyle = MUTED;
  pen.lineWidth = 7;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.beginPath();
  pen.moveTo(x + 2 * r + 30, y - 20);
  pen.lineTo(x + 2 * r + 30, y + 18);
  pen.moveTo(x + 2 * r + 14, y + 2);
  pen.lineTo(x + 2 * r + 30, y + 18);
  pen.lineTo(x + 2 * r + 46, y + 2);
  pen.stroke();
}

/** The tabs as the page shows them: the one on the picture filled, the others beside it. */
function drawTabs(pen: CanvasRenderingContext2D, words: PictureWords, y: number, room: number) {
  const size = 32;
  pen.font = `600 ${size}px ${FONT}`;
  pen.textAlign = 'left';
  const widthOf = (text: string) => pen.measureText(text).width + 44;
  let shown = [...words.tabs];
  const total = (names: readonly string[]) =>
    names.reduce((sum, name) => sum + widthOf(name) + 12, 0);
  // Too many for the picture's width: the one shown, and how many more there are.
  if (total(shown) > room) shown = [words.shown, `+${words.tabs.length - 1}`];
  let x = MARGIN;
  for (const name of shown) {
    const width = widthOf(name);
    const on = name === words.shown;
    pen.fillStyle = on ? INK : PAPER;
    pen.strokeStyle = on ? INK : TAB;
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(x, y + 54);
    pen.lineTo(x, y + 14);
    pen.arcTo(x, y, x + 14, y, 14);
    pen.arcTo(x + width, y, x + width, y + 14, 14);
    pen.lineTo(x + width, y + 54);
    pen.closePath();
    pen.fill();
    pen.stroke();
    pen.fillStyle = on ? PAPER : MUTED;
    pen.fillText(name, x + 22, y + 38);
    x += width + 12;
  }
}

function drawHead(
  pen: CanvasRenderingContext2D,
  words: PictureWords,
  name: NameLines,
  logo: HTMLImageElement | null,
  width: number,
) {
  const room = width - 2 * MARGIN;
  pen.textBaseline = 'alphabetic';
  pen.textAlign = 'left';
  if (logo) pen.drawImage(logo, MARGIN, MARGIN, LOGO_SIZE, LOGO_SIZE);
  pen.fillStyle = MUTED;
  pen.font = `600 34px ${FONT}`;
  pen.fillText(SITE, MARGIN + LOGO_SIZE + 16, MARGIN + 38);
  pen.fillStyle = INK;
  let y = MARGIN + LOGO_SIZE;
  pen.font = `800 ${name.size}px ${FONT}`;
  for (const line of name.lines) {
    y += LINE;
    pen.fillText(line, MARGIN, y - 22);
  }
  if (words.tabs.length > 1) drawTabs(pen, words, y + 6, room);
}

/** The code's squares on whole pixels, so that none is blurred; under it, how the link starts. */
function drawCode(
  pen: CanvasRenderingContext2D,
  { code, start }: PictureCode,
  x: number,
  y: number,
  points: number,
  pixels: number,
) {
  const squares = squaresOf(code);
  const side = squares * points;
  const square = Math.floor(points * pixels);
  const left = Math.round(x * pixels + (side * pixels - squares * square) / 2);
  const top = Math.round(y * pixels);
  pen.save();
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = '#000000';
  code.rows.forEach((row, at) => {
    for (let from = 0; from < code.size; from += 1) {
      if (!row[from]) continue;
      let to = from;
      while (to < code.size && row[to]) to += 1;
      pen.fillRect(
        left + (from + QR_QUIET) * square,
        top + (at + QR_QUIET) * square,
        (to - from) * square,
        square,
      );
      from = to;
    }
  });
  pen.restore();
  // The eye of the dialog's own line (src/components/Icon.tsx), then the address.
  const eye = 48;
  pen.textAlign = 'left';
  fit(pen, start, side - 2 * MARGIN_CODE - eye - 14, 40, '700');
  const wide = pen.measureText(start).width + eye + 14;
  const from = x + (side - wide) / 2;
  const middle = y + side + 18;
  pen.strokeStyle = GREEN;
  pen.fillStyle = GREEN;
  pen.lineWidth = 4;
  pen.beginPath();
  pen.moveTo(from, middle);
  pen.quadraticCurveTo(from + eye / 2, middle - 30, from + eye, middle);
  pen.quadraticCurveTo(from + eye / 2, middle + 30, from, middle);
  pen.closePath();
  pen.stroke();
  pen.beginPath();
  pen.arc(from + eye / 2, middle, 7, 0, 2 * Math.PI);
  pen.fill();
  pen.fillText(start, from + eye + 14, middle + 13);
}

const MARGIN_CODE = 10;

/** Makes the picture. Throws when this browser cannot, rather than hand over a blank one. */
export async function makePicture(program: ProgramPicture): Promise<MadePicture> {
  const { stacks, lang, words, code } = program;
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('no canvas');
  // The name's lines need the picture's width, and that needs the name's height.
  const nameIn = (layout: PictureLayout) => {
    pen.font = `800 ${NAME_SIZE}px ${FONT}`;
    return nameLines((text) => pen.measureText(text).width, words.name, layout.width - 2 * MARGIN);
  };
  let found = layoutOf(program, 1);
  if (found && nameIn(found.layout).lines.length > 1) found = layoutOf(program, 2);
  if (!found) return { ok: false, why: 'too-big' };
  const { layout, square } = found;
  const name = nameIn(layout);
  const pixels = pixelsPerPoint(layout);
  const drawings = layout.pieces.map((piece) =>
    pieceSvg(stacks[piece.stack]!, piece, lang, layout.scale * pixels),
  );
  const parts = new Map<string, HTMLImageElement>();
  const addresses = new Set(
    stacks.flatMap((stack) => stack.blocks.flatMap((block) => block.images.map((at) => at.href))),
  );
  const [logo, pictures] = await Promise.all([
    loaded(LOGO).catch(() => null),
    Promise.all(drawings.map(({ svg }) => loaded(svgAddress(svg)))),
    // One that does not come is left out: the blocks can still be read.
    ...[...addresses].map(async (href) => {
      const image = await loaded(href).catch(() => null);
      if (image) parts.set(href, image);
    }),
  ]);
  canvas.width = Math.round(layout.width * pixels);
  canvas.height = Math.round(layout.height * pixels);
  pen.fillStyle = PAPER;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.scale(pixels, pixels);
  pen.imageSmoothingQuality = 'high';
  drawHead(pen, words, name, logo, layout.width);
  layout.pieces.forEach((piece, at) => {
    drawPiece(pen, layout, piece, drawings[at]!, pictures[at]!, stacks[piece.stack]!, parts);
    if (piece.joinsAt !== null) drawJoin(pen, piece.joinsAt, piece.x, piece.y - JOIN / 2 - 4);
    if (piece.goesOnAt !== null) {
      const end = piece.y + (piece.to - piece.from + 2 * PAD) * layout.scale;
      drawJoin(pen, piece.goesOnAt, piece.x, end + JOIN / 2 + 10);
    }
  });
  if (code) drawCode(pen, code, layout.card.x, layout.card.y, square, pixels);
  else if (words.noCode) {
    pen.textAlign = 'left';
    pen.fillStyle = MUTED;
    fit(pen, words.noCode, NO_CODE.width, 34, '400');
    pen.fillText(words.noCode, layout.card.x, layout.card.y + 40);
  }
  // A canvas the browser gave no room to is clear where the paper is white: no blank picture.
  if (pen.getImageData(0, 0, 1, 1).data[3] !== 255) throw new Error('the canvas is blank');
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  // Safari keeps a canvas's memory for a while: given back at once.
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('no picture');
  return { ok: true, blob, readable: readableOnPaper(layout) };
}
