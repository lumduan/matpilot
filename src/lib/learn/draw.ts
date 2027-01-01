/**
 * Draw with the robot (ADR 0059): a page to play on, beside the course. The robot drives on an
 * empty mat and leaves a coloured line where it has been, as Logo's turtle did, and as a pen taped
 * to a real robot does: one line, never lifted. There is no goal, so nothing is right or wrong and
 * there are no stars. It is a level (./level.ts) so that the course's page, blocks and simulation
 * are used as they are; `free` says that nothing is asked.
 */
import {
  changeVariable,
  move,
  moveBy,
  offer,
  randomFrom,
  repeat,
  setNumber,
  turn,
  variable,
} from './blocks';
import type { SimEnd } from '../sim/runner';
import type { Level } from './level';
import { town } from './units/town';

/** Its id, under which the child's program is kept (./progress.ts), and the page's address. */
export const DRAW_ID = 'draw';
export const DRAW_HREF = `/learn/${DRAW_ID}`;

/** The mat, mm: smaller than a level's, so that a drawing is seen bigger. */
const PAPER = { widthMm: 1000, heightMm: 700 };

/** The variable that makes a spiral: how long the next line is, mm. */
const SIZE = 'size';

export const DRAW_LEVEL: Level = {
  id: DRAW_ID,
  unit: DRAW_ID,
  title: 'Draw with the robot',
  kind: 'build',
  free: true,
  story: 'The robot leaves a line where it drives. Draw anything you like.',
  goal: '',
  scene: town([], PAPER),
  // In the middle, looking right: a flower goes all round it.
  start: { xMm: PAPER.widthMm / 2, yMm: PAPER.heightMm / 2, headingDeg: 0 },
  variables: [SIZE],
  blocks: [
    offer(move(100)),
    offer(turn(90)),
    offer(repeat(4)),
    offer(setNumber(SIZE, 20)),
    offer(moveBy(variable(SIZE))),
    offer(changeVariable(SIZE, 10)),
    offer(variable(SIZE)),
    offer(randomFrom(20, 200)),
  ],
  // Run draws something at once: a line and a corner, the beginning of a square.
  program: [move(200), turn(90)],
  goals: [],
  best: 0,
  hints: [],
  solution: [],
  // A flower of eight squares takes the robot a minute (./draw.test.ts), one of twelve bigger squares
  // 103 s. A program without an end stops here.
  seconds: 120,
};

/**
 * What the page says of a run that is over: over the drawing, or in its place when there is none.
 * A device too slow to work a long program out has no line to show (`busyRun` in ../sim/run.ts):
 * there it is not that the robot did not drive, nor what a level says then, that a loop is empty.
 */
export function drawingSays(
  end: SimEnd['reason'],
  drawn: boolean,
  said: readonly string[],
): {
  readonly title: 'draw.yours' | 'draw.tooLong' | 'draw.none';
  readonly said: readonly string[];
} {
  if (end === 'busy') return { title: 'draw.tooLong', said: [] };
  return { title: drawn ? 'draw.yours' : 'draw.none', said };
}

/** One thing the robot does as it draws: straight on, mm, or a turn on the spot, right is positive. */
type Step = { readonly go: number } | { readonly turn: number };

const times = (n: number, steps: (k: number) => readonly Step[]): Step[] =>
  Array.from({ length: n }, (_, k) => steps(k)).flat();

/** The pictures to try, each by what the robot does to draw it. */
const STEPS = {
  square: times(4, () => [{ go: 200 }, { turn: 90 }]),
  triangle: times(3, () => [{ go: 200 }, { turn: 120 }]),
  star: times(5, () => [{ go: 250 }, { turn: 144 }]),
  circle: times(36, () => [{ go: 20 }, { turn: 10 }]),
  flower: times(8, () => [...times(4, () => [{ go: 150 }, { turn: 90 }]), { turn: 45 }]),
  spiral: times(16, (k) => [{ go: 20 + 15 * k }, { turn: 90 }]),
} as const satisfies Record<string, readonly Step[]>;

export type ShapeId = keyof typeof STEPS;
export const SHAPES = Object.keys(STEPS) as readonly ShapeId[];

/** A point on the mat, mm (the MAT frame). */
export type Point = readonly [xMm: number, yMm: number];

/** The corners of a picture to try, from where the robot starts on the mat. */
export function shapePoints(shape: ShapeId): Point[] {
  const { start } = DRAW_LEVEL;
  let [x, y, heading] = [start.xMm, start.yMm, start.headingDeg];
  const points: Point[] = [[x, y]];
  for (const step of STEPS[shape]) {
    if ('turn' in step) {
      heading -= step.turn;
      continue;
    }
    x += step.go * Math.cos((heading * Math.PI) / 180);
    y += step.go * Math.sin((heading * Math.PI) / 180);
    points.push([x, y]);
  }
  return points;
}
