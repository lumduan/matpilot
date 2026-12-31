/**
 * Unit 17, Know where you are (ADR 0027, D1 C, step 17d): the robot keeps track of where it is, as
 * a ship's navigator does, from where it started, which way it faces and how far it went, and puts
 * that right at landmarks whose place it knows: the mat's black lines. Each level is one idea:
 * a place on the mat is two numbers; going from place to place; keeping count yourself (what the
 * navigator does inside); a real robot is never exact, so the same moves end in different places;
 * and a line that puts it right. The bonus levels (2026-12-12): places planned for the claw (a
 * place is where the middle of the robot goes, and the claw is ahead of it); and a way planned to
 * cross the line that puts the other number right.
 *
 * The mats are Parcel Town's, 1200 × 900 mm with a faint line every 100 mm, so a child can read x
 * and y off the mat. The levels with "Robot 1, 2, 3" run each version as a slightly different
 * robot (ADR 0027, D6, `drift` on each version).
 */
import {
  changeVariable,
  closeClaw,
  compare,
  driveTo,
  move,
  navLine,
  navStart,
  number,
  offer,
  openClaw,
  repeatUntil,
  setNumber,
  turn,
  variable,
} from '../blocks';
import type { Goal, Level, Unit } from '../level';
import { depot, flag, town as scene, zone } from './town';

const USES_DRIVE_TO: Goal = { kind: 'uses', block: 'mp_nav_drive_to', name: 'drive to' };

/** A house to stop at: 160 × 160 mm around its door (x, y). */
const house = (label: string, colour: 'green' | 'blue' | 'yellow', x: number, y: number) =>
  zone('house', label, 'goal', colour, x - 80, y - 80, 160, 160);

/** The park in the corner: 160 × 160 mm around (400, 750). */
const park = () => zone('park', 'park', 'goal', 'green', 320, 670, 160, 160);

/** The parcel spot in the corner: 60 × 60 mm around (400, 750), a small place to stop on. */
const spot = () => zone('spot', 'parcel spot', 'goal', 'blue', 370, 720, 60, 60);

/** Where the robot starts in every level of the unit: the depot, facing right. */
const START = { xMm: 200, yMm: 450, headingDeg: 0 } as const;
const KEEP_TRACK = navStart(START.xMm, START.yMm, START.headingDeg);

// --- 17-4 and 17-5: a long way round to the corner -------------------------------------------

/**
 * 17-4's mat: the pond between the depot and the park. Without it, a straight drive (turn, then
 * move) reached the park on all three robots in two blocks, and the navigator was never needed
 * (ADR 0022, 2026-12-13). The way round passes 35 mm below it and 45 mm above it.
 */
const pondScene = () =>
  scene([depot(200, 450), park(), zone('pond', 'pond', 'keep-out', 'blue', 100, 560, 780, 70)]);
const POND_GOALS: readonly Goal[] = [
  { kind: 'robot-in', zone: 'park' },
  { kind: 'avoid', zone: 'pond' },
];

/** Along the street, up, and back to the corner: what the moves and turns do on an exact robot. */
const ROUND_BY_MOVES = [move(800), turn(-90), move(300), turn(-90), move(600)];
const ROUND_BY_PLACES = [driveTo(1000, 450), driveTo(1000, 750), driveTo(400, 750)];

/** Black lines across the town: up at x 600 and x 1000, and across at y 650 (20 mm, as WRO's). */
const road = (points: (readonly [number, number])[]) => ({ points, widthMm: 20 });
const TOWN_LINES = [
  road([
    [600, 40],
    [600, 860],
  ]),
  road([
    [1000, 40],
    [1000, 860],
  ]),
  road([
    [40, 650],
    [1160, 650],
  ]),
];
const KNOW_THE_LINES = [navLine('X', 600), navLine('X', 1000), navLine('Y', 650)];

// --- 17-6 Bonus: Fetch by numbers -----------------------------------------------------------

/** The parcel on the street at (700, 250), and the Green house up to the right. */
const fetchScene = () =>
  scene([depot(200, 450), zone('house', 'Green house', 'goal', 'green', 850, 550, 200, 200)], {
    parcels: [
      {
        id: 'parcel',
        label: 'parcel',
        colour: 'green',
        xMm: 700,
        yMm: 250,
        sizeMm: 32,
        heightMm: 40,
        massG: 40,
      },
    ],
  });
const FETCH_GOALS: Goal[] = [
  { kind: 'parcel-in', parcel: 'parcel', zone: 'house' },
  { kind: 'carried', parcel: 'parcel' },
];

// --- 17-7 Bonus: Cross a line on the way -----------------------------------------------------

/** The parcel spot on the street at (800, 450), between the lines, and the town's lines. */
const crossScene = () =>
  scene([depot(200, 450), zone('spot', 'parcel spot', 'goal', 'blue', 770, 420, 60, 60)], {
    roads: TOWN_LINES,
  });
const AT_SPOT: Goal[] = [{ kind: 'robot-in', zone: 'spot' }];

const levels: Level[] = [
  {
    id: 'where-1',
    unit: 'where',
    title: 'Where is the house?',
    kind: 'build',
    story:
      'On a map, every place is two numbers: how far across (x) and how far up (y). On this mat x counts millimetres from the left edge and y from the bottom edge; the faint lines are 100 mm apart. The robot starts at x 200, y 450, and “keep track of where I am” tells it so. The Green house’s door is at x 900, y 700.',
    goal: 'Drive to the Green house by its x and y.',
    scene: scene([depot(200, 450), house('Green house', 'green', 900, 700)]),
    start: START,
    blocks: [offer(KEEP_TRACK), offer(driveTo(500, 450))],
    program: [KEEP_TRACK],
    goals: [{ kind: 'robot-in', zone: 'house' }, USES_DRIVE_TO],
    best: 2,
    hints: [
      'Count the faint lines: each is 100 mm. The house is 7 lines across and 2½ lines up from the robot.',
      '“drive to” turns the robot to face the place, then drives there.',
      'Put “drive to x 900 mm y 700 mm” under “keep track of where I am”.',
    ],
    solution: [KEEP_TRACK, driveTo(900, 700)],
  },
  {
    id: 'where-2',
    unit: 'where',
    title: 'Two stops',
    kind: 'build',
    story:
      'A delivery has two stops: first the flag at x 600, y 200, then the Blue house at x 1000, y 650. With “drive to”, each stop is one block, wherever the robot is when it starts it.',
    goal: 'Pass the flag, then stop at the Blue house.',
    scene: scene([
      depot(200, 450),
      flag('flag', 'the flag', 600, 200),
      house('Blue house', 'blue', 1000, 650),
    ]),
    start: START,
    blocks: [offer(KEEP_TRACK), offer(driveTo(500, 450))],
    program: [KEEP_TRACK],
    goals: [
      { kind: 'visit', zone: 'flag' },
      { kind: 'robot-in', zone: 'house' },
    ],
    best: 3,
    hints: [
      'Read the two places off the mat: the flag first, then the house.',
      'One “drive to” for each stop.',
      '“drive to x 600 y 200”, then “drive to x 1000 y 650”.',
    ],
    solution: [KEEP_TRACK, driveTo(600, 200), driveTo(1000, 650)],
  },
  {
    id: 'where-3',
    unit: 'where',
    title: 'Keep count yourself',
    kind: 'build',
    story:
      'How does the robot know where it is? It counts, as a ship’s navigator does: where it started, and how far it has gone since. Count for it this time. The variable x starts at 200, where the robot is. Each time the robot drives 100 mm, add 100 to x. When x reaches 900, the robot is at the Yellow house.',
    goal: 'Drive 100 mm at a time, counting in x, until x is 900.',
    scene: scene([depot(200, 450), house('Yellow house', 'yellow', 900, 450)]),
    start: START,
    variables: ['x'],
    blocks: [
      offer(setNumber('x', 200)),
      offer(repeatUntil()),
      offer(compare(variable('x'), number(900), 'GTE')),
      offer(variable('x')),
      offer(move(100)),
      offer(changeVariable('x', 100)),
    ],
    program: [setNumber('x', 200)],
    goals: [
      { kind: 'robot-in', zone: 'house' },
      { kind: 'uses', block: 'math_change', name: 'change x by' },
    ],
    best: 7,
    hints: [
      'Inside “repeat until x ≥ 900”: drive 100 mm, then change x by 100.',
      'x goes 200, 300, 400 … : the robot stops when x is 900.',
      'This is what “keep track of where I am” does for you, every 10 ms, in two directions at once.',
    ],
    solution: [
      setNumber('x', 200),
      repeatUntil(compare(variable('x'), number(900), 'GTE'), [
        move(100),
        changeVariable('x', 100),
      ]),
    ],
  },
  {
    id: 'where-4',
    unit: 'where',
    title: 'Three robots',
    kind: 'fix',
    story:
      'No real robot is exact: its wheels are a hair bigger or smaller, and its turns a little long or short. Here are three robots built the same way, each a little different, as real ones are. A pond lies between the depot and the park, so the way goes round it. These moves and turns take an exact robot to the park, but not these three. A navigator steers by the gyro, which knows which way the robot faces.',
    goal: 'Get all three robots to the park.',
    label: 'Robot 1',
    drift: 2,
    scene: pondScene(),
    trials: [
      {
        label: 'Robot 2',
        drift: 13,
        scene: pondScene(),
        goals: POND_GOALS,
      },
      {
        label: 'Robot 3',
        drift: 5,
        scene: pondScene(),
        goals: POND_GOALS,
      },
    ],
    start: START,
    blocks: [offer(KEEP_TRACK), offer(driveTo(500, 450)), offer(move(100)), offer(turn(90))],
    program: ROUND_BY_MOVES,
    // Three robots that each drift their own way: no one set of moves and turns takes all three.
    goals: POND_GOALS,
    best: 4,
    hints: [
      'Run it and look at each robot: the moves and turns end in a different place on each.',
      'Keep track of where the robot is, and drive to places: the corner at x 1000 y 450, then x 1000 y 750, then the park.',
      '“keep track of where I am”, then “drive to” 1000, 450; 1000, 750; and 400, 750.',
    ],
    solution: [KEEP_TRACK, ...ROUND_BY_PLACES],
    blind: ROUND_BY_MOVES,
  },
  {
    id: 'where-5',
    unit: 'where',
    title: 'Put down a little off',
    kind: 'fix',
    story:
      'On competition day the robot is put down by hand, never exactly on its mark. The navigator believes it starts at x 200, y 450, so wherever it really is, it arrives that far off. A ship’s navigator puts the ship right at a lighthouse whose place is on the map. On this mat the black lines are the lighthouses: tell the robot where they are, and each line it crosses puts it right.',
    goal: 'Stop on the parcel spot, however the robot is put down.',
    label: 'On its mark',
    scene: scene([depot(200, 450), spot()], { roads: TOWN_LINES }),
    trials: [
      {
        label: 'A little ahead and up',
        start: { xMm: 240, yMm: 480, headingDeg: 0 },
        scene: scene([depot(200, 450), spot()], { roads: TOWN_LINES }),
        goals: [{ kind: 'robot-in', zone: 'spot' }],
      },
      {
        label: 'A little back and down',
        start: { xMm: 165, yMm: 415, headingDeg: 0 },
        scene: scene([depot(200, 450), spot()], { roads: TOWN_LINES }),
        goals: [{ kind: 'robot-in', zone: 'spot' }],
      },
    ],
    start: START,
    blocks: [
      offer(KEEP_TRACK),
      offer(navLine('X', 600)),
      offer(navLine('Y', 650)),
      offer(driveTo(500, 450)),
    ],
    program: [KEEP_TRACK, ...ROUND_BY_PLACES],
    // Put down in three places: without the lines, it arrives as far off as it was put down.
    goals: [{ kind: 'robot-in', zone: 'spot' }],
    best: 7,
    par: true,
    hints: [
      'Read where each black line is off the mat: two go up it, one goes across.',
      'Put the lines under “keep track of where I am”: a line at x = 600, a line at x = 1000, and a line at y = 650.',
      'Watch the see-through robot: it jumps to where the robot really is as a sensor crosses a line.',
    ],
    solution: [KEEP_TRACK, ...KNOW_THE_LINES, ...ROUND_BY_PLACES],
    blind: [KEEP_TRACK, ...ROUND_BY_PLACES],
  },
  {
    id: 'where-6',
    unit: 'where',
    title: 'Bonus: Fetch by numbers',
    kind: 'challenge',
    story:
      'A parcel waits on the street at x 700, y 250, for the Green house. “drive to” takes the middle of the robot, the point between its wheels, to a place. But the claw grips a parcel about 80 mm ahead of the wheels, and only when the robot comes at it straight, as in unit 7. Plan the places with the claw in mind.',
    goal: 'Carry the parcel into the Green house, with “drive to”.',
    scene: fetchScene(),
    start: START,
    blocks: [offer(KEEP_TRACK), offer(driveTo(500, 450)), offer(closeClaw()), offer(openClaw())],
    program: [KEEP_TRACK],
    goals: [...FETCH_GOALS, USES_DRIVE_TO],
    best: 6,
    hints: [
      'Straight from the depot, the robot comes at the parcel at a slant and knocks it away. First drive to a place on the parcel’s street, to its left, so the last bit is straight along the street.',
      'Stop with the parcel 80 mm ahead: its x is 700, so drive to x 630 on its street (a little nearer than 80 is fine: the claw pushes it home). Then close the claw and drive to the house.',
      '“drive to” x 400 y 250, then x 630 y 250; close the claw; “drive to” x 870 y 600; open the claw.',
    ],
    solution: [
      KEEP_TRACK,
      driveTo(400, 250),
      driveTo(630, 250),
      closeClaw(),
      driveTo(870, 600),
      openClaw(),
    ],
  },
  {
    id: 'where-7',
    unit: 'where',
    title: 'Bonus: Cross a line on the way',
    kind: 'challenge',
    story:
      'Put down a little off again, and this time the parcel spot is on the street, at x 800, y 450, right ahead of the depot. Driving straight there crosses the line at x = 600, which puts x right, but no line puts y right: the robot ends as far up or down as it was put down. A line across, at y = 650, could; plan a way that crosses it.',
    goal: 'Stop on the parcel spot, however the robot is put down.',
    label: 'On its mark',
    scene: crossScene(),
    trials: [
      {
        label: 'A little ahead and up',
        start: { xMm: 230, yMm: 500, headingDeg: 0 },
        scene: crossScene(),
        goals: AT_SPOT,
      },
      {
        label: 'A little back and down',
        start: { xMm: 170, yMm: 400, headingDeg: 0 },
        scene: crossScene(),
        goals: AT_SPOT,
      },
    ],
    start: START,
    blocks: [
      offer(KEEP_TRACK),
      offer(navLine('X', 600)),
      offer(navLine('Y', 650)),
      offer(driveTo(500, 450)),
    ],
    program: [KEEP_TRACK],
    goals: AT_SPOT,
    best: 5,
    hints: [
      'A line at x puts only x right, and a line at y only y. Which line does the straight way to the spot cross?',
      'Go up over the line at y = 650 first, then down to the spot. Cross each line well away from the other, so the robot can tell which one it crossed: go up far to the left.',
      'Under “keep track of where I am”: a line at x = 600 and a line at y = 650; then “drive to” x 250 y 750, and “drive to” x 800 y 450.',
    ],
    // Up over the line at y = 650 far from the line at x = 600, then down to the spot. Near where
    // the lines cross (a place such as x 400 y 750), the robot took the line at x for the one at y.
    solution: [
      KEEP_TRACK,
      navLine('X', 600),
      navLine('Y', 650),
      driveTo(250, 750),
      driveTo(800, 450),
    ],
    blind: [KEEP_TRACK, navLine('X', 600), navLine('Y', 650), driveTo(800, 450)],
  },
];

export const WHERE: Unit = {
  id: 'where',
  number: 17,
  title: 'Know where you are',
  about:
    'Special: the robot keeps track of where it is, like a ship’s navigator: places by their x and y, keeping count, and a black line that puts it right.',
  levels,
};
