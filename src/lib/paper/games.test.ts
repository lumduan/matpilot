/**
 * The games of MatPilot on paper (ADR 0053), tried as three children with one set of cards would:
 * every program can be laid with the cards there are, does what the game says on its floor, and is
 * the shortest there is; in game 2, one card is wrong and no other.
 */
import { describe, expect, it } from 'vitest';
import {
  CARDS_IN_A_SET,
  CARD_SHEETS,
  cardCount,
  everyCard,
  ifSees,
  inOneSet,
  move,
  repeat,
  rowsOfAll,
  turn,
  type PaperCard,
} from './cards';
import { homeOf, sameSquare, solves, walk, type Floor } from './floor';
import { GAMES, GAME_IDS, type Puzzle } from './games';

const PUZZLES = GAME_IDS.flatMap((id) =>
  GAMES[id].puzzles.map((puzzle, index): [string, Puzzle] => [`${id} ${index + 1}`, puzzle]),
);

const STEPS: readonly PaperCard[] = [
  move(1),
  move(2),
  move(3),
  move(4),
  turn('left'),
  turn('right'),
];

/** Every program of exactly `size` cards, with "repeat" (2 to 9 times) and "if" where asked. */
function programs(
  size: number,
  use: { readonly if: boolean; readonly repeat: boolean },
  known: Map<number, PaperCard[][]>,
): PaperCard[][] {
  const before = known.get(size);
  if (before) return before;
  const found: PaperCard[][] = [];
  if (size === 0) found.push([]);
  // The first card, with what is inside it, takes `first` cards; the rest is a shorter program.
  for (let first = 1; first <= size; first += 1) {
    const heads: PaperCard[] = first === 1 ? [...STEPS] : [];
    if (first > 1) {
      for (const body of use.repeat ? programs(first - 1, use, known) : []) {
        for (let times = 2; times <= 9; times += 1) heads.push(repeat(times, body));
      }
      if (use.if) {
        for (let yes = 0; yes < first; yes += 1) {
          for (const one of programs(yes, use, known)) {
            for (const other of programs(first - 1 - yes, use, known)) {
              heads.push(ifSees('blue', one, other));
            }
          }
        }
      }
    }
    for (const rest of programs(size - first, use, known)) {
      for (const head of heads) found.push([head, ...rest]);
    }
  }
  known.set(size, found);
  return found;
}

/** A program with one of its cards changed for another step card. */
function oneChanged(program: readonly PaperCard[]): PaperCard[][] {
  return program.flatMap((_, index) =>
    STEPS.map((step) => program.map((card, at) => (at === index ? step : card))),
  );
}

describe('one set of cards', () => {
  it('fills its two sheets: four columns of nine rows', () => {
    expect(CARD_SHEETS.flat().map(rowsOfAll)).toEqual([9, 9, 9, 9]);
  });

  it('has one start card, two of “repeat”, one of “if”, and 28 others', () => {
    expect(CARDS_IN_A_SET.get('start')).toBe(1);
    expect(CARDS_IN_A_SET.get('repeat')).toBe(2);
    expect(CARDS_IN_A_SET.get('if')).toBe(1);
    expect(everyCard(CARD_SHEETS.flat(2))).toHaveLength(32);
  });
});

/** The first program of fewer cards than `size` that does the floor's job. */
function shorterThan(
  size: number,
  floor: Floor,
  use: { readonly if: boolean; readonly repeat: boolean },
) {
  const known = new Map<number, PaperCard[][]>();
  for (let cards = 0; cards < size; cards += 1) {
    const found = programs(cards, use, known).find((program) => solves(floor, program));
    if (found) return found;
  }
  return undefined;
}

describe.each(PUZZLES)('game %s', (_, { floor, answer, given, shorter }) => {
  it('is solved by its answers, with the cards of one set', () => {
    for (const program of [answer, ...(shorter ? [shorter] : [])]) {
      expect(solves(floor, program)).toBe(true);
      expect(inOneSet(program)).toBe(true);
    }
    if (given) expect(inOneSet(given)).toBe(true);
  });

  it('has no answer with fewer cards', () => {
    const withIf = floor.card !== undefined;
    const looped = everyCard(answer).some((card) => card.kind === 'repeat');
    expect(shorterThan(cardCount(answer), floor, { if: withIf, repeat: looped })).toBeUndefined();
    if (shorter) {
      expect(cardCount(shorter)).toBeLessThan(cardCount(answer));
      expect(shorterThan(cardCount(shorter), floor, { if: withIf, repeat: true })).toBeUndefined();
    }
  });
});

describe('game 2, find the mistake', () => {
  const { floor, given, answer } = GAMES.mistake.puzzles[0];

  it('goes to another square with the cards the game gives, and stays on the floor', () => {
    const { places, stopped } = walk(floor, given!);
    expect(stopped).toBeNull();
    expect(sameSquare(places.at(-1)!, homeOf(floor))).toBe(false);
  });

  it('is put right by changing one card, and only in one way', () => {
    expect(oneChanged(given!).filter((program) => solves(floor, program))).toEqual([answer]);
  });
});

describe('game 3, the fewest cards', () => {
  const [flowers, flags] = GAMES.fewest.puzzles as readonly [Puzzle, Puzzle];

  it('has longer ways round the flowers that one set can lay too: nine cards', () => {
    const [left, right] = [turn('left'), turn('right')];
    const long = [move(1), left, move(2), right, move(2), right, move(2), left, move(1)];
    expect(solves(flowers.floor, long)).toBe(true);
    expect(inOneSet(long)).toBe(true);
  });

  it('can be laid without “repeat” first, to see what it saves', () => {
    const side = [move(2), turn('left')];
    const long = [...side, ...side, ...side, ...side];
    expect(solves(flags.floor, long)).toBe(true);
    expect(inOneSet(long)).toBe(true);
    expect(cardCount(long)).toBe(8);
    expect(cardCount(flags.answer)).toBe(3);
  });
});

describe('game 4, blue or green', () => {
  const { floor } = GAMES.colour.puzzles[0];

  it('cannot be done without looking at the card', () => {
    expect(shorterThan(6, floor, { if: false, repeat: true })).toBeUndefined();
  });
});

describe('the paper robot', () => {
  const floor: Floor = {
    start: { column: 0, row: 0, facing: 'right' },
    home: { column: 4, row: 0 },
    flowers: [{ column: 2, row: 0 }],
    flags: [],
  };

  it('stops at the edge of the floor and before the flowers', () => {
    expect(walk(floor, [move(4)])).toMatchObject({ stopped: 'flowers' });
    expect(walk(floor, [turn('right'), move(1), move(1)])).toMatchObject({ stopped: 'edge' });
    expect(walk(floor, [turn('right'), move(1), move(1)]).places).toHaveLength(2);
  });

  it('turns on its square, to its own left and right', () => {
    const facing = (way: 'left' | 'right') => walk(floor, [turn(way)]).places.at(-1)!.facing;
    expect(facing('left')).toBe('up');
    expect(facing('right')).toBe('down');
  });
});
