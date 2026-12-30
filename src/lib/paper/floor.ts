/**
 * The paper robot on its floor of squares (ADR 0053): what a program of cards does, square by
 * square, by the rules the games tell the children. Columns count from the left and rows from the
 * bottom, both from 0, as a mat's x and y do.
 */
import type { CardColour, PaperCard } from './cards';

export const FLOOR_COLUMNS = 5;
export const FLOOR_ROWS = 4;

export interface Square {
  readonly column: number;
  readonly row: number;
}

/** Which way the robot looks, clockwise from up. */
export type Facing = 'up' | 'right' | 'down' | 'left';
const CLOCKWISE: readonly Facing[] = ['up', 'right', 'down', 'left'];

export interface RobotPlace extends Square {
  readonly facing: Facing;
}

export interface Floor {
  readonly start: RobotPlace;
  /** Where the robot must stop. With a colour card, the house of the card's colour. */
  readonly home: Square | Readonly<Record<CardColour, Square>>;
  /** Squares the robot may not drive over. */
  readonly flowers: readonly Square[];
  /** Squares the robot must pass. */
  readonly flags: readonly Square[];
  /** Where the colour card lies, face down until the robot is on it. */
  readonly card?: Square;
}

export const sameSquare = (a: Square, b: Square) => a.column === b.column && a.row === b.row;

const onFloor = ({ column, row }: Square) =>
  column >= 0 && column < FLOOR_COLUMNS && row >= 0 && row < FLOOR_ROWS;

/** Where the robot must stop, with this colour card. */
export function homeOf(floor: Floor, colour: CardColour = 'blue'): Square {
  return 'column' in floor.home ? floor.home : floor.home[colour];
}

export interface Walk {
  /** Every place the robot was at, the start first. */
  readonly places: readonly RobotPlace[];
  /** What stopped it before the end of the program. */
  readonly stopped: 'edge' | 'flowers' | null;
}

const STEP: Readonly<Record<Facing, readonly [number, number]>> = {
  up: [0, 1],
  right: [1, 0],
  down: [0, -1],
  left: [-1, 0],
};

/** The robot does what the cards say, one after the other. */
export function walk(floor: Floor, program: readonly PaperCard[], colour?: CardColour): Walk {
  const places: RobotPlace[] = [floor.start];
  let stopped: Walk['stopped'] = null;

  const go = (cards: readonly PaperCard[]) => {
    for (const card of cards) {
      if (stopped) return;
      const at = places[places.length - 1]!;
      switch (card.kind) {
        case 'move':
          forward(card.squares);
          break;
        case 'turn': {
          const by = card.way === 'right' ? 1 : 3;
          places.push({ ...at, facing: CLOCKWISE[(CLOCKWISE.indexOf(at.facing) + by) % 4]! });
          break;
        }
        case 'repeat':
          for (let time = 0; time < (card.times ?? 0); time += 1) go(card.body);
          break;
        case 'if': {
          const seen = floor.card && sameSquare(at, floor.card) ? colour : undefined;
          go(seen === card.colour ? card.yes : card.no);
          break;
        }
      }
    }
  };
  const forward = (squares: number) => {
    for (let done = 0; done < squares; done += 1) {
      const at = places[places.length - 1]!;
      const [across, up] = STEP[at.facing];
      const next = { ...at, column: at.column + across, row: at.row + up };
      if (!onFloor(next)) stopped = 'edge';
      else if (floor.flowers.some((bed) => sameSquare(bed, next))) stopped = 'flowers';
      if (stopped) return;
      places.push(next);
    }
  };

  go(program);
  return { places, stopped };
}

/** True when a program does the floor's job, with either colour card where there is one. */
export function solves(floor: Floor, program: readonly PaperCard[]): boolean {
  const colours: readonly (CardColour | undefined)[] = floor.card ? ['blue', 'green'] : [undefined];
  return colours.every((colour) => {
    const { places, stopped } = walk(floor, program, colour);
    return (
      !stopped &&
      sameSquare(places[places.length - 1]!, homeOf(floor, colour)) &&
      floor.flags.every((flag) => places.some((place) => sameSquare(place, flag)))
    );
  });
}
