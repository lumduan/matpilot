import { describe, expect, it } from 'vitest';
import {
  JOIN,
  LEAST_WIDTH,
  MARGIN,
  NAME_SIZE,
  PAD,
  POINTS_PER_MM,
  READABLE,
  SHEET,
  blocksBetween,
  cutStack,
  layoutPicture,
  layoutWithCode,
  leastSquare,
  nameLines,
  pixelsPerPoint,
  readableOnPaper,
  stackHeight,
  type PictureLayout,
  type StackCut,
  type StackDrawing,
} from './picture';
import { cleanProgramName, PROGRAM_NAME_MAX_LENGTH } from '../blocks/program-file';
import { SHARE_QR_MAX_VERSION } from './part';
import { QR_QUIET } from './qr';

const HEAD = 182;
const CARD = { width: 600, height: 672 };

/** A stack of blocks 48 high, each this wide; every fourth begins a "repeat" with the next two. */
function stackOf(count: number, width = 260): StackDrawing {
  const blocks = Array.from({ length: count }, (_, at) => ({
    left: 0,
    top: at * 48,
    right: width - (at % 3) * 20,
    bottom: (at + 1) * 48,
    svg: `<g id="b${at}"></g>`,
    images: [],
  }));
  const cuts = blocks.slice(1).map((block, at) => ({ at: block.top, depth: at % 4 === 1 ? 1 : 0 }));
  return { blocks, cuts };
}

const laid = (stacks: readonly StackDrawing[], card = CARD, head = HEAD): PictureLayout => {
  const layout = layoutPicture(stacks, card, head);
  if (!layout) throw new Error('too big');
  return layout;
};

/** Every box of a layout: the pieces with their numbers, and the card. */
const boxesOf = (layout: PictureLayout, stacks: readonly StackDrawing[], card = CARD) => [
  ...layout.pieces.map((piece) => {
    const above = piece.joinsAt === null ? 0 : JOIN;
    const below = piece.goesOnAt === null ? 0 : JOIN;
    const right = Math.max(
      ...blocksBetween(stacks[piece.stack]!, piece.from, piece.to).map((block) => block.right),
    );
    return {
      left: piece.x,
      top: piece.y - above,
      right: piece.x + (right + 2 * PAD) * layout.scale,
      bottom: piece.y + (piece.to - piece.from + 2 * PAD) * layout.scale + below,
    };
  }),
  {
    left: layout.card.x,
    top: layout.card.y,
    right: layout.card.x + card.width,
    bottom: layout.card.y + card.height,
  },
];

const CASES: readonly [string, readonly StackDrawing[]][] = [
  ['one block', [stackOf(1)]],
  ['a small program', [stackOf(6)]],
  ['a wide one', [stackOf(5, 900)]],
  ['two stacks and a loose block', [stackOf(8), stackOf(5, 400), stackOf(1, 120)]],
  ['forty blocks', [stackOf(40)]],
  ['two hundred blocks', [stackOf(200)]],
  ['many stacks', Array.from({ length: 14 }, (_, at) => stackOf(2 + (at % 5)))],
];

describe('where everything goes on the picture', () => {
  it.each(CASES)('%s: on the sheet, and nothing over anything else', (_, stacks) => {
    const layout = laid(stacks);
    expect(Math.min(layout.width, layout.height)).toBeLessThanOrEqual(SHEET.short + 1);
    expect(Math.max(layout.width, layout.height)).toBeLessThanOrEqual(SHEET.long + 1);
    expect(layout.width).toBeGreaterThanOrEqual(LEAST_WIDTH);
    const boxes = boxesOf(layout, stacks);
    for (const [at, box] of boxes.entries()) {
      expect(box.left).toBeGreaterThanOrEqual(MARGIN - 0.01);
      expect(box.top).toBeGreaterThanOrEqual(MARGIN + HEAD - 0.01);
      expect(box.right).toBeLessThanOrEqual(layout.width - MARGIN + 0.01);
      expect(box.bottom).toBeLessThanOrEqual(layout.height - MARGIN + 0.01);
      for (const other of boxes.slice(at + 1)) {
        const apart =
          box.right <= other.left ||
          other.right <= box.left ||
          box.bottom <= other.top ||
          other.bottom <= box.top;
        expect(apart).toBe(true);
      }
    }
  });

  it.each(CASES)('%s: every block once, in order', (_, stacks) => {
    const { pieces } = laid(stacks);
    const shown = pieces.flatMap((piece) =>
      blocksBetween(stacks[piece.stack]!, piece.from, piece.to).map(
        (block) => `${piece.stack}:${block.top}`,
      ),
    );
    const all = stacks.flatMap((stack, at) => stack.blocks.map((block) => `${at}:${block.top}`));
    expect(shown).toEqual(all);
  });

  it('keeps a small program in one piece, with big blocks', () => {
    const layout = laid([stackOf(6)]);
    expect(layout.pieces).toHaveLength(1);
    expect(layout.scale).toBeGreaterThan(READABLE * 2);
    expect(readableOnPaper(layout)).toBe(true);
    expect(pixelsPerPoint(layout)).toBe(1);
  });

  it('cuts a long stack, with the same number at both ends of a cut', () => {
    const { pieces } = laid([stackOf(60)]);
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces[0]!.joinsAt).toBeNull();
    expect(pieces.at(-1)!.goesOnAt).toBeNull();
    pieces.slice(1).forEach((piece, at) => {
      expect(piece.joinsAt).toBe(at + 1);
      expect(pieces[at]!.goesOnAt).toBe(at + 1);
      expect(piece.from).toBe(pieces[at]!.to);
    });
  });

  it('never needs more of a canvas than an older iPhone gives, however long the program is', () => {
    for (const count of [1, 20, 60, 120, 200, 260]) {
      const layout = laid([stackOf(count)]);
      const pixels = pixelsPerPoint(layout);
      expect(layout.width * pixels * layout.height * pixels).toBeLessThan(4096 * 4096);
    }
  });

  it('says when the words are too small for paper, and when there is no room at all', () => {
    expect(readableOnPaper(laid([stackOf(200)]))).toBe(false);
    expect(layoutPicture([stackOf(3000)], CARD, HEAD)).toBeNull();
  });

  it('has room for the biggest code there is', () => {
    expect(layoutWithCode([stackOf(100)], BIGGEST_CODE, 72, 344)).not.toBeNull();
  });
});

const SMALLEST_CODE = 21 + 2 * QR_QUIET;
const BIGGEST_CODE = 17 + 4 * SHARE_QR_MAX_VERSION + 2 * QR_QUIET;

describe('the code on the picture', () => {
  const mm = (points: number) => points / POINTS_PER_MM;

  it('has squares that a phone can read from paper, and never takes half the sheet', () => {
    for (let squares = SMALLEST_CODE; squares <= BIGGEST_CODE; squares += 4) {
      expect(mm(leastSquare(squares))).toBeGreaterThan(0.8);
      expect(mm(leastSquare(squares)) * squares).toBeLessThan(105);
    }
    expect(mm(leastSquare(SMALLEST_CODE)) * SMALLEST_CODE).toBeLessThanOrEqual(45);
  });

  it('is bigger beside a small program, and no bigger than it must be beside a long one', () => {
    expect(layoutWithCode([stackOf(6)], 65, 72, HEAD)?.square).toBe(14);
    const long = layoutWithCode([stackOf(150)], 65, 72, HEAD)!;
    const least = layoutPicture([stackOf(150)], { width: 650, height: 722 }, HEAD)!;
    expect(long.layout.scale).toBeGreaterThan(least.scale * 0.92);
    expect(long.square).toBeGreaterThanOrEqual(10);
  });

  it('is left as big as it must be when that is a lot already', () => {
    expect(layoutWithCode([stackOf(6)], BIGGEST_CODE, 72, HEAD)?.square).toBe(10);
  });
});

describe('cutting a stack', () => {
  const cuts = (...at: (readonly [number, number])[]): StackCut[] =>
    at.map(([y, depth]) => ({ at: y, depth }));

  it('leaves one that fits alone', () => {
    expect(cutStack(100, cuts([50, 0]), 100)).toEqual([{ from: 0, to: 100 }]);
  });

  it('cuts as late as it can', () => {
    expect(cutStack(250, cuts([40, 0], [90, 0], [140, 0], [190, 0]), 100)).toEqual([
      { from: 0, to: 90 },
      { from: 90, to: 190 },
      { from: 190, to: 250 },
    ]);
  });

  it('keeps a "repeat" together where that costs little', () => {
    expect(cutStack(150, cuts([30, 0], [70, 0], [80, 1], [95, 1]), 100)?.[0]).toEqual({
      from: 0,
      to: 70,
    });
    expect(cutStack(150, cuts([30, 0], [80, 1], [95, 1]), 100)?.[0]).toEqual({ from: 0, to: 95 });
  });

  it('cannot cut through a block', () => {
    expect(cutStack(250, cuts([120, 0]), 100)).toBeNull();
  });
});

describe('the program’s name', () => {
  /** A letter is 40 wide at the full size. */
  const widthOf = (text: string) => [...text].length * 40;

  it('is in one line where it fits, a little smaller if need be', () => {
    expect(nameLines(widthOf, 'Square dance', 880)).toEqual({
      size: NAME_SIZE,
      lines: ['Square dance'],
    });
    const nearly = nameLines(widthOf, 'A robot on the way to B', 880);
    expect(nearly.lines).toHaveLength(1);
    expect(nearly.size).toBeLessThan(NAME_SIZE);
  });

  it('is in two lines about as long as each other where it is long', () => {
    const { lines, size } = nameLines(widthOf, 'A long walk around the whole city and home', 880);
    expect(lines).toEqual(['A long walk around the', 'whole city and home']);
    expect(size).toBe(NAME_SIZE);
  });

  it('breaks Thai between words, which have no spaces', () => {
    const { lines } = nameLines(widthOf, 'หุ่นยนต์ผู้กล้าเดินทางรอบเมืองใหญ่', 600);
    expect(lines).toHaveLength(2);
    expect(lines.join('')).toBe('หุ่นยนต์ผู้กล้าเดินทางรอบเมืองใหญ่');
    // No line begins with a vowel or a mark that belongs to the letter before it.
    expect(lines[1]).not.toMatch(/^[\u{e30}-\u{e3a}\u{e45}-\u{e4e}]/u);
  });

  it('always fits, with every letter of the longest name a program can have', () => {
    const longest = PROGRAM_NAME_MAX_LENGTH;
    const walk = cleanProgramName(
      'A long walk around the whole city, and back home again to the garage',
    );
    expect(walk).toHaveLength(longest);
    const letters = (text: string) => text.replace(/ /g, '');
    for (const name of [
      '',
      walk,
      'W'.repeat(longest),
      'ab '.repeat(20).trim(),
      'ก'.repeat(longest),
    ]) {
      for (const room of [880, SHEET.short - 2 * MARGIN, SHEET.long - 2 * MARGIN]) {
        const { lines, size } = nameLines(widthOf, name, room);
        expect(letters(lines.join(''))).toBe(letters(name));
        for (const line of lines) {
          expect((widthOf(line) * size) / NAME_SIZE).toBeLessThanOrEqual(room);
        }
        expect(size).toBeGreaterThan(0);
      }
    }
  });
});

it('knows how high a stack is', () => {
  expect(stackHeight(stackOf(5))).toBe(240);
  expect(stackHeight({ blocks: [], cuts: [] })).toBe(0);
});
