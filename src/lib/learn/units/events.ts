/**
 * Unit 16, When something happens (ADR 0025, D1 C, step 15c): the "when ⟨question⟩" block, which
 * keeps asking its question while the program does its job, and runs its blocks each time the
 * answer becomes true. Each level is one idea about events, with an everyday example: react at any
 * moment (a road crew's tape); "stop moving" against "stop the program"; count things that
 * happen (zebra crossings), with a variable the program waits for; and once per time, not all the
 * time (a wide mat counts once). The bonus levels (2026-12-12): two "when" blocks at once, one
 * counting and one stopping; and a count started again from 0 for each street, in a loop.
 */
import {
  changeVariable,
  colourIs,
  compare,
  move,
  number,
  offer,
  repeat,
  setNumber,
  startMoving,
  stopMoving,
  stopProgram,
  turn,
  variable,
  waitUntil,
  when,
} from '../blocks';
import type { Goal, Level, Unit } from '../level';
import { depot, town as scene, zone } from './town';

const USES: Goal = { kind: 'uses', block: 'mp_when', name: 'when' };

// --- 16-1 and 16-2: the tape ------------------------------------------------------------------

/** The route: along the street, left, and up the side street. */
const ROUTE = [move(500), turn(-90), move(350)];

/** Red tape across the street at x, or across the side street at y. */
const tapeAcross = (x: number) => zone('tape', 'red tape', 'plain', 'red', x, 330, 40, 240);
const tapeUp = (y: number) => zone('tape', 'red tape', 'plain', 'red', 580, y, 240, 40);

/**
 * Where the robot stands when its sensor first sees the tape at x (or y): just before it, since
 * the sensors are a little ahead of the wheels. A zone is painted on the mat, so it ends where the
 * tape begins: painted over the tape, it would hide it from the sensor.
 */
const stopBefore = (x: number) =>
  zone('stop', 'spot before the tape', 'goal', 'grey', x - 120, 370, 120, 160);
const stopBelow = (y: number) =>
  zone('stop', 'spot before the tape', 'goal', 'grey', 620, y - 120, 160, 120);

const WATCH_TAPE = when(colourIs('RED'), [stopProgram()]);

// --- 16-3 Count the crossings ---------------------------------------------------------------

const stripe = (n: number, x: number) =>
  zone(`crossing-${n}`, `crossing ${n}`, 'plain', 'red', x, 330, 40, 240);
const COUNT_UP = when(colourIs('RED'), [changeVariable('crossings', 1)]);
const DRIVE_UNTIL = (n: number) => [
  startMoving(),
  waitUntil(compare(variable('crossings'), number(n))),
  stopMoving(),
];

// --- 16-4 Wide or thin? ---------------------------------------------------------------------

/**
 * Where 16-4's robot stops, in the simulation: if the wide mat counted twice (A), just after the
 * thin line (B, the answer), and at the end of the street, if the wide mat did not count (C).
 */
const WIDE_X = [400, 850, 1100] as const;

// --- 16-5 Bonus: Count, but mind the tape ---------------------------------------------------

/** A blue zebra crossing across the street at x. */
const blueStripe = (n: number, x: number) =>
  zone(`blue-${n}`, `blue crossing ${n}`, 'plain', 'blue', x, 330, 40, 240);
const COUNT_BLUE = when(colourIs('BLUE'), [changeVariable('crossings', 1)]);

// --- 16-6 Bonus: Round the corner -----------------------------------------------------------

/** A crossing across the main street (along y 250) at x, or across the side street at y. */
const mainStripe = (n: number, x: number) =>
  zone(`main-${n}`, `crossing ${n}`, 'plain', 'red', x, 130, 40, 240);
const sideStripe = (n: number, corner: number, y: number) =>
  zone(`side-${n}`, `side crossing ${n}`, 'plain', 'red', corner - 120, y, 240, 40);

/**
 * The main street with its two crossings, and the side street that goes up where the robot stops
 * at the second (`corner`, measured), with its two; the house spot just before the second.
 */
const corner = (main: readonly [number, number], at: number, side: readonly [number, number]) =>
  scene([
    depot(150, 250),
    mainStripe(1, main[0]),
    mainStripe(2, main[1]),
    sideStripe(1, at, side[0]),
    sideStripe(2, at, side[1]),
    zone('stop', 'house spot', 'goal', 'grey', at - 80, side[1] - 120, 160, 120),
  ]);

/** One street: count from 0 again, drive until the second crossing, then turn into the next. */
const NEXT_STREET = [setNumber('crossings', 0), ...DRIVE_UNTIL(2), turn(-90)];

const levels: Level[] = [
  {
    id: 'events-1',
    unit: 'events',
    title: 'Stop at the tape',
    kind: 'build',
    story:
      'Road workers put red tape across the road: no robot may drive past it. Nobody knows where the tape is today, so the robot drives its usual way, and a “when” block keeps watching while it drives. As soon as the sensor sees red, the robot stops, whatever it is doing, as you go to the door when the doorbell rings.',
    goal: 'Drive the usual way, and stop the program as soon as the sensor sees the red tape.',
    label: 'Tape on the street',
    scene: scene([depot(200, 450), tapeAcross(560), stopBefore(560)]),
    trials: [
      {
        label: 'Tape round the corner',
        scene: scene([depot(200, 450), tapeUp(650), stopBelow(650)]),
        goals: [{ kind: 'robot-in', zone: 'stop' }],
      },
    ],
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(when()),
      offer(colourIs('RED')),
      offer(stopProgram()),
      offer(move(100)),
      offer(turn(90)),
    ],
    program: ROUTE,
    // The other version of the mat needs a robot that looks, and only "when" can look here.
    goals: [{ kind: 'robot-in', zone: 'stop' }],
    best: 6,
    seconds: 10,
    hints: [
      'The program drives the usual way. Something else must watch for the tape while it drives.',
      'A “when” block goes beside “when the program starts”, not under it. Put “colour sensor D sees red” in it.',
      'Under “when colour sensor D sees red”, put “stop the program”.',
    ],
    solution: ROUTE,
    solutionDefines: [WATCH_TAPE],
    // Stops where the first tape is, without looking.
    blind: [move(260)],
    // The route alone drives over the tape.
    naive: ROUTE,
  },
  {
    id: 'events-2',
    unit: 'events',
    title: 'It drove on!',
    kind: 'fix',
    story:
      'This robot stops at the tape, and then drives on! “stop moving” stops the wheels, but the program goes on with its next block: the robot turns left and drives on. To stop everything, the program itself must end.',
    goal: 'Fix the program so the robot stays at the tape.',
    scene: scene([depot(200, 450), tapeAcross(560), stopBefore(560)]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(when()),
      offer(colourIs('RED')),
      offer(stopMoving()),
      offer(stopProgram()),
      offer(move(100)),
      offer(turn(90)),
    ],
    program: ROUTE,
    defines: [when(colourIs('RED'), [stopMoving()])],
    goals: [{ kind: 'robot-in', zone: 'stop' }, USES],
    best: 6,
    par: true,
    seconds: 10,
    hints: [
      'Run it and watch: the robot stops at the tape, and then turns.',
      '“stop moving” stops the wheels, and the program goes on with the turn. Which block ends everything?',
      'In the “when” block, put “stop the program” in place of “stop moving”.',
    ],
    solution: ROUTE,
    solutionDefines: [WATCH_TAPE],
  },
  {
    id: 'events-3',
    unit: 'events',
    title: 'Count the crossings',
    kind: 'build',
    story:
      'The robot must stop at the third zebra crossing, and the crossings are not always the same distance apart. A “when” block can count them: each time the sensor comes onto red, it adds 1 to “crossings”. The program drives until “crossings” is 3.',
    goal: 'Stop at the third red crossing, wherever the crossings are.',
    label: 'Same gaps',
    scene: scene([
      depot(150, 450),
      stripe(1, 400),
      stripe(2, 600),
      stripe(3, 800),
      zone('stop', 'spot at the third crossing', 'goal', 'grey', 680, 370, 120, 160),
    ]),
    trials: [
      {
        label: 'Different gaps',
        scene: scene([
          depot(150, 450),
          stripe(1, 350),
          stripe(2, 500),
          stripe(3, 950),
          zone('stop', 'spot at the third crossing', 'goal', 'grey', 830, 370, 120, 160),
        ]),
        goals: [{ kind: 'robot-in', zone: 'stop' }],
      },
    ],
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    variables: ['crossings'],
    blocks: [
      offer(when()),
      offer(colourIs('RED')),
      offer(changeVariable('crossings', 1)),
      offer(startMoving()),
      offer(waitUntil()),
      offer(compare(variable('crossings'), number(3))),
      offer(variable('crossings')),
      offer(number(3)),
      offer(stopMoving()),
    ],
    blockScale: 0.8,
    program: [],
    // Without a repeat, only a "when" block can count the crossings.
    goals: [{ kind: 'robot-in', zone: 'stop' }],
    best: 9,
    par: true,
    seconds: 15,
    hints: [
      'One stack counts, the other drives. Counting: “when colour sensor D sees red”, and under it “change crossings by 1”.',
      'Driving: start moving, then wait until crossings = 3, then stop moving.',
      'Put “crossings = 3” in “wait until”: the compare block, with the variable on its left and 3 on its right.',
    ],
    solution: DRIVE_UNTIL(3),
    solutionDefines: [COUNT_UP],
    // Drives to the first version's third crossing, without counting.
    blind: [move(620)],
  },
  {
    id: 'events-4',
    unit: 'events',
    title: 'Wide or thin?',
    kind: 'predict',
    story:
      'First a wide red mat, then a thin red line. The program adds 1 to “crossings” each time the sensor comes onto red, and stops when “crossings” is 2. The sensor sees red on the wide mat for a long time: how many times does the “when” block count it?',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(150, 450),
      zone('mat', 'wide red mat', 'plain', 'red', 450, 330, 240, 240),
      zone('line', 'thin red line', 'plain', 'red', 900, 330, 40, 240),
      zone('a', 'A', 'plain', 'yellow', WIDE_X[0] - 50, 400, 100, 100),
      zone('b', 'B', 'plain', 'blue', WIDE_X[1] - 50, 400, 100, 100),
      zone('c', 'C', 'plain', 'green', WIDE_X[2] - 50, 400, 100, 100),
    ]),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    variables: ['crossings'],
    blocks: [
      offer(when()),
      offer(colourIs('RED')),
      offer(changeVariable('crossings', 1)),
      offer(startMoving()),
      offer(waitUntil()),
      offer(compare(variable('crossings'), number(2))),
      offer(stopMoving()),
    ],
    blockScale: 0.8,
    program: DRIVE_UNTIL(2),
    defines: [COUNT_UP],
    goals: [{ kind: 'robot-in', zone: 'b' }],
    best: 9,
    seconds: 15,
    hints: [
      'Count with the robot: each time the sensor comes onto red is one.',
      'On the wide mat the sensor sees red for a long time, but the “when” block counts it once: it waits for red to be gone first.',
      'The wide mat is 1, the thin line is 2: the robot stops at the thin line.',
    ],
    solution: DRIVE_UNTIL(2),
    solutionDefines: [COUNT_UP],
    prediction: {
      question: 'Where will the robot stop?',
      choices: ['a', 'b', 'c'],
      answer: 'b',
    },
  },
  {
    id: 'events-5',
    unit: 'events',
    title: 'Bonus: Count, but mind the tape',
    kind: 'challenge',
    story:
      'Today the zebra crossings are blue, and the robot stops at the third one, as in 16-3. But the road crew may have put red tape across the street before it: then the robot stops at once, as in 16-1. Two “when” blocks can watch at the same time, one for each colour.',
    goal: 'Stop at the third blue crossing, or at the red tape if it comes first.',
    label: 'Tape far away',
    scene: scene([
      depot(150, 450),
      blueStripe(1, 350),
      blueStripe(2, 550),
      blueStripe(3, 750),
      tapeAcross(1000),
      zone('stop', 'spot at the third crossing', 'goal', 'grey', 630, 370, 120, 160),
    ]),
    trials: [
      {
        label: 'Tape on the way',
        scene: scene([
          depot(150, 450),
          blueStripe(1, 350),
          blueStripe(2, 550),
          tapeAcross(700),
          blueStripe(3, 900),
          stopBefore(700),
        ]),
        goals: [{ kind: 'robot-in', zone: 'stop' }],
      },
    ],
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    variables: ['crossings'],
    blocks: [
      offer(when()),
      offer(colourIs('BLUE')),
      offer(colourIs('RED')),
      offer(changeVariable('crossings', 1)),
      offer(stopProgram()),
      offer(startMoving()),
      offer(waitUntil()),
      offer(compare(variable('crossings'), number(3))),
      offer(variable('crossings')),
      offer(number(3)),
      offer(stopMoving()),
    ],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'stop' }],
    best: 12,
    par: true,
    seconds: 15,
    hints: [
      'Three stacks: the program drives until crossings = 3; one “when” counts the blue crossings; the other watches for the tape.',
      'Counting: when colour sensor D sees blue, change crossings by 1. The tape: when colour sensor D sees red, stop the program.',
      'The program: start moving, wait until crossings = 3, stop moving. The two “when” blocks sit beside it.',
    ],
    solution: DRIVE_UNTIL(3),
    solutionDefines: [COUNT_BLUE, WATCH_TAPE],
    // Drives to the first version's third crossing, without looking.
    blind: [move(580)],
  },
  {
    id: 'events-6',
    unit: 'events',
    title: 'Bonus: Round the corner',
    kind: 'challenge',
    story:
      'Today’s delivery is to the house just before the second crossing of the side street. The robot drives along the main street to its second crossing, turns left into the side street, and drives to its second crossing. The crossings are not the same distance apart on every mat. Both streets are the same job: let a loop do it twice, and count from 0 again for each street.',
    goal: 'Stop at the second crossing of the main street, turn left, and stop at the second crossing of the side street, on both mats.',
    label: 'Even gaps',
    scene: corner([400, 600], 580, [450, 650]),
    trials: [
      {
        label: 'Uneven gaps',
        scene: corner([350, 850], 828, [380, 750]),
        goals: [{ kind: 'robot-in', zone: 'stop' }],
      },
    ],
    start: { xMm: 150, yMm: 250, headingDeg: 0 },
    variables: ['crossings'],
    blocks: [
      offer(when()),
      offer(colourIs('RED')),
      offer(changeVariable('crossings', 1)),
      offer(setNumber('crossings', 0)),
      offer(repeat(2)),
      offer(startMoving()),
      offer(waitUntil()),
      offer(compare(variable('crossings'), number(2))),
      offer(variable('crossings')),
      offer(number(2)),
      offer(stopMoving()),
      offer(turn(90)),
    ],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'stop' }],
    best: 12,
    par: true,
    seconds: 20,
    hints: [
      'Count as in 16-3: when colour sensor D sees red, change crossings by 1. One street: start moving, wait until crossings = 2, stop moving, turn left.',
      'The second street needs crossings to start from 0 again: “set crossings to 0” at the top of the job.',
      'repeat 2 times: set crossings to 0, start moving, wait until crossings = 2, stop moving, turn left 90°. Beside it: when colour sensor D sees red, change crossings by 1.',
    ],
    solution: [repeat(2, NEXT_STREET)],
    solutionDefines: [COUNT_UP],
    // The first version's streets, without counting.
    blind: [move(430), turn(-90), move(380)],
  },
];

export const EVENTS: Unit = {
  id: 'events',
  number: 16,
  title: 'When something happens',
  about:
    'Special: a “when” block keeps watching while the program does its job: stop as soon as the robot reaches the tape, and count the crossings as the robot passes them.',
  levels,
};
