/**
 * The four games of MatPilot on paper (ADR 0053), from easy to harder: their floors, the programs
 * they start from, a program that does the job, and the Learn level that is each floor's twin.
 * ./games.test.ts lays every program with one set's cards and finds the fewest cards by trying all
 * programs; ./twins.test.ts runs each program on its level.
 */
import { ifSees, move, repeat, turn, type PaperCard } from './cards';
import type { Floor } from './floor';

/** The Learn level with the same puzzle, on the screen. */
export interface Twin {
  readonly id: string;
  readonly number: string;
  /** How long a paper square is on the level's mat: with it, the cards' program passes the level. */
  readonly squareMm: number;
}

export interface Puzzle {
  readonly floor: Floor;
  /** The cards the game tells the children to lay, if it does. */
  readonly given?: readonly PaperCard[];
  /** A program that does the job: without "repeat", there is none with fewer cards. */
  readonly answer: readonly PaperCard[];
  /** One with "repeat" that needs fewer still, for whoever finds it. */
  readonly shorter?: readonly PaperCard[];
  readonly twin: Twin;
}

export const GAME_IDS = ['robot', 'mistake', 'fewest', 'colour'] as const;
export type GameId = (typeof GAME_IDS)[number];

export interface Game {
  readonly id: GameId;
  /** About how long it takes three children. */
  readonly minutes: number;
  readonly puzzles: readonly [Puzzle, ...Puzzle[]];
}

const LEFT = turn('left');
const RIGHT = turn('right');

export const GAMES: Readonly<Record<GameId, Game>> = {
  /** One child reads the cards, one is the robot. */
  robot: {
    id: 'robot',
    minutes: 10,
    puzzles: [
      {
        floor: {
          start: { column: 0, row: 0, facing: 'right' },
          home: { column: 2, row: 2 },
          flowers: [],
          flags: [],
        },
        given: [move(2), LEFT, move(2)],
        answer: [move(2), LEFT, move(2)],
        twin: { id: 'moves-3', number: '1-3', squareMm: 200 },
      },
    ],
  },
  /** One of the cards is wrong. */
  mistake: {
    id: 'mistake',
    minutes: 10,
    puzzles: [
      {
        floor: {
          start: { column: 0, row: 1, facing: 'right' },
          home: { column: 2, row: 2 },
          flowers: [],
          flags: [],
        },
        given: [move(2), RIGHT, move(1)],
        answer: [move(2), LEFT, move(1)],
        twin: { id: 'moves-6', number: '1-6', squareMm: 215 },
      },
    ],
  },
  /** Round the flowers in six cards, or five with "repeat"; past the flags and home in three. */
  fewest: {
    id: 'fewest',
    minutes: 20,
    puzzles: [
      {
        floor: {
          start: { column: 0, row: 0, facing: 'right' },
          home: { column: 4, row: 0 },
          flowers: [
            { column: 2, row: 0 },
            { column: 2, row: 1 },
          ],
          flags: [],
        },
        answer: [LEFT, move(2), RIGHT, move(4), RIGHT, move(2)],
        shorter: [LEFT, repeat(2, [move(2), RIGHT, move(2)])],
        twin: { id: 'moves-5', number: '1-5', squareMm: 200 },
      },
      {
        floor: {
          start: { column: 1, row: 0, facing: 'right' },
          home: { column: 1, row: 0 },
          flowers: [],
          flags: [
            { column: 3, row: 0 },
            { column: 3, row: 2 },
            { column: 1, row: 2 },
          ],
        },
        answer: [repeat(4, [move(2), LEFT])],
        twin: { id: 'loops-1', number: '2-1', squareMm: 175 },
      },
    ],
  },
  /** Nobody knows which colour card lies there. */
  colour: {
    id: 'colour',
    minutes: 15,
    puzzles: [
      {
        floor: {
          start: { column: 1, row: 1, facing: 'right' },
          home: { blue: { column: 2, row: 2 }, green: { column: 2, row: 0 } },
          flowers: [],
          flags: [],
          card: { column: 2, row: 1 },
        },
        answer: [move(1), ifSees('blue', [LEFT], [RIGHT]), move(1)],
        twin: { id: 'sensors-2', number: '3-2', squareMm: 250 },
      },
    ],
  },
};
