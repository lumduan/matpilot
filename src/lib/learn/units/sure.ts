/**
 * Unit 9, Make it sure (ADR 0022): on competition day the robot is put down by hand, never quite
 * the same way twice. Most levels have three versions of their start: put down straight, a little
 * turned, a little further back. A program of fixed moves passes one and misses the others; one
 * that first finds its place (lines up on a line, squares up on the wall, drives until it sees a
 * line) passes them all. Two levels are about time instead: a run has a time limit, and "set
 * movement speed" decides whether the robot makes it. Two bonus levels end the unit: square up on
 * two walls to find the start of a road, and be sure and quick at once.
 *
 * (The run's "how sure" spread, ../../sim/spread.ts, replays a path without running the program
 * again, so it cannot show a program correcting itself: these levels place the robot instead.)
 */
import {
  followBetweenUntil,
  lineUp,
  move,
  moveUntil,
  offer,
  setSpeed,
  squareWall,
  turn,
} from '../blocks';
import type { Level, Trial, Unit } from '../level';
import type { Road } from '../scene';
import { depot, town, zone } from './town';

const road = (points: (readonly [number, number])[]): Road => ({ points, widthMm: 20 });

type Start = Level['start'];
/** The same level's other versions: only where the robot is put down changes. */
const placed = (level: Omit<Level, 'trials'>, others: readonly [string, Start][]): Trial[] =>
  others.map(([label, start]) => ({ label, scene: level.scene, goals: level.goals, start }));

/** A long street to the bakery, for a run against the clock. */
const CLOCK_STREET = town(
  [depot(150, 450), zone('bakery', 'bakery', 'goal', 'red', 1320, 370, 160, 160)],
  { widthMm: 1600 },
);

/** Round the block to the bakery: along, up, along. */
const CLOCK_ROUND = town([
  depot(150, 250),
  zone('block', 'block', 'keep-out', 'green', 300, 380, 250, 200),
  zone('bakery', 'bakery', 'goal', 'red', 970, 570, 160, 160),
]);

const crookedGarage = {
  id: 'sure-1',
  unit: 'sure',
  title: 'Put down crooked',
  kind: 'build',
  story:
    'Nobody puts a robot down perfectly straight. Here it may point a little left or right of the garage, which is just wide enough. Line up on the black line first, and the robot points straight up the mat, however it was put down.',
  goal: 'Park the whole robot in the garage, however it is put down.',
  label: 'Put down straight',
  scene: town([depot(400, 200), zone('garage', 'garage', 'goal', 'grey', 300, 560, 200, 260)], {
    grid: false,
    roads: [
      road([
        [100, 450],
        [800, 450],
      ]),
    ],
  }),
  start: { xMm: 400, yMm: 200, headingDeg: 90 },
  blocks: [offer(lineUp()), offer(move(100))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 2,
  hints: [
    'Run it and look at all three versions: a fixed drive only fits the straight one.',
    '“line up on the line” turns the robot square to the line, whichever way it pointed.',
    'line up on the line going forward, then move forward 250 mm.',
  ],
  solution: [lineUp(), move(250)],
  blind: [move(470)],
} as const satisfies Omit<Level, 'trials'>;

const wallGarage = {
  id: 'sure-2',
  unit: 'sure',
  title: 'Back to the wall',
  kind: 'build',
  story:
    'On a competition table the mat lies against walls. The robot can push its back against the wall: then it stands straight, and knows exactly where it is.',
  goal: 'Square up on the wall behind the robot, then drive into the garage.',
  label: 'Put down straight',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 300, 40, 200, 220),
      zone('garage', 'garage', 'goal', 'grey', 300, 600, 200, 260),
    ],
    { grid: false, walls: true },
  ),
  start: { xMm: 400, yMm: 150, headingDeg: 90 },
  blocks: [offer(squareWall(1)), offer(move(100))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 2,
  hints: [
    'The wall is behind the robot: square up going backward.',
    'After squaring up, the robot’s back touches the wall. From there the garage is about 620 mm ahead.',
    'square up on the wall going backward for 1 second, then move forward 620 mm.',
  ],
  solution: [squareWall(1), move(620)],
  blind: [move(560)],
} as const satisfies Omit<Level, 'trials'>;

const findTheLine = {
  id: 'sure-3',
  unit: 'sure',
  title: 'Find your place first',
  kind: 'build',
  story:
    'This time the robot may be put down a little further forward or back. The black line does not move: drive until the colour sensor finds it, and measure from there.',
  goal: 'Park the whole robot in the narrow garage, wherever along the street it starts.',
  label: 'Put down here',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 100, 220, 200, 160),
      zone('garage', 'garage', 'goal', 'grey', 391, 560, 150, 240),
    ],
    {
      grid: false,
      roads: [
        road([
          [500, 150],
          [500, 450],
        ]),
      ],
    },
  ),
  start: { xMm: 200, yMm: 300, headingDeg: 0 },
  blocks: [offer(moveUntil('LINE')), offer(move(100)), offer(turn(90))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 3,
  hints: [
    'A fixed drive along the street ends in a different place each time the start moves.',
    '“move forward until D sees the line” always stops at the line. Turn and drive from there.',
    'move forward until D sees the line, turn left 90°, move forward 360 mm.',
  ],
  solution: [moveUntil('LINE'), turn(-90), move(360)],
  blind: [move(266), turn(-90), move(360)],
} as const satisfies Omit<Level, 'trials'>;

const competitionDay = {
  id: 'sure-4',
  unit: 'sure',
  title: 'Competition day',
  kind: 'challenge',
  story:
    'Everything at once: the robot is put down a little turned, near the wall. Square up on the wall, find the line, turn, and park in the garage along it.',
  goal: 'Park the whole robot in the garage, however it is put down.',
  label: 'Put down straight',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 200, 40, 200, 220),
      zone('garage', 'garage', 'goal', 'grey', 580, 341, 240, 150),
    ],
    {
      grid: false,
      walls: true,
      roads: [
        road([
          [100, 450],
          [1100, 450],
        ]),
      ],
    },
  ),
  start: { xMm: 300, yMm: 150, headingDeg: 90 },
  blocks: [offer(squareWall(1)), offer(moveUntil('LINE')), offer(move(100)), offer(turn(90))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 4,
  hints: [
    'First stand straight against the wall, then find how far the line is.',
    'At the line, turn right: the garage is along the line.',
    'square up on the wall going backward, move forward until D sees the line, turn right 90°, move forward 400 mm.',
  ],
  solution: [squareWall(1), moveUntil('LINE'), turn(90), move(400)],
  blind: [move(266), turn(90), move(400)],
} as const satisfies Omit<Level, 'trials'>;

const roadGarage = {
  id: 'sure-5',
  unit: 'sure',
  title: 'Let the road straighten you',
  kind: 'build',
  story:
    'The robot is put down on the road to the garage, but turned a little, left or right. Over 400 mm a turn of 8° takes it about 6 cm to the side: off the road, past the narrow garage. A robot that follows the road straightens itself as it goes.',
  goal: 'Park the whole robot in the narrow garage at the end of the road, however it is put down.',
  label: 'Put down straight',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 330, 120, 140, 160),
      zone('garage', 'garage', 'goal', 'grey', 330, 555, 140, 290),
    ],
    {
      grid: false,
      roads: [
        road([
          [400, 160],
          [400, 710],
        ]),
        road([
          [340, 710],
          [460, 710],
        ]),
      ],
    },
  ),
  start: { xMm: 400, yMm: 200, headingDeg: 90 },
  blocks: [offer(followBetweenUntil()), offer(move(100)), offer(turn(90))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 1,
  hints: [
    'Run it and look at all three versions: a fixed drive only fits the straight one.',
    'The follower keeps the road between the two sensors, so it turns back onto the road by itself.',
    'follow the line between D and C until both see a crossing line.',
  ],
  solution: [followBetweenUntil()],
  blind: [move(486)],
} as const satisfies Omit<Level, 'trials'>;

const twoReferences = {
  id: 'sure-6',
  unit: 'sure',
  title: 'The wall and the line',
  kind: 'challenge',
  story:
    'This time the robot may be put down anywhere along the wall at the bottom of the mat. Squaring up on the wall says how far up the mat it is, but not how far along. A line across its way says that. Two things to measure from: then it knows exactly where it is.',
  goal: 'Park the whole robot in the garage, wherever along the wall it is put down.',
  label: 'Put down here',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 120, 40, 360, 220),
      zone('garage', 'garage', 'goal', 'grey', 500, 480, 160, 300),
    ],
    {
      grid: false,
      walls: true,
      roads: [
        road([
          [600, 140],
          [600, 380],
        ]),
      ],
    },
  ),
  start: { xMm: 250, yMm: 150, headingDeg: 90 },
  blocks: [offer(squareWall(1)), offer(moveUntil('LINE')), offer(move(100)), offer(turn(90))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 6,
  hints: [
    'Square up on the wall first: then the robot is straight, and a known distance up the mat.',
    'Drive up a little, turn right, and drive until D sees the line: now it knows how far along it is too.',
    'square up on the wall going backward, move forward 100 mm, turn right 90°, move forward until D sees the line, turn left 90°, move forward 400 mm.',
  ],
  solution: [squareWall(1), move(100), turn(90), moveUntil('LINE'), turn(-90), move(400)],
  blind: [squareWall(1), move(100), turn(90), move(326), turn(-90), move(400)],
} as const satisfies Omit<Level, 'trials'>;

const cornerGarage = {
  id: 'sure-8',
  unit: 'sure',
  title: 'Into the corner',
  kind: 'build',
  story:
    'A wall tells the robot one thing: how far it is from that wall. Two walls tell it exactly where it is. Square up on the wall behind, then on the wall to its left, and the garage is a fixed drive away, wherever the robot was put down.',
  goal: 'Square up on both walls, then park the whole robot in the narrow garage.',
  label: 'Put down straight',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 150, 40, 200, 220),
      zone('garage', 'garage', 'goal', 'grey', 520, 510, 160, 230),
    ],
    { grid: false, walls: true },
  ),
  start: { xMm: 250, yMm: 150, headingDeg: 90 },
  blocks: [offer(squareWall(2)), offer(move(100)), offer(turn(90))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 7,
  hints: [
    'Square up going backward on the wall behind: now the robot knows how far up it is. Drive out a little, turn so its back faces the wall on the left, and square up on that one too.',
    'After both, the robot’s middle is about 90 mm from the left wall and about 220 mm up from the bottom one, and it faces right. The garage’s middle is 510 mm on and 400 mm up.',
    'square up on the wall going backward for 2 seconds, move forward 130 mm, turn right 90°, square up on the wall going backward for 2 seconds, move forward 510 mm, turn left 90°, move forward 400 mm.',
  ],
  solution: [squareWall(2), move(130), turn(90), squareWall(2), move(510), turn(-90), move(400)],
  blind: [move(60), turn(90), move(350), turn(-90), move(400)],
} as const satisfies Omit<Level, 'trials'>;

const lineUpAnywhere = {
  id: 'sure-9',
  unit: 'sure',
  title: 'Line up, wherever you are',
  kind: 'build',
  story:
    'This time the robot is put down turned, and further back or further on. “Line up on the line” fixes both at once: it stops on the line, square to it, the same distance from it every time.',
  goal: 'Line up on the black line, then park the whole robot in the garage.',
  label: 'Put down straight',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 130, 370, 240, 160),
      zone('garage', 'garage', 'goal', 'grey', 490, 600, 180, 280),
    ],
    {
      grid: false,
      roads: [
        road([
          [600, 250],
          [600, 650],
        ]),
      ],
    },
  ),
  start: { xMm: 250, yMm: 450, headingDeg: 0 },
  blocks: [offer(lineUp()), offer(move(100)), offer(turn(90))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 3,
  hints: [
    'Run it and look at all three versions: a fixed drive to the line ends in a different place each time.',
    '“line up on the line” stops with both sensors on the line, the robot square to it. From there, turn towards the garage.',
    'line up on the line going forward, turn left 90°, move forward 270 mm.',
  ],
  solution: [lineUp(), turn(-90), move(270)],
  blind: [move(326), turn(-90), move(270)],
} as const satisfies Omit<Level, 'trials'>;

/** A quarter circle of road turning right about `centre`, from `fromDeg` down to `toDeg`. */
function arcRight(
  centre: readonly [number, number],
  radius: number,
  fromDeg: number,
  toDeg: number,
): [number, number][] {
  const points: [number, number][] = [];
  for (let deg = fromDeg; deg >= toDeg; deg -= 5) {
    const a = (deg * Math.PI) / 180;
    points.push([
      Math.round((centre[0] + radius * Math.cos(a)) * 10) / 10,
      Math.round((centre[1] + radius * Math.sin(a)) * 10) / 10,
    ]);
  }
  return points;
}

/**
 * Bonus: the corner of a walled mat, and a road that starts 400 mm from the left wall, goes up,
 * bends right, and ends at a line across it, before a garage by the right wall.
 */
const cornerRoad = {
  id: 'sure-12',
  unit: 'sure',
  title: 'Bonus: Two walls and a road',
  kind: 'challenge',
  story:
    'The hardest start yet: the robot is put down in the corner, turned, and never in the same place twice. The road to the garage starts at one exact spot, and a robot that misses it is lost. Two walls tell the robot exactly where it is. From there it can find the start of the road, follow it round the bend, and stop at the line before the garage.',
  goal: 'Square up on both walls, follow the road, and park the whole robot in the garage.',
  label: 'Put down straight',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 150, 40, 200, 220),
      zone('garage', 'garage', 'goal', 'grey', 940, 520, 250, 160),
    ],
    {
      grid: false,
      walls: true,
      roads: [
        road([[400, 200], ...arcRight([550, 450], 150, 180, 90), [900, 600]]),
        road([
          [900, 540],
          [900, 660],
        ]),
      ],
    },
  ),
  start: { xMm: 250, yMm: 150, headingDeg: 90 },
  blocks: [offer(squareWall(2)), offer(followBetweenUntil()), offer(move(100)), offer(turn(90))],
  blockScale: 0.7,
  program: [],
  goals: [{ kind: 'robot-inside', zone: 'garage' }],
  best: 8,
  par: true,
  hints: [
    'Start as in Into the corner (9-7): square up on the wall behind, drive out a little, turn right, and square up on the wall to the left. Then the robot’s middle is about 90 mm from the left wall and 220 mm up, facing right.',
    'The road starts 400 mm from the left wall. Drive to it, turn so the robot faces up the road, and let the follow block take it round the bend to the line.',
    'square up on the wall going backward for 2 seconds, move forward 130 mm, turn right 90°, square up on the wall going backward for 2 seconds, move forward 310 mm, turn left 90°, follow the line between D and C until both see a crossing line, move forward 200 mm.',
  ],
  solution: [
    squareWall(2),
    move(130),
    turn(90),
    squareWall(2),
    move(310),
    turn(-90),
    followBetweenUntil(),
    move(200),
  ],
  blind: [move(70), turn(90), move(150), turn(-90), followBetweenUntil(), move(200)],
} as const satisfies Omit<Level, 'trials'>;

/** Bonus: round the block to the bakery by the right wall, from the left wall, in a hurry. */
const quickAndSure = {
  id: 'sure-13',
  unit: 'sure',
  title: 'Bonus: Sure and quick',
  kind: 'challenge',
  story:
    'Competition day, and the clock is running. The robot is put down against the left wall, a little turned, and has 8 seconds to get round the block to the bakery. A robot that sets off crooked misses the bakery; one that drives at 40 % is too late. It has to be sure and quick.',
  goal: 'Get to the bakery round the block in 8 seconds or less, however the robot is put down.',
  label: 'Put down straight',
  scene: town(
    [
      zone('start', 'start', 'start', 'grey', 40, 120, 220, 160),
      zone('block', 'block', 'keep-out', 'green', 220, 330, 340, 230),
      zone('bakery', 'bakery', 'goal', 'red', 920, 580, 140, 140),
    ],
    { grid: false, walls: true },
  ),
  start: { xMm: 150, yMm: 200, headingDeg: 0 },
  seconds: 8,
  blocks: [offer(squareWall(1)), offer(setSpeed(100)), offer(move(100)), offer(turn(90))],
  blockScale: 0.7,
  program: [],
  goals: [
    { kind: 'robot-in', zone: 'bakery' },
    { kind: 'avoid', zone: 'block' },
  ],
  best: 7,
  hints: [
    'Two problems: the robot is put down turned, and 40 % is too slow. Which block fixes each one?',
    'Square up on the wall behind first. Then set the speed to 100 %, and go round the block: along, up, along.',
    'square up on the wall going backward for 1 second, set movement speed to 100 %, move forward 600 mm, turn left 90°, move forward 450 mm, turn right 90°, move forward 300 mm.',
  ],
  solution: [squareWall(1), setSpeed(100), move(600), turn(-90), move(450), turn(90), move(300)],
  // Quick, but without squaring up: fits only the robot put down straight.
  blind: [setSpeed(100), move(540), turn(-90), move(450), turn(90), move(300)],
  // Sure, but at 40 %: too slow.
  naive: [squareWall(1), move(600), turn(-90), move(450), turn(90), move(300)],
} as const satisfies Omit<Level, 'trials'>;

const turned = (start: Start, by: number): Start => ({
  ...start,
  headingDeg: start.headingDeg + by,
});
const along = (start: Start, by: number): Start => ({ ...start, xMm: start.xMm + by });

const levels: Level[] = [
  {
    ...crookedGarage,
    trials: placed(crookedGarage, [
      ['Turned a little right', turned(crookedGarage.start, -6)],
      ['Turned a little left', turned(crookedGarage.start, 6)],
    ]),
  },
  {
    ...wallGarage,
    trials: placed(wallGarage, [
      ['Turned a little right', turned(wallGarage.start, -6)],
      ['Turned a little left', turned(wallGarage.start, 6)],
    ]),
  },
  {
    ...findTheLine,
    trials: placed(findTheLine, [
      ['Put down 3 cm back', along(findTheLine.start, -30)],
      ['Put down 4 cm on', along(findTheLine.start, 40)],
    ]),
  },
  {
    ...competitionDay,
    trials: placed(competitionDay, [
      ['Turned a little right', turned(competitionDay.start, -6)],
      ['Turned a little left', turned(competitionDay.start, 6)],
    ]),
  },
  {
    ...roadGarage,
    trials: placed(roadGarage, [
      ['Turned 8° right', turned(roadGarage.start, -8)],
      ['Turned 8° left', turned(roadGarage.start, 8)],
    ]),
  },
  {
    ...twoReferences,
    trials: placed(twoReferences, [
      ['Put down further along', along(twoReferences.start, 100)],
      ['Put down near the corner, turned', turned(along(twoReferences.start, -60), 6)],
    ]),
  },
  {
    ...cornerGarage,
    trials: placed(cornerGarage, [
      ['Further right, turned', { xMm: 330, yMm: 140, headingDeg: 95 }],
      ['Nearer the corner, turned', { xMm: 200, yMm: 170, headingDeg: 84 }],
    ]),
  },
  {
    ...lineUpAnywhere,
    trials: placed(lineUpAnywhere, [
      ['Turned left, further back', { xMm: 190, yMm: 450, headingDeg: 5 }],
      ['Turned right, further on', { xMm: 310, yMm: 450, headingDeg: -5 }],
    ]),
  },
  {
    id: 'sure-10',
    unit: 'sure',
    title: 'Against the clock',
    kind: 'build',
    story:
      'A competition run has a time limit, and this one is short: the bakery closes in 5 seconds. The robot drives at 40 % of its top speed unless a block makes it faster. That is too slow to get there in time.',
    goal: 'Get to the bakery in 5 seconds or less.',
    scene: CLOCK_STREET,
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    seconds: 5,
    blocks: [offer(setSpeed(100)), offer(move(100))],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'bakery' }],
    best: 2,
    hints: [
      'Drive 1250 mm to the bakery. At 40 % that takes over 6 seconds.',
      '“set movement speed to … %” before the move makes it faster: 100 % is the robot’s top speed.',
      'set movement speed to 100 %, move forward 1250 mm.',
    ],
    solution: [setSpeed(100), move(1250)],
  },
  {
    id: 'sure-11',
    unit: 'sure',
    title: 'Too careful',
    kind: 'fix',
    story:
      'This program goes round the block to the bakery very carefully: it drives and turns at only 15 % of its top speed. It has 10 seconds, and it runs out of time halfway.',
    goal: 'Make the robot fast enough to reach the bakery within 10 seconds.',
    scene: CLOCK_ROUND,
    start: { xMm: 150, yMm: 250, headingDeg: 0 },
    seconds: 10,
    blocks: [offer(setSpeed(100)), offer(move(100)), offer(turn(90))],
    program: [setSpeed(15), move(500), turn(-90), move(400), turn(90), move(400)],
    goals: [
      { kind: 'robot-in', zone: 'bakery' },
      { kind: 'avoid', zone: 'block' },
    ],
    best: 6,
    par: true,
    hints: [
      'Which block makes the robot so slow? Look at the first one.',
      'Make the number in “set movement speed” much bigger. It makes the turns faster too.',
      'Change “set movement speed to 15 %” to “set movement speed to 100 %”. Keep the same moves and turns.',
    ],
    solution: [setSpeed(100), move(500), turn(-90), move(400), turn(90), move(400)],
  },
  {
    id: 'sure-7',
    unit: 'sure',
    title: 'Sure for real',
    kind: 'guide',
    story:
      'On competition day nobody puts the robot down exactly straight. Try it: put it down turned on purpose, and see what lining up on a line does for a real robot.',
    goal: 'Compare a fixed drive with one that lines up first, on the real robot.',
    scene: crookedGarage.scene,
    start: crookedGarage.start,
    blocks: [],
    program: [],
    goals: [],
    best: 0,
    hints: [
      'Tick each step when you have done it.',
      'Ask a grown-up for help with the computer steps.',
    ],
    solution: [],
    steps: [
      {
        text: 'Pass level 9-1, Put down crooked, on the screen.',
        link: { href: '/learn/sure-1', label: '9-1' },
      },
      {
        text: 'On 9-1’s page, open Set it up for real: make the black line with black tape, 20 mm wide, and mark the garage with paper or tape.',
      },
      {
        text: 'On 9-1’s page, change the program to one fixed move: “move forward 470 mm”. Take it to the robot with On the real robot. Run it three times: once put down straight, once turned a little left, once turned a little right. Where does it end each time?',
      },
      {
        text: 'Back on 9-1’s page, build the program that lines up first again: “line up on the line going forward”, then “move forward 250 mm”. Take it to the robot and run it three times, put down the same three ways. Does it end in the garage every time?',
      },
      {
        text: 'Which program would you take to a competition, and why?',
      },
    ],
  },
  {
    ...cornerRoad,
    trials: placed(cornerRoad, [
      ['Further right, turned', { xMm: 330, yMm: 140, headingDeg: 95 }],
      ['Nearer the corner, turned', { xMm: 200, yMm: 170, headingDeg: 84 }],
    ]),
  },
  {
    ...quickAndSure,
    trials: placed(quickAndSure, [
      ['Turned left, nearer the wall', { xMm: 130, yMm: 200, headingDeg: 6 }],
      ['Turned right, further out', { xMm: 190, yMm: 200, headingDeg: -6 }],
    ]),
  },
];

export const SURE: Unit = {
  id: 'sure',
  number: 9,
  title: 'Make it sure',
  about: 'Make a run work however the robot is put down, and in time, as on competition day.',
  levels,
};
