/**
 * Project 2, "Don't hit the car ahead" (ADR 0033): episode 2 of MatPilot's tech clips. A car's
 * radar measures the gap to the car ahead; adaptive cruise control sets the speed by that gap, and
 * the faster the car goes, the further it needs to stop. The small version: the robot's distance
 * sensor sets its speed by the gap, with the gain in a variable, as project 1 set the steering by
 * how far off the line the robot was.
 *
 * The robot is the course's cruise robot (../course-robot.ts, D6 C): the claw robot with the
 * distance sensor on F at its front, looking forward from the claw motor's left side. Its eyes are
 * at the robot's front, 91.6 mm ahead of the wheels' axle, so what it reads is the gap ahead.
 *
 * Two goals of the project's own (../level.ts; ADR 0033, "As built: project 2's levels"):
 * `stop-gently`, the robot was going slower than 60 mm/s each time it stopped (the simulated
 * robot's stop, and its program's end, stop it at once, so a robot that drives on until it is
 * close stops hard); and, with two robots, `keep-gap`, robot A never touches robot B and never
 * falls more than 200 mm behind it.
 *
 * The numbers come from a trial in the simulation (2026-12-19; each program run on every version
 * of each level's mat; ADR 0033 has them as a table). The robot's top speed is 489 mm/s, "set
 * movement speed" never goes below 5 % (24 mm/s: ../../robots/drive-program.ts), a stop or a
 * program's end stops it at once, and a speed change by "start moving" is limited to the drive
 * base's 733 mm/s², so slowing from top speed takes 163 mm:
 * - P2-1, "wait until closer than 100 mm", then stop: the front stops 96 to 99 mm from the car at
 *   any speed (20 % to 100 %), from the speed it was going (195 mm/s at the default 40 %). Closer
 *   than 50 mm passes too (47 to 49 mm); 150 mm stops outside the place to stop in.
 * - P2-2, speed (distance − 60) × gain, until closer than 60 mm, within 5 s: 0.25 to 0.6 pass, the
 *   front 59.3 to 59.5 mm from the car, stopping from 24 mm/s (0.5, used: 3.5 s for the car far
 *   ahead, 2.5 s nearer; 0.25: 4.9 s and 3.9 s; 0.6: 2.8 s and 1.8 s). 0.2 is still creeping up
 *   when the time is up, 71 mm from the car; 0.1, 162 mm. 0.7 stops hard, from 216 mm/s; 0.8 from
 *   271, 1 from 336, 2
 *   from 443: at full speed until the gap is 60 + 100 ÷ gain mm, too late to slow down from 489
 *   mm/s in the 163 mm that takes. P2-1's program stops hard from 195 mm/s, a crawl at 10 % is
 *   still 82 cm from the car at 5 s, and "repeat forever" with no stop creeps into it at 24 mm/s.
 * - P2-3, robot B drives at 40 % to the red light, waits 2 s, drives on at 25 % and parks: with
 *   0.5, robot A stops behind it at the light (2.6 s; 3.9 s on the other version) and at the end
 *   (9.0 s), every stop from 24 mm/s, its widest gap 140 mm. 0.3 to 1.5 pass; 0.25 falls 22 cm
 *   behind on the second version, 0.2 21 and 25 cm, 0.15 23 and 29 cm; 2 stops hard from 109 and
 *   113 mm/s, 3 from 203. "wait until" stops hard from 195 mm/s and is left 61 and 46 cm behind;
 *   P2-2's program is left as far behind; stop-and-go at 40 % keeps the gap but stops hard from
 *   195 mm/s; with no stop it creeps into robot B at 11.5 s.
 * - P2-4, robot B following the line at 40 %: with 0.5 robot A stops at 6.5 s (bending left) and
 *   6.2 s (right), its widest gap 138 mm. 0.3 to 1.5 pass (0.3: 7.4 s and 6.2 s, widest 180 mm;
 *   1.5: 5.3 s); 0.2 falls 23 and 22 cm behind; 2 stops hard from 62 and 86 mm/s. Project 1's
 *   follower alone runs into robot B at 5.7 s; P2-2's program, which does not steer, runs into
 *   it where the line bends right and stops hard from 489 mm/s where it bends left. The same two
 *   jobs in one loop pass every goal but the one asking for "at the same time".
 */
import {
  arithmetic,
  atOnce,
  closerThan,
  colourIs,
  compareTo,
  distance,
  forever,
  ifElse,
  move,
  moveBy,
  moveUntil,
  offer,
  reflection,
  repeatUntil,
  setNumber,
  setSpeed,
  startMoving,
  startSteering,
  stopMoving,
  variable,
  wait,
  waitUntil,
} from '../blocks';
import { COURSE_PORTS, CRUISE_ROBOT_URL } from '../course-robot';
import type { Goal, Level, Partner } from '../level';
import type { BlockState } from '../program';
import type { Project } from '../projects';
import type { Obstacle, Road, Scene } from '../scene';
import { TASKS_BLOCK } from '../../blocks/names';
import { zone } from '../units/town';

const PROJECT = 'adaptive-cruise';
/** The cruise robot's front, mm ahead of the point between its wheels: where its eyes are. */
const FRONT_MM = 91.6;
/** The gap a robot keeps, mm: it stops when the car ahead is closer than this. */
const KEEP_MM = 60;
/** The fastest a stop may come from, mm/s: about 12 % of the robot's top speed. */
const GENTLE: Goal = { kind: 'stop-gently', mmS: 60 };
/** Robot A follows robot B: it never touches it, and never falls more than 200 mm behind. */
const KEEP_GAP: Goal = { kind: 'keep-gap', maxMm: 200 };
/** The arithmetic block's ×, which multiplies by the gain (as project 1's levels ask). */
const USES_TIMES: Goal = {
  kind: 'uses',
  block: 'math_arithmetic',
  name: '×',
  fields: { OP: 'MULTIPLY' },
};
const USES_GAIN: Goal = { kind: 'uses', block: 'variables_get', name: 'gain' };
const USES_AT_ONCE: Goal = { kind: 'uses', block: TASKS_BLOCK, name: 'at the same time' };

// --- Blocks --------------------------------------------------------------------------------

/** "set movement speed to ((distance sensor F distance (mm) − 60) × gain) %": by the gap. */
const speedByGap = (): BlockState =>
  setSpeed(arithmetic('MULTIPLY', arithmetic('MINUS', distance(), KEEP_MM), variable('gain')));

/** "start moving, steering ((D reflection − 50) × 1.2)": project 1's lane keeping, P1-3's gain. */
const keepTheLane = (): BlockState =>
  startSteering(arithmetic('MULTIPLY', arithmetic('MINUS', reflection(), 50), 1.2));

/** The blocks of the speed by the gap, for a toolbox. */
const GAP_BLOCKS = [
  offer(setNumber('gain', 0.5)),
  offer(setSpeed(50)),
  offer(arithmetic('MINUS', 0, KEEP_MM)),
  offer(arithmetic('MULTIPLY', 1, 1)),
  offer(distance()),
  offer(variable('gain')),
];

// --- P2-1 and P2-2: a car parked ahead -------------------------------------------------------

/** The road's middle, y, and where the robot starts on it. */
const ROAD_Y = 300;
const START = { xMm: 150, yMm: ROAD_Y, headingDeg: 0 };

/** A parked car, its back at `x`: a box 200 mm long, 140 mm wide and 120 mm high. */
const parkedCar = (x: number): Obstacle => ({
  id: 'car',
  label: 'parked car',
  xMm: x + 100,
  yMm: ROAD_Y,
  lengthMm: 200,
  widthMm: 140,
  heightMm: 120,
});

/**
 * The road with a car parked, its back at `carX`, and the place to stop in, hidden: where the
 * robot's middle is when its front is `nearMm` to `farMm` from the car.
 */
function road(carX: number, nearMm: number, farMm: number): Scene {
  return {
    widthMm: 1600,
    heightMm: 600,
    walls: false,
    grid: false,
    zones: [
      zone('start', 'start area', 'start', 'grey', 30, ROAD_Y - 80, 240, 160),
      {
        ...zone(
          'behind',
          'space behind the car',
          'goal',
          'grey',
          carX - farMm - FRONT_MM,
          ROAD_Y - 60,
          farMm - nearMm,
          120,
        ),
        hidden: true,
      },
    ],
    roads: [],
    parcels: [],
    obstacles: [parkedCar(carX)],
  };
}

const BEHIND: Goal = { kind: 'robot-in', zone: 'behind' };
const NO_BUMP: Goal = { kind: 'no-bump' };

/** P2-1: stop when the car is closer than 100 mm, anywhere from 40 to 140 mm from it. */
const stopScene = (carX: number) => road(carX, 40, 140);
/**
 * P2-2: stop when the car is closer than 60 mm. With a time limit the place to stop in starts
 * just before where the robot stops, so a robot still creeping up when the time is up has not
 * arrived (as project 1's P1-3).
 */
const slowScene = (carX: number) => road(carX, 40, NEAR_ENOUGH_MM);
const NEAR_ENOUGH_MM = 64;
const SLOW_GOALS: readonly Goal[] = [BEHIND, NO_BUMP, GENTLE, USES_TIMES, USES_GAIN];

// --- P2-3: robot B, the car ahead, on a lane with a red light --------------------------------

/** The lane's middle, y, and where the two robots start on it. */
const LANE_Y = 250;
const A_START = { xMm: 150, yMm: LANE_Y, headingDeg: 0 };
const B_START = { xMm: 450, yMm: LANE_Y, headingDeg: 0 };

/** A start box under robot A or B: 240 × 160 mm around (x, y), as unit 15's. */
const startBox = (who: 'A' | 'B', x: number) =>
  zone(
    `start-${who.toLowerCase()}`,
    `Robot ${who}`,
    'start',
    'grey',
    x - 120,
    LANE_Y - 80,
    240,
    160,
  );

/**
 * P2-3's lane: the red light, a red stripe across the lane at `red`, where robot B stops for 2
 * seconds, and the parking space from `blue`, where it parks.
 */
const trafficLane = (red: number, blue: number): Scene => ({
  widthMm: 1600,
  heightMm: 500,
  walls: false,
  grid: false,
  zones: [
    startBox('A', A_START.xMm),
    startBox('B', B_START.xMm),
    zone('red', 'red light', 'plain', 'red', red, LANE_Y - 80, 30, 160),
    zone('parking', 'parking space', 'plain', 'blue', blue, LANE_Y - 80, 200, 160),
  ],
  roads: [],
  parcels: [],
  obstacles: [],
});

/** Robot B's program on P2-3: to the red light, wait, on more slowly, and park on the blue. */
const CAR_AHEAD: BlockState[] = [moveUntil('RED'), wait(2), setSpeed(25), moveUntil('BLUE')];
const FOLLOW_GOALS: readonly Goal[] = [KEEP_GAP, GENTLE, USES_TIMES, USES_GAIN];

// --- P2-4: a lane that bends, robot B following its line ------------------------------------

/** The line's width, as the course's roads, and where it starts, y. */
const LINE_MM = 20;
const LINE_Y = 550;
/** Colour sensor D is 16 mm left of the robot's middle: on the line's left edge, the middle is 6 mm right. */
const onTheEdge = (x: number) => ({ xMm: x, yMm: LINE_Y - 6, headingDeg: 0 });

type Point = readonly [number, number];

/** Points on an arc about `centre`, every 5°, from `fromDeg` to `toDeg`. */
function arc(centre: Point, radius: number, fromDeg: number, toDeg: number): Point[] {
  const points: Point[] = [];
  const step = fromDeg < toDeg ? 5 : -5;
  for (let deg = fromDeg; step > 0 ? deg <= toDeg : deg >= toDeg; deg += step) {
    const a = (deg * Math.PI) / 180;
    points.push([
      Math.round((centre[0] + radius * Math.cos(a)) * 10) / 10,
      Math.round((centre[1] + radius * Math.sin(a)) * 10) / 10,
    ]);
  }
  return points;
}

/** The bend: 600 mm of radius, through 45°, after 570 mm of straight line. */
const BEND_RADIUS = 600;
const BEND_DEG = 45;
const BEND_AT = 650;
/** The line after the bend, mm, and the parking space's middle that far back from its end. */
const AFTER_MM = 450;
const PARK_BACK_MM = 150;

/** The line bending left (up the mat) or right, and the parking space near its end. */
function bendingLane(way: 'left' | 'right'): Scene {
  const flip = ([x, y]: Point): Point => (way === 'left' ? [x, y] : [x, 2 * LINE_Y - y]);
  const bend = arc([BEND_AT, LINE_Y + BEND_RADIUS], BEND_RADIUS, -90, -90 + BEND_DEG);
  const last = bend.at(-1)!;
  const a = (BEND_DEG * Math.PI) / 180;
  const along = (mm: number): Point => [
    Math.round((last[0] + mm * Math.cos(a)) * 10) / 10,
    Math.round((last[1] + mm * Math.sin(a)) * 10) / 10,
  ];
  const first: Point = [80, LINE_Y];
  const points: Point[] = [first, ...bend, along(AFTER_MM)].map(flip);
  const [px, py] = flip(along(AFTER_MM - PARK_BACK_MM));
  const line: Road = { points, widthMm: LINE_MM };
  return {
    widthMm: 1500,
    heightMm: 1100,
    walls: false,
    grid: false,
    zones: [zone('parking', 'parking space', 'plain', 'blue', px - 60, py - 60, 120, 120)],
    roads: [line],
    parcels: [],
    obstacles: [],
  };
}

/** Robot B's program on P2-4: project 1's follower, until it parks on the blue. */
const CAR_ON_THE_LINE: BlockState[] = [repeatUntil(colourIs('BLUE', 'D'), [keepTheLane()])];
const LANE_GOALS: readonly Goal[] = [KEEP_GAP, GENTLE, USES_AT_ONCE, USES_TIMES, USES_GAIN];

const partner = (start: Level['start'], program: BlockState[]): Partner => ({
  start,
  program,
  solution: program,
  blind: program,
  naive: program,
});

const levels: Level[] = [
  {
    id: 'cruise-1',
    unit: PROJECT,
    title: 'Stop before it',
    kind: 'build',
    robot: 'cruise',
    story:
      'Your robot has its distance sensor at the front now, on port F, looking forward like a car’s radar. A car is parked ahead, nearer on one version of the mat. Drive towards it, and stop when it is close.',
    goal: 'Start moving, wait until the car is closer than 100 mm, then stop: close behind it, without touching it.',
    label: 'Car ahead',
    scene: stopScene(1000),
    start: START,
    trials: [{ label: 'Car nearer', scene: stopScene(700), goals: [BEHIND, NO_BUMP] }],
    blocks: [offer(startMoving()), offer(waitUntil()), offer(closerThan(100)), offer(stopMoving())],
    program: [],
    goals: [BEHIND, NO_BUMP],
    best: 4,
    par: true,
    hints: [
      '“start moving forward”, then wait, then stop.',
      'Put “distance sensor F is closer than 100 mm” into “wait until”.',
      'start moving forward, wait until distance sensor F is closer than 100 mm, stop moving.',
    ],
    solution: [startMoving(), waitUntil(closerThan(100)), stopMoving()],
    // The first version's distance, from memory: it runs into the nearer car.
    blind: [move(662)],
  },
  {
    id: 'cruise-2',
    unit: PROJECT,
    title: 'Slow down smoothly',
    kind: 'build',
    robot: 'cruise',
    story:
      'In P2-1 the robot drove on at the same speed, then stopped at once: a hard stop, which in a car throws everyone forward. Slow down as the gap shrinks instead: set the speed to (the distance − 60) × gain, again and again. Far from the car that is fast; close to it, slow. Keep the gain in a variable called gain.',
    goal: 'Set the speed by the gap until the car is closer than 60 mm, and stop gently, close behind it, within 5 seconds.',
    label: 'Car far ahead',
    scene: slowScene(1300),
    start: START,
    trials: [{ label: 'Car nearer', scene: slowScene(800), goals: SLOW_GOALS }],
    blocks: [...GAP_BLOCKS, offer(repeatUntil()), offer(closerThan(KEEP_MM)), offer(startMoving())],
    blockScale: 0.6,
    program: [],
    variables: ['gain'],
    goals: SLOW_GOALS,
    seconds: 5,
    best: 9,
    hints: [
      'First “set gain to 0.5”. Then, again and again until the car is closer than 60 mm: set the movement speed by the gap, and start moving.',
      'Put “distance sensor F distance (mm)” into the “−” block, before the 60. Put that into the “×” block, and gain after it. Then put the “×” block into “set movement speed to … %”.',
      'set gain to 0.5; repeat until distance sensor F is closer than 60 mm: set movement speed to ((distance sensor F distance (mm) − 60) × gain) %, start moving forward.',
    ],
    solution: [
      setNumber('gain', 0.5),
      repeatUntil(closerThan(KEEP_MM), [speedByGap(), startMoving()]),
    ],
    // P2-1's program, at 60 mm: it stops hard.
    naive: [startMoving(), waitUntil(closerThan(KEEP_MM)), stopMoving()],
    // The first version's distance from memory, at full speed: a drive slows down to its end.
    blind: [
      setNumber('gain', 1),
      setSpeed(100),
      moveBy(arithmetic('MULTIPLY', 998, variable('gain'))),
    ],
  },
  {
    id: 'cruise-3',
    unit: PROJECT,
    title: 'Follow the car ahead',
    kind: 'build',
    robot: 'cruise',
    story:
      'Robot B is the car ahead, and its program is done: it drives, stops at the red light for 2 seconds, drives on more slowly, and parks on the blue. The light and the parking space are in other places on each version of the mat. Robot A is yours. P2-2’s program would stop behind the red light and stay there while robot B drives away. Keep going instead: again and again, if the car is closer than 60 mm, stop; else, set the speed by the gap and start moving.',
    goal: 'Make robot A follow robot B: never touch it, never fall more than 200 mm behind, and slow down before you stop.',
    label: 'Red light near',
    scene: trafficLane(700, 1250),
    start: A_START,
    trials: [{ label: 'Red light further on', scene: trafficLane(950, 1350), goals: FOLLOW_GOALS }],
    blocks: [
      ...GAP_BLOCKS,
      offer(forever()),
      offer(ifElse()),
      offer(closerThan(KEEP_MM)),
      offer(stopMoving()),
      offer(startMoving()),
    ],
    blockScale: 0.6,
    program: [],
    variables: ['gain'],
    goals: FOLLOW_GOALS,
    seconds: 12,
    best: 15,
    hints: [
      'Robot B’s program is done: make robot A’s. P2-2’s “repeat until” ends at the first stop; “repeat forever” keeps going.',
      'Inside “repeat forever”: if distance sensor F is closer than 60 mm, stop moving; else, set the movement speed by the gap, as in P2-2, and start moving.',
      'set gain to 0.5; repeat forever: if distance sensor F is closer than 60 mm: stop moving; else: set movement speed to ((distance sensor F distance (mm) − 60) × gain) %, start moving forward.',
    ],
    solution: [
      setNumber('gain', 0.5),
      forever([ifElse(closerThan(KEEP_MM), [stopMoving()], [speedByGap(), startMoving()])]),
    ],
    // P2-2's program: it stops behind the red light and stays there.
    naive: [
      setNumber('gain', 0.5),
      repeatUntil(closerThan(KEEP_MM), [speedByGap(), startMoving()]),
    ],
    // Robot B's timing on the first version, from memory: drive up, wait for the light, drive on.
    blind: [
      setNumber('gain', 1),
      moveBy(arithmetic('MULTIPLY', 330, variable('gain'))),
      wait(1.4),
      setSpeed(25),
      move(549),
    ],
    partner: partner(B_START, CAR_AHEAD),
  },
  {
    id: 'cruise-4',
    unit: PROJECT,
    title: 'Lane and gap together',
    kind: 'challenge',
    robot: 'cruise',
    story:
      'Now the road bends, left on one version of the mat and right on the other, and robot B follows its line and parks on the blue. Robot A must keep its lane, as in project 1, and its gap, as in P2-2, at the same time. Give each job a place of “at the same time”: one sets the speed by the gap until the car is closer than 60 mm; the other steers by the line, again and again. When the first one finishes, both stop.',
    goal: 'With “at the same time”, keep robot A on the line and its speed by the gap: never touch robot B, never fall more than 200 mm behind, and slow down before you stop.',
    label: 'Bends left',
    scene: bendingLane('left'),
    start: onTheEdge(150),
    trials: [{ label: 'Bends right', scene: bendingLane('right'), goals: LANE_GOALS }],
    blocks: [
      ...GAP_BLOCKS,
      offer(atOnce([[], []], 'RACE')),
      offer(repeatUntil()),
      offer(closerThan(KEEP_MM)),
      offer(forever()),
      offer(startSteering(0)),
      offer(arithmetic('MINUS', 0, 50)),
      offer(reflection()),
    ],
    blockScale: 0.6,
    program: [],
    variables: ['gain'],
    goals: LANE_GOALS,
    seconds: 12,
    best: 20,
    hints: [
      'Use “at the same time, until the first one finishes”: when the car is close, the place that keeps the gap finishes, and the other one stops too.',
      'One place: repeat until distance sensor F is closer than 60 mm: set the movement speed by the gap, as in P2-2. The other: repeat forever: start moving, steering ((D reflection − 50) × 1.2), as in P1-3.',
      'set gain to 0.5; at the same time, until the first one finishes: repeat until distance sensor F is closer than 60 mm: set movement speed to ((distance sensor F distance (mm) − 60) × gain) %; and repeat forever: start moving, steering ((D reflection − 50) × 1.2).',
    ],
    solution: [
      setNumber('gain', 0.5),
      atOnce(
        [[repeatUntil(closerThan(KEEP_MM), [speedByGap()])], [forever([keepTheLane()])]],
        'RACE',
      ),
    ],
    // Project 1's follower alone: it keeps its lane, and runs into robot B.
    naive: [setNumber('gain', 0.5), forever([keepTheLane()])],
    // Steers only left, as the first version's bend does: off the line where it bends right.
    blind: [
      setNumber('gain', 0.5),
      atOnce(
        [
          [repeatUntil(closerThan(KEEP_MM), [speedByGap()])],
          [
            forever([
              ifElse(compareTo(reflection(), 'LT', 50), [startSteering(-20)], [startSteering(0)]),
            ]),
          ],
        ],
        'RACE',
      ),
    ],
    partner: partner(onTheEdge(450), CAR_ON_THE_LINE),
  },
  {
    id: 'cruise-5',
    unit: PROJECT,
    title: 'Keep the gap for real',
    kind: 'guide',
    robot: 'cruise',
    story:
      'On the screen the sensor sees every box and every robot. A real distance sensor listens for an echo: a soft thing, a narrow one, or one lower than the sensor may not answer, so give your box a flat, hard side facing the sensor. Put the sensor on the front of your robot, and try your programs with a real box. One robot is enough: on the screen, robot B is the car ahead; for real, it is any light box you can pull by hand, such as a cardboard box.',
    goal: 'Build the distance sensor onto the front of the real robot, run P2-2’s program towards a box, then P2-3’s robot A program behind a box you pull.',
    scene: slowScene(1300),
    start: START,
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
        text: 'Build the claw robot, or check yours, with unit 0’s steps.',
        link: { href: '/learn/build-1', label: '0-1' },
      },
      {
        text: 'Find two black pins and the distance sensor.',
        link: { href: CRUISE_ROBOT_URL, label: 'claw-bot-cruise.ldr' },
      },
      {
        text: 'Push the two pins into the left side of the claw motor, at its front end, one above the other.',
      },
      {
        text: 'Put the distance sensor on those two pins by the two holes on its right side, its eyes looking forward, over the claw.',
      },
      { text: `Plug its cable into port ${COURSE_PORTS.distance}.` },
      {
        text: 'Put a box at least 10 cm tall on the floor, a metre ahead of the robot. On P2-2’s page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run. Does it slow down and stop close to the box, without touching it?',
        link: { href: '/learn/cruise-2', label: 'P2-2' },
      },
      {
        // One robot is enough (the maintainer's ask of 2026-12-20): P2-3's robot A program, handed
        // over with robot A picked (the level page's toRealRobot), follows a box pulled by hand.
        text: 'Now the car ahead drives on. On P2-3’s page, pick robot A and press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run. Pull the box slowly away, holding it on top or from its far side, never between it and the robot, then hold it still. Does the robot follow, and stop gently behind it again? A string tied to the box makes the pull steadier. Press Stop when you are done.',
        link: { href: '/learn/cruise-3', label: 'P2-3' },
      },
      {
        text: 'Try other gains: the real robot’s best gain is not the screen’s. Too big and it stops hard, and may tip forward onto its claw; too small and it takes a long time.',
      },
    ],
  },
];

export const ADAPTIVE_CRUISE: Project = {
  id: PROJECT,
  number: 2,
  title: 'Don’t hit the car ahead',
  about:
    'Keep a safe gap to the car ahead, as a car’s adaptive cruise control does: set the speed by the gap.',
  video: 'Don’t hit the car ahead',
  realThing:
    'Some cars measure the gap to the car ahead with a radar behind the front bumper. Adaptive cruise control slows the car down when the gap shrinks and speeds it up when the gap grows, and emergency braking stops the car if the car ahead stops suddenly. The faster a car goes, the further it needs to stop, so it must start slowing down sooner.',
  program:
    'Your robot measures the gap ahead with its distance sensor and sets its speed by it: the gap, less the gap it should keep, times a number you choose, the gain. Too big a gain and it comes up fast and stops hard; too small and it is slow, and falls behind a car that drives on.',
  need: 'No robot to start: every level runs in 3D on the screen. For real, one LEGO® SPIKE Prime robot is enough: the course’s claw robot with the distance sensor on its front (one more step, in P2-5). The second large motor and the second colour sensor are in the SPIKE Prime Expansion Set; one colour sensor, the left one, works too. The car ahead is a light box at least 10 cm tall that you pull by hand, so no second robot is needed.',
  grownUps:
    'The project teaches a loop that sets a speed by a measurement, and the gain, which sets how strongly it reacts: the idea behind adaptive cruise control. It also shows why the faster a robot goes, the sooner it must start slowing down. It takes about 45 minutes. Units 6 (Variables), 12 (The parking sensor) and 14 (Two things at once) are best done first, and project 1 before P2-4.',
  levels,
};
