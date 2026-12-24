/**
 * Project 1, "Staying in the lane" (ADR 0033): episode 1 of MatPilot's tech clips. A car's lane
 * keeping made into a colour sensor following a line's edge, steering by how far off it is, with
 * the gain in a variable.
 *
 * The robot is the course's claw robot as it is (D6 A): colour sensor D, 16 mm left of the middle
 * and 24 mm ahead of the wheels, follows the black line's LEFT edge, which keeps the robot's
 * middle over the 20 mm line. Sensor C and the claw are not used. D reads about 98 on the white
 * mat and about 10 on the line (../../sim/sensors.ts, averaged over a spot of 4 mm), so 50 is the
 * edge, and "reflection − 50" says how far off it is, but only within about 4 mm of the edge.
 *
 * Every level ends when D sees the green finish past the line's end. With no obstacle, any route
 * passes (the maintainer's rule of 2026-12-13): each level's versions of the mat put the line
 * somewhere else, so only a program that follows the line passes them all.
 *
 * The numbers come from a trial in the simulation (2026-12-16): each program run on every version
 * of each level's mat, the robot at 40 % of its top speed unless said (ADR 0033, "As built"):
 * - P1-1, the two-way rule on the slightly crooked line: steering ±10 to ±80 passes, ±5 does not
 *   (it cannot turn enough); the harder it steers, the more it wobbles and the longer it takes:
 *   5.0 s at ±10, 5.6 s at ±20 (used), 6.4 s at ±30, 9.0 s at ±50, 22.9 s at ±80;
 * - P1-2, steering by (reflection − 50) × gain round curves of 300 mm radius: a gain of 0.1 or 0.2
 *   runs off at the curve, 0.3 on one version; 0.5 (used) to 3 pass, in 4.0 to 4.3 s;
 * - P1-3, the sharp bend of 80 mm radius at 50 % within 5 s: 0.5 runs off at the bend, 0.8 and
 *   0.9 at the late bend; 1 to 2 pass in 4.1 to 4.5 s (1.2 used); 2.5 and 3 zig-zag and run out of
 *   time. With 1.2 at 40 % (or without the speed block) the robot is 15 to 31 mm short at 5 s;
 *   45 % passes in 4.7 s, 60 % in 3.6 s;
 * - more speed needs a lower gain, or slowing down: on a straight line a gain of 3 is smooth at
 *   40 % and zig-zags at 50 %; at 60 % 1.2 loses the line once and 2 zig-zags; at 70 % 0.8 loses
 *   it; at 80 % 0.8 and more never reach the end. The sharp bend at 60 % passes only with 1.1 or
 *   1.2, and at 70 % with no gain;
 * - P1-4, the 80 mm gap with a bend of 130 mm radius: no gain alone passes (0.3 runs off at the
 *   bend; 0.5 to 2 lose the line in the gap, or zig-zag), nor the two-way rule. Driving straight
 *   while D reads more than 90 crosses it with gains of 1 to 2 (1.2 used; 0.8 loses the line after
 *   the right bend); with 85 or 95 in place of 90, 1.2 to 1.5 pass.
 */
import {
  arithmetic,
  colourIs,
  compareTo,
  ifElse,
  move,
  offer,
  reflection,
  repeatUntil,
  setNumber,
  setSpeed,
  startMoving,
  startSteering,
  turn,
  turnBy,
  variable,
} from '../blocks';
import type { Goal, Level } from '../level';
import type { BlockState } from '../program';
import type { Project } from '../projects';
import type { Road, Scene, Zone } from '../scene';
import { zone } from '../units/town';

const PROJECT = 'lane-keeping';
/** The line's width, as the course's roads (ADR 0021's 20 mm). */
const LINE_MM = 20;
/** Where D sits on the robot: ahead of the wheels, and left of the middle. */
const SENSOR_AHEAD_MM = 24;
const SENSOR_LEFT_MM = 16;

type Point = readonly [number, number];

/** Points on an arc about `centre`, every 5°, from `fromDeg` to `toDeg` (counter-clockwise when up). */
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

const line = (points: readonly Point[]): Road => ({ points, widthMm: LINE_MM });

/**
 * Where the robot starts: D on the line's left edge, `headingDeg` along it (MAT frame), the line's
 * middle at `x`, `y`. D is `SENSOR_LEFT_MM` left of the robot's middle and the edge 10 mm left of the
 * line's middle, so the robot's middle is 6 mm right of the line's.
 */
function onTheEdge(x: number, y: number, headingDeg: number) {
  const a = (headingDeg * Math.PI) / 180;
  const right = SENSOR_LEFT_MM - LINE_MM / 2;
  return {
    xMm: Math.round((x + right * Math.sin(a)) * 10) / 10,
    yMm: Math.round((y - right * Math.cos(a)) * 10) / 10,
    headingDeg,
  };
}

/**
 * The green finish just past the line's end, square to the mat, and where the robot's middle
 * stops: D sees green a few millimetres into it, and the middle is `SENSOR_AHEAD_MM` behind D. The
 * place to stop in reaches `early` mm back from there along the line, and 60 mm to each side.
 */
function finish(end: Point, before: Point, early: number): Zone[] {
  const length = Math.hypot(end[0] - before[0], end[1] - before[1]);
  const [dx, dy] = [(end[0] - before[0]) / length, (end[1] - before[1]) / length];
  const at = (along: number, across = 0) =>
    [end[0] + dx * along - dy * across, end[1] + dy * along + dx * across] as const;
  const [fx, fy] = at(40);
  const stop = -SENSOR_AHEAD_MM - 6;
  const corners = [
    at(stop - early, -60),
    at(stop - early, 60),
    at(stop + 20, -60),
    at(stop + 20, 60),
  ];
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
  return [
    zone('finish', 'finish', 'plain', 'green', fx - 50, fy - 50, 100, 100),
    { ...zone('at-finish', 'finish', 'goal', 'grey', x0, y0, width, height), hidden: true },
  ];
}

/**
 * A mat with lines on it and the finish at the end of the last line's last point. With a time
 * limit, the place to stop in starts only 10 mm before where the robot stops (`early`): a robot
 * still on its way when the time is up has not arrived.
 */
function lineMat(
  lines: readonly (readonly Point[])[],
  zones: readonly Zone[] = [],
  early = 60,
): Scene {
  const last = lines.at(-1)!;
  return {
    widthMm: 1200,
    heightMm: 900,
    walls: false,
    grid: false,
    zones: [...finish(last.at(-1)!, last.at(-2)!, early), ...zones],
    roads: lines.map(line),
    parcels: [],
    obstacles: [],
  };
}

/** A place on the mat the robot must keep off: far from the line, where a lost robot goes. */
const away = (id: string, x: number, y: number, width: number, height: number): Zone => ({
  ...zone(id, 'mat away from the line', 'keep-out', 'grey', x, y, width, height),
  hidden: true,
});

const AT_FINISH: Goal = { kind: 'robot-in', zone: 'at-finish' };
/** The arithmetic block's ×, which multiplies by the gain (D5: the steering worked out). */
const USES_TIMES: Goal = {
  kind: 'uses',
  block: 'math_arithmetic',
  name: '×',
  fields: { OP: 'MULTIPLY' },
};
const USES_GAIN: Goal = { kind: 'uses', block: 'variables_get', name: 'gain' };
const GAIN_GOALS: readonly Goal[] = [AT_FINISH, USES_TIMES, USES_GAIN];

/** "start moving, steering ((D reflection − 50) × gain)": the robot's steering, worked out. */
const steerByHowFarOff = (): BlockState =>
  startSteering(arithmetic('MULTIPLY', arithmetic('MINUS', reflection(), 50), variable('gain')));

/** Until D sees the green finish, do `body` again and again. */
const toTheFinish = (body: readonly BlockState[]) => repeatUntil(colourIs('GREEN', 'D'), body);

/** The blocks of steering by how far off, for a toolbox. */
const GAIN_BLOCKS = [
  offer(setNumber('gain', 0.5)),
  offer(repeatUntil()),
  offer(colourIs('GREEN', 'D')),
  offer(startSteering(0)),
  offer(arithmetic('MINUS', 0, 50)),
  offer(arithmetic('MULTIPLY', 1, 1)),
  offer(reflection()),
  offer(variable('gain')),
];

// --- P1-1: a slightly crooked line, ending high on one version and low on the other -------------

const CROOKED_HIGH: Point[] = [
  [80, 450],
  [330, 450],
  [580, 480],
  [830, 470],
  [1030, 505],
];
const CROOKED_LOW: Point[] = [
  [80, 450],
  [330, 450],
  [580, 415],
  [830, 430],
  [1030, 395],
];

// --- P1-2: a gentle curve, of 300 mm radius through 60°, to the left or to the right -------------

const CURVE_LEFT: Point[] = [
  [80, 450],
  [350, 450],
  ...arc([350, 750], 300, -90, -30),
  [709.8, 773.2],
];
const CURVE_RIGHT: Point[] = CURVE_LEFT.map(([x, y]) => [x, 900 - y]);

// --- P1-3: a sharp bend of 80 mm radius, early and right, or late and left ----------------------
// Both lines are 936 mm long, so the time limit is as fair on each.

const EARLY_BEND: Point[] = [[80, 650], [470, 650], ...arc([470, 570], 80, 90, 0), [550, 150]];
const LATE_BEND: Point[] = [[80, 250], [720, 250], ...arc([720, 330], 80, -90, 0), [800, 500]];

// --- P1-4: an 80 mm gap in the line, before a left bend or after a right one --------------------

const GAP_BEFORE: Point[][] = [
  [
    [80, 250],
    [280, 250],
  ],
  [[360, 250], [450, 250], ...arc([450, 380], 130, -90, 0), [580, 720]],
];
const GAP_AFTER: Point[][] = [
  [[80, 650], [450, 650], ...arc([450, 520], 130, 90, 0), [580, 420]],
  [
    [580, 340],
    [580, 180],
  ],
];
/** Over the gap D sees only white, and a follower turns right, off the line: there. */
const AWAY_BEFORE = [away('away', 180, 0, 260, 120)];
const AWAY_AFTER = [away('away', 300, 260, 150, 220)];
const KEEP_ON: Goal = { kind: 'avoid', zone: 'away' };

const levels: Level[] = [
  {
    id: 'lane-1',
    unit: PROJECT,
    title: 'Wobble along',
    kind: 'build',
    story:
      'A car that keeps its lane watches the lines on the road. Your robot watches the left edge of a black line with colour sensor D, on its left: dark on the line, bright beside it. The two-way rule: if D sees dark, the robot is too far right, so it steers left; else it steers right. The line is a little crooked, and in another place on each version of the mat.',
    goal: 'Follow the line’s left edge with sensor D, by the two-way rule, to the green finish.',
    label: 'Ends high',
    scene: lineMat([CROOKED_HIGH]),
    start: onTheEdge(150, 450, 0),
    blocks: [
      offer(repeatUntil()),
      offer(colourIs('GREEN', 'D')),
      offer(ifElse()),
      offer(compareTo(undefined, 'LT', 50)),
      offer(reflection()),
      offer(startSteering(-20)),
      offer(startSteering(20)),
    ],
    blockScale: 0.7,
    program: [],
    goals: [AT_FINISH],
    trials: [{ label: 'Ends low', scene: lineMat([CROOKED_LOW]), goals: [AT_FINISH] }],
    best: 7,
    hints: [
      '“colour sensor D reflection” says how much light comes back: about 10 on the black line, about 98 on the white mat. Half-way, 50, is the edge.',
      'Again and again until D sees green: if D’s reflection is less than 50, steer left; else, steer right.',
      'repeat until colour sensor D sees green: if D reflection < 50: start moving, steering left 20; else: start moving, steering right 20.',
    ],
    solution: [
      toTheFinish([
        ifElse(compareTo(reflection(), 'LT', 50), [startSteering(-20)], [startSteering(20)]),
      ]),
    ],
    // Aimed at the first version's finish, without looking at the line.
    blind: [turn(-4), startMoving(), toTheFinish([])],
  },
  {
    id: 'lane-2',
    unit: PROJECT,
    title: 'Smooth steering',
    kind: 'build',
    story:
      'The two-way rule always steers hard, so the robot wobbles. A car steers a little when it is a little off, and more when it is more off. “reflection − 50” says how far off the robot is: 0 on the edge, below 0 over the line, above 0 beside it. Steer by that, times a number kept in a variable called gain. The line curves left on one version of the mat and right on the other.',
    goal: 'Steer by (D reflection − 50) × gain, and follow the line to the green finish.',
    label: 'Curves left',
    scene: lineMat([CURVE_LEFT]),
    start: onTheEdge(150, 450, 0),
    blocks: GAIN_BLOCKS,
    blockScale: 0.6,
    program: [],
    variables: ['gain'],
    goals: GAIN_GOALS,
    trials: [{ label: 'Curves right', scene: lineMat([CURVE_RIGHT]), goals: GAIN_GOALS }],
    best: 8,
    hints: [
      'First “set gain to 0.5”. Then, again and again until D sees green: start moving, steering by how far off, times the gain.',
      'Put “colour sensor D reflection” into the “−” block, before the 50. Put that into the “×” block, and gain after it. Then put the “×” block into the steering block.',
      'set gain to 0.5; repeat until colour sensor D sees green: start moving, steering ((D reflection − 50) × gain).',
    ],
    solution: [setNumber('gain', 0.5), toTheFinish([steerByHowFarOff()])],
    // The first version's route from memory: east, then turn and drive to the finish.
    blind: [
      setNumber('gain', 1),
      move(280),
      turnBy(arithmetic('MULTIPLY', -49, variable('gain'))),
      move(402),
    ],
  },
  {
    id: 'lane-3',
    unit: PROJECT,
    title: 'The sharp bend',
    kind: 'fix',
    story:
      'The robot now drives faster, at 50 %, and this line has a sharp bend, in another place on each version of the mat. With level P1-2’s gain of 0.5 it steers too little and runs off the line at the bend. Too big a gain zig-zags instead. Find a gain that takes the bend smoothly, within 5 seconds.',
    goal: 'Change the gain so the robot takes the sharp bend and reaches the green finish within 5 seconds.',
    label: 'Early bend',
    scene: lineMat([EARLY_BEND], [], 10),
    start: onTheEdge(150, 650, 0),
    blocks: [...GAIN_BLOCKS, offer(setSpeed(50))],
    blockScale: 0.6,
    program: [setNumber('gain', 0.5), setSpeed(50), toTheFinish([steerByHowFarOff()])],
    variables: ['gain'],
    goals: GAIN_GOALS,
    trials: [
      {
        label: 'Late bend',
        scene: lineMat([LATE_BEND], [], 10),
        start: onTheEdge(150, 250, 0),
        goals: GAIN_GOALS,
      },
    ],
    seconds: 5,
    best: 9,
    hints: [
      'Run it and watch the bend: does the robot steer too little, or zig-zag?',
      'It steers too little: make the gain bigger. Try 1, 2 and 3, and watch each.',
      'Between 1 and 1.5 is smooth at this speed: set gain to 1.2.',
    ],
    solution: [setNumber('gain', 1.2), setSpeed(50), toTheFinish([steerByHowFarOff()])],
    // The first version's route from memory: along, a right turn, and down.
    blind: [
      setNumber('gain', 1),
      setSpeed(50),
      move(400),
      turnBy(arithmetic('MULTIPLY', 90, variable('gain'))),
      move(464),
    ],
  },
  {
    id: 'lane-4',
    unit: PROJECT,
    title: 'Mind the gap',
    kind: 'challenge',
    story:
      'Lines on a road have gaps. This line stops for a short stretch, then carries on, and the gap is in another place on each version of the mat. Over the gap D sees only white, so your follower steers hard right and loses the line. When D reads more than 90 there is no line under it: drive straight on until the line comes back.',
    goal: 'Cross the gap, keep your gain, and follow the line to the green finish.',
    label: 'Gap before the bend',
    scene: lineMat(GAP_BEFORE, AWAY_BEFORE),
    start: onTheEdge(150, 250, 0),
    blocks: [...GAIN_BLOCKS, offer(ifElse()), offer(compareTo(undefined, 'GT', 90))],
    blockScale: 0.6,
    program: [],
    variables: ['gain'],
    goals: [...GAIN_GOALS, KEEP_ON],
    trials: [
      {
        label: 'Gap after the bend',
        scene: lineMat(GAP_AFTER, AWAY_AFTER),
        start: onTheEdge(150, 650, 0),
        goals: [...GAIN_GOALS, KEEP_ON],
      },
    ],
    best: 12,
    hints: [
      'On the edge of the line, D reads about 50. Only over the gap does it read more than 90.',
      'Inside the repeat: if D’s reflection is more than 90, start moving, steering straight; else, steer by how far off times the gain, as in P1-2.',
      'set gain to 1.2; repeat until colour sensor D sees green: if D reflection > 90: start moving, steering straight; else: start moving, steering ((D reflection − 50) × gain).',
    ],
    solution: [
      setNumber('gain', 1.2),
      toTheFinish([
        ifElse(compareTo(reflection(), 'GT', 90), [startSteering(0)], [steerByHowFarOff()]),
      ]),
    ],
    // Level P1-3's follower and gain, as a child would try it first: it loses the line in the gap.
    naive: [setNumber('gain', 1.2), toTheFinish([steerByHowFarOff()])],
    // The first version's route from memory: east, a left turn, and up.
    blind: [
      setNumber('gain', 1),
      move(430),
      turnBy(arithmetic('MULTIPLY', -90, variable('gain'))),
      move(440),
    ],
  },
  {
    id: 'lane-5',
    unit: PROJECT,
    title: 'Keep the lane for real',
    kind: 'guide',
    story:
      'On the screen the line is perfectly black and the mat perfectly white. A real line is not, and a real robot is not the screen’s. Build the robot, lay a line of black tape, and try your follower for real.',
    goal: 'Run P1-4’s program on the real robot, on a line of black tape.',
    scene: lineMat(GAP_BEFORE, AWAY_BEFORE),
    start: onTheEdge(150, 250, 0),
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
        text: 'On a white floor or a sheet of white card, lay a line of black tape about 20 mm wide: a straight stretch, a gentle bend, and a gap of about 80 mm.',
      },
      {
        text: 'Pass P1-4, Mind the gap, on the screen. On its page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run.',
        link: { href: '/learn/lane-4', label: 'P1-4' },
      },
      {
        text: 'Real tape and a real floor may not read 10 and 98. If the robot does not keep to the edge, put half-way between what D reads on the tape and beside it in place of 50.',
      },
      {
        text: 'Try other gains: the real robot’s best gain is not the screen’s. Too small and it runs off at the bend; too big and it zig-zags.',
      },
    ],
  },
];

export const LANE_KEEPING: Project = {
  id: PROJECT,
  number: 1,
  title: 'Staying in the lane',
  about: 'Keep a robot on its line the way a car keeps its lane: steer by how far off it is.',
  video: 'Staying in the lane',
  realThing:
    'Many new cars can keep in their lane by themselves. A camera behind the windscreen watches the lines painted on the road, and the car works out how far it is from the middle of its lane. The further off it is, the more it steers back: a little for a little, a lot for a lot.',
  program:
    'Your robot keeps to the left edge of a black line with one colour sensor. The sensor’s reading says how far off the edge the robot is, and the robot steers by that much, times a number you choose: the gain. Too small a gain and it runs off at a bend; too big and it zig-zags.',
  need: 'No robot to start: every level runs in 3D on the screen. To build it for real, a LEGO® SPIKE Prime set and the course’s claw robot, and black tape for a line.',
  grownUps:
    'The project teaches a loop that corrects itself, and the gain, which sets how strongly it corrects: the idea behind a car’s lane keeping and most robots’ steering. It takes about 45 minutes. Units 4 (Lines) and 6 (Variables) are best done first.',
  levels,
};
