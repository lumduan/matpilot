/**
 * A program as a picture (ADR 0042 D18): where everything goes on it. The program's name on top, its
 * blocks, and the QR code of its link, on a sheet that an A4 page holds. Only numbers here:
 * ./picture-draw.ts draws it, and the blocks come from the editor (../blocks/picture.ts).
 *
 * A long stack is laid out as a newspaper lays out a long text: cut between two blocks, and carried
 * on at the top of the next column, with the same number at both ends. A picture of one column
 * would be as narrow as a ribbon, and nobody could read it on paper.
 */

/** A picture on a block: a file of this site, or a `data:` address. */
export interface BlockImage {
  readonly href: string;
  readonly width: number;
  readonly height: number;
  /** Where it stands in its stack: a to f of an SVG matrix. */
  readonly matrix: readonly [number, number, number, number, number, number];
}

/** One block by itself, without the blocks in it or after it; its place is in its stack. */
export interface BlockDrawing {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  /** SVG elements with every style they need written on them, placed in the stack. */
  readonly svg: string;
  readonly images: readonly BlockImage[];
}

/** Where a stack may be cut: over a block that follows another. */
export interface StackCut {
  readonly at: number;
  /** How many blocks the cut goes through. */
  readonly depth: number;
}

/** Blocks that hang together, in the workspace's own units (a block's letters are 16 of them). */
export interface StackDrawing {
  /** A block before those inside it and after it, so that the later one is drawn on top. */
  readonly blocks: readonly BlockDrawing[];
  /** From the top. */
  readonly cuts: readonly StackCut[];
}

/**
 * The sheet, in points of 1/12 mm: A4 (210 × 297 mm) less 10 mm at each edge, which printers leave
 * white. Everything below is in these points, except where it says units (of the workspace).
 */
export const POINTS_PER_MM = 12;
export const SHEET = { short: 190 * POINTS_PER_MM, long: 277 * POINTS_PER_MM } as const;

/** White round everything, so that nothing touches the edge of a phone's screen. */
export const MARGIN = 60;
const GAP = 64;
/** Room for the number at the end of a column that goes on, and at the start of the next. */
export const JOIN = 72;
/** Room round a stack for the lines at its edge, in units. */
export const PAD = 3;

/** The biggest the blocks get, in points for a unit: their letters are then 5.6 mm high. */
const BIGGEST = 4.2;
/** Down to here a stack is made smaller to stay in one piece (letters of 3.2 mm, 9 pt)... */
const WHOLE = 2.4;
/** ... below, it is cut, and starts from here again. */
const BIGGEST_CUT = 3.2;
/**
 * The smallest: the letters are then 0.8 mm high, for a screen that can zoom in. A program that
 * does not fit so either gets no picture.
 */
const SMALLEST = 0.6;
const STEP = 0.96;
/**
 * Below this the letters are too small to read on A4: their small letters (half as high as the
 * font, 16 units) would be under 1.2 mm, the least the EU asks of the words on a packet of food
 * (Regulation 1169/2011, article 13(2): https://www.legislation.gov.uk/eur/2011/1169/article/13).
 */
export const READABLE = (1.2 * POINTS_PER_MM) / (16 / 2);

/** A box that is not made smaller: the code with its address, or the line that says there is none. */
export interface Card {
  readonly width: number;
  readonly height: number;
}

export interface PicturePiece {
  readonly stack: number;
  /** The part of the stack it shows, in units. */
  readonly from: number;
  readonly to: number;
  /** Its left top corner on the picture. */
  readonly x: number;
  readonly y: number;
  /** The number where it goes on from another column, and where it goes on in the next. */
  readonly joinsAt: number | null;
  readonly goesOnAt: number | null;
}

export interface PictureLayout {
  readonly width: number;
  readonly height: number;
  /** Points for a unit. */
  readonly scale: number;
  readonly pieces: readonly PicturePiece[];
  readonly card: { readonly x: number; readonly y: number };
}

/** Whether the words on the blocks can be read once the picture is printed on A4. */
export const readableOnPaper = (layout: PictureLayout): boolean => layout.scale >= READABLE;

export const stackHeight = (stack: StackDrawing): number =>
  Math.max(0, ...stack.blocks.map((block) => block.bottom));

/** The blocks that show between two heights of a stack. */
export const blocksBetween = (stack: StackDrawing, from: number, to: number) =>
  stack.blocks.filter((block) => block.top < to - 0.5 && block.bottom > from + 0.5);

const widthBetween = (stack: StackDrawing, from: number, to: number): number =>
  Math.max(0, ...blocksBetween(stack, from, to).map((block) => block.right));

/** The least room a stack needs, in square units, however it is cut: at each height its width. */
function roomFor(stack: StackDrawing): number {
  const widths = new Float64Array(Math.ceil(stackHeight(stack)));
  for (const block of stack.blocks) {
    const end = Math.floor(block.bottom);
    for (let at = Math.ceil(block.top); at < end; at += 1) {
      widths[at] = Math.max(widths[at]!, block.right);
    }
  }
  return widths.reduce((sum, width) => sum + width, 0);
}

interface Part {
  readonly from: number;
  readonly to: number;
}

/**
 * A stack in parts no higher than `most` units; null when it cannot be cut so. In the last third of
 * a part the best cut goes through the fewest blocks: "repeat" and what is in it stay together.
 */
export function cutStack(
  height: number,
  cuts: readonly StackCut[],
  most: number,
): readonly Part[] | null {
  const parts: Part[] = [];
  let from = 0;
  while (height - from > most) {
    const start = from;
    const may = cuts.filter((cut) => cut.at > start && cut.at - start <= most);
    const late = may.filter((cut) => cut.at - start > (most * 2) / 3);
    const fewest = Math.min(...late.map((cut) => cut.depth));
    const to = (late.filter((cut) => cut.depth === fewest).at(-1) ?? may.at(-1))?.at;
    if (to === undefined) return null;
    parts.push({ from, to });
    from = to;
  }
  return [...parts, { from, to: height }];
}

interface Try {
  readonly layout: PictureLayout;
  readonly cuts: number;
  readonly score: number;
}

/** Everything in columns `most` points high, or null when something is higher than that. */
function inColumns(
  stacks: readonly StackDrawing[],
  heights: readonly number[],
  card: Card,
  head: number,
  scale: number,
  most: number,
  mayCut: boolean,
): Try | null {
  const top = MARGIN + head;
  const pieces: PicturePiece[] = [];
  let x = MARGIN;
  let y = 0;
  let columnWidth = 0;
  let deepest = 0;
  let joins = 0;
  /** Where a box of this size goes: under the last one, or in a new column. */
  const place = (width: number, height: number) => {
    if (y > 0 && y + GAP + height > most) {
      x += columnWidth + GAP;
      y = 0;
      columnWidth = 0;
    } else if (y > 0) y += GAP;
    const at = { x, y: top + y };
    y += height;
    columnWidth = Math.max(columnWidth, width);
    deepest = Math.max(deepest, y);
    return at;
  };
  for (const [index, stack] of stacks.entries()) {
    const height = heights[index]!;
    const whole = (height + 2 * PAD) * scale;
    let parts: readonly Part[] | null = [{ from: 0, to: height }];
    if (whole > most) {
      if (!mayCut) return null;
      parts = cutStack(height, stack.cuts, (most - 2 * JOIN) / scale - 2 * PAD);
      if (!parts) return null;
    }
    for (const [at, part] of parts.entries()) {
      const first = at === 0;
      const last = at === parts.length - 1;
      const above = first ? 0 : JOIN;
      const spot = place(
        (widthBetween(stack, part.from, part.to) + 2 * PAD) * scale,
        above + (part.to - part.from + 2 * PAD) * scale + (last ? 0 : JOIN),
      );
      pieces.push({
        stack: index,
        ...part,
        x: spot.x,
        y: spot.y + above,
        joinsAt: first ? null : joins,
        goesOnAt: last ? null : (joins += 1),
      });
    }
  }
  if (card.height > most) return null;
  const cardAt = place(card.width, card.height);
  const width = Math.max(x + columnWidth + MARGIN, LEAST_WIDTH);
  const height = top + deepest + MARGIN;
  const fits =
    Math.min(width, height) <= SHEET.short + 0.5 && Math.max(width, height) <= SHEET.long + 0.5;
  if (!fits) return null;
  const long = Math.max(width, height) / Math.min(width, height);
  return {
    layout: { width, height, scale, pieces, card: cardAt },
    cuts: joins,
    // The smallest picture, unless it is a ribbon.
    score: width * height * Math.max(1, long / 1.8) ** 2,
  };
}

/** Narrower, and the program's name would have no room. */
export const LEAST_WIDTH = 1000;

/** The best of every height the columns can have, at one scale: the fewest cuts, then the size. */
function bestAt(
  stacks: readonly StackDrawing[],
  heights: readonly number[],
  card: Card,
  head: number,
  scale: number,
  mayCut: boolean,
): PictureLayout | null {
  let best: Try | null = null;
  for (const side of [SHEET.long, SHEET.short]) {
    const room = side - 2 * MARGIN - head;
    for (let tenths = 10; tenths >= 2; tenths -= 1) {
      const found = inColumns(stacks, heights, card, head, scale, (room * tenths) / 10, mayCut);
      if (!found) continue;
      const better =
        !best ||
        found.cuts < best.cuts ||
        (found.cuts === best.cuts && found.score < best.score - 1);
      if (better) best = found;
    }
  }
  return best?.layout ?? null;
}

/**
 * Where the stacks and the card go under a head this high: the biggest blocks with which all of it
 * fits on one sheet, upright or lying. Null when even the smallest do not fit.
 */
export function layoutPicture(
  stacks: readonly StackDrawing[],
  card: Card,
  head: number,
): PictureLayout | null {
  const heights = stacks.map(stackHeight);
  // No need to try what cannot fit: a program of thousands of blocks would keep a phone busy.
  const room = stacks.reduce((sum, stack) => sum + roomFor(stack), 0);
  const most = Math.sqrt((SHEET.short * SHEET.long) / room);
  for (const [from, to, mayCut] of [
    [BIGGEST, WHOLE, false],
    [BIGGEST_CUT, SMALLEST, true],
  ] as const) {
    for (let scale = from; scale >= to; scale *= STEP) {
      if (scale > most) continue;
      const found = bestAt(stacks, heights, card, head, scale, mayCut);
      if (found) return found;
    }
  }
  return null;
}

/** The program's name: the size of its letters, and the lines it is in. */
export interface NameLines {
  readonly size: number;
  readonly lines: readonly string[];
}

/** The biggest letters of the name, in points. */
export const NAME_SIZE = 72;

/** Where a line may break: Thai has no spaces, so the browser is asked where a word ends. */
function wordsOf(text: string): string[] {
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return text.match(/[^ ]+ */g) ?? [];
  return [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)].map(
    (part) => part.segment,
  );
}

/**
 * The name in one line, or in two about as long as each other when one line would make it small.
 * `widthOf` measures a text at `NAME_SIZE`.
 */
export function nameLines(
  widthOf: (text: string) => number,
  name: string,
  room: number,
): NameLines {
  const sizeFor = (lines: readonly string[]) =>
    Math.min(NAME_SIZE, Math.floor((NAME_SIZE * room) / Math.max(1, ...lines.map(widthOf))));
  const whole = { size: sizeFor([name]), lines: [name] };
  if (whole.size >= NAME_SIZE * 0.8) return whole;
  let best: NameLines = whole;
  const words = wordsOf(name);
  for (let at = 1; at < words.length; at += 1) {
    const lines = [words.slice(0, at).join('').trim(), words.slice(at).join('').trim()];
    if (!lines[0] || !lines[1]) continue;
    const size = sizeFor(lines);
    if (size > best.size) best = { size, lines };
  }
  return best;
}

/**
 * Pixels for a point. Small letters get more of them, for a screen that zooms in. The biggest
 * picture is then 3,040 × 4,432, 13.5 million pixels: an older iPhone gives a canvas of more than
 * 4,096 × 4,096 (16.8 million) no room at all and says nothing, so the picture would be blank
 * (WebKit, CanvasBase.cpp, `maxCanvasArea`, safari-7618-branch:
 * https://github.com/WebKit/WebKit/blob/safari-7618-branch/Source/WebCore/html/CanvasBase.cpp;
 * today's allows 8,192 × 8,192:
 * https://github.com/WebKit/WebKit/blob/1929e08d619160be44bd7a7f154477dec454569d/Source/WebCore/html/CanvasBase.cpp).
 */
export const pixelsPerPoint = (layout: PictureLayout): number =>
  readableOnPaper(layout) ? 1 : 4 / 3;

/** The code on a picture: a square's side, and where everything is with it. */
export interface CodeLayout {
  readonly square: number;
  readonly layout: PictureLayout;
}

/**
 * The least a square of the code is: 10 points, 0.83 mm on A4, or more while the whole code stays
 * under 45 mm. A phone's camera takes a picture about 1,920 points wide of what it sees; from half a
 * metre that is some 64 cm, so a square of 0.83 mm is about two and a half of them, as in ./part.ts.
 */
export const leastSquare = (squares: number): number =>
  Math.max(10, Math.floor((45 * POINTS_PER_MM) / squares));

/** Bigger is easier to read, and 14 points (1.17 mm) are enough, or a code of 80 mm. */
const GOOD_SQUARE = 14;
const GOOD_CODE = 80 * POINTS_PER_MM;

/**
 * Where everything goes with a code this many squares wide, and `under` points of words under it.
 * The code is bigger than it must be where that costs the blocks next to nothing.
 */
export function layoutWithCode(
  stacks: readonly StackDrawing[],
  squares: number,
  under: number,
  head: number,
): CodeLayout | null {
  const withSquare = (square: number): CodeLayout | null => {
    const side = squares * square;
    const layout = layoutPicture(stacks, { width: side, height: side + under }, head);
    return layout && { square, layout };
  };
  const least = withSquare(leastSquare(squares));
  let best = least;
  for (let square = GOOD_SQUARE; least && square > least.square; square -= 1) {
    if (square * squares > GOOD_CODE) continue;
    const found = withSquare(square);
    if (!found || found.layout.pieces.length > least.layout.pieces.length) continue;
    if (found.layout.scale < least.layout.scale * 0.93) continue;
    best = found;
    break;
  }
  return best;
}
