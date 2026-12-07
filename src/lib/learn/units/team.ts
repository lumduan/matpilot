/**
 * Unit 15, Two robots, one team (ADR 0026, step 16e): two robots on one mat, each with its own
 * program on its own hub, on one clock. They agree only by messages: robot A sends on its channel
 * and hears robot B's, and B the other way round (../team.ts). Each level is one idea of parallel
 * programming with an everyday example: two programs at once, passing a message, a deadlock, taking
 * turns for something shared, and timing in parallel. Levels 6 and 7, where both robots handle
 * parcels, wait for one physics world for both robots (step 16b).
 *
 * The page shows "Robot A | Robot B" above the blocks (D2); robot A has the blue ring on the mat,
 * robot B the orange.
 */
import { move, moveFor, offer, sendMessage, turn, wait, waitMessage } from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Obstacle } from '../scene';
import { town as scene, zone } from './town';

const NEVER_TOUCH: Goal = { kind: 'never-touch' };

/** A start box under robot A or B: 240 × 160 mm around (x, y). */
const startBox = (who: 'A' | 'B', x: number, y: number) =>
  zone(`start-${who.toLowerCase()}`, `Robot ${who}`, 'start', 'grey', x - 120, y - 80, 240, 160);

const SEND = { kind: 'uses', block: 'mp_message_send', name: 'send message' } as const;
const WAIT = { kind: 'uses', block: 'mp_message_wait', name: 'wait until message' } as const;

const MESSAGES = [offer(sendMessage('go')), offer(waitMessage('go'))];

// --- 15-4 One lane --------------------------------------------------------------------------

/** A wall piece of the lane, 300 mm long, along x, with its middle at (x, y). */
const laneWall = (id: string, y: number): Obstacle => ({
  id,
  label: 'lane wall',
  xMm: 600,
  yMm: y,
  lengthMm: 300,
  widthMm: 40,
  heightMm: 80,
});

// --- 15-5 Who is home first? ----------------------------------------------------------------

/** Where robot A is when the run stops at 3 s, measured: after 1, 2 and 3 s of driving. */
const AFTER_X = [370, 539, 734] as const;

const levels: Level[] = [
  {
    id: 'team-1',
    unit: 'team',
    title: 'Two jobs',
    kind: 'build',
    story:
      'Two cooks in one kitchen: each has a job of their own, and they work at the same time. Robot A takes the parcel route to the Green house, robot B goes round to the Blue house. Press Robot A or Robot B above the blocks to build each robot’s program; Run runs both at once.',
    goal: 'Robot A to the Green house, robot B to the Blue house, without the robots touching.',
    scene: scene([
      startBox('A', 200, 250),
      startBox('B', 200, 650),
      zone('green', 'Green house', 'goal', 'green', 850, 170, 200, 160),
      zone('blue', 'Blue house', 'goal', 'blue', 520, 380, 160, 160),
    ]),
    start: { xMm: 200, yMm: 250, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90))],
    program: [],
    goals: [
      { kind: 'robot-in', zone: 'green' },
      { kind: 'robot-in', zone: 'blue', robot: 'B' },
      NEVER_TOUCH,
    ],
    best: 4,
    hints: [
      'Robot A only drives straight: 750 mm takes it to the Green house.',
      'Press Robot B above the blocks. Robot B drives 400 mm, turns right and drives down.',
      'Robot A: move 750 mm. Robot B: move 400 mm, turn right 90°, move 200 mm.',
    ],
    solution: [move(750)],
    partner: {
      start: { xMm: 200, yMm: 650, headingDeg: 0 },
      program: [],
      solution: [move(400), turn(90), move(200)],
    },
  },
  {
    id: 'team-2',
    unit: 'team',
    title: 'Pass it on',
    kind: 'build',
    story:
      'A relay race: the next runner waits for the baton. Robot A drives to the hand-over line and sends the message “go”. Robot B waits for “go”, then drives to the finish. A message takes a moment to arrive, and robot B starts only when it has it.',
    goal: 'Robot A to the hand-over line, then robot B to the finish, started by robot A’s message.',
    scene: scene([
      startBox('A', 200, 450),
      zone('handover', 'hand-over line', 'goal', 'yellow', 460, 370, 120, 160),
      zone('finish', 'finish', 'goal', 'green', 980, 370, 160, 160),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(move(100)), ...MESSAGES],
    program: [],
    goals: [
      { kind: 'robot-in', zone: 'handover' },
      { kind: 'robot-in', zone: 'finish', robot: 'B' },
      { ...SEND },
      { ...WAIT, robot: 'B' },
      NEVER_TOUCH,
    ],
    best: 4,
    hints: [
      'Robot A: drive to the yellow line, then “send message go”.',
      'Robot B: “wait until message go” first, then drive.',
      'Robot A: move 320 mm, send message go. Robot B: wait until message go, move 300 mm.',
    ],
    solution: [move(320), sendMessage('go')],
    partner: {
      start: { xMm: 760, yMm: 450, headingDeg: 0 },
      program: [],
      solution: [waitMessage('go'), move(300)],
    },
  },
  {
    id: 'team-3',
    unit: 'team',
    title: 'Both waiting',
    kind: 'fix',
    story:
      'Two people at a door, each saying “after you”: nobody goes through. Each robot waits for the other’s “go” before it sends its own, so nothing ever moves. One of them has to speak first.',
    goal: 'Fix the programs so both robots reach their houses.',
    scene: scene([
      startBox('A', 200, 250),
      startBox('B', 200, 650),
      zone('green', 'Green house', 'goal', 'green', 520, 170, 160, 160),
      zone('blue', 'Blue house', 'goal', 'blue', 520, 570, 160, 160),
    ]),
    start: { xMm: 200, yMm: 250, headingDeg: 0 },
    blocks: [offer(move(100)), ...MESSAGES],
    program: [waitMessage('go'), sendMessage('go'), move(400)],
    goals: [
      { kind: 'robot-in', zone: 'green' },
      { kind: 'robot-in', zone: 'blue', robot: 'B' },
    ],
    best: 5,
    hints: [
      'Run it: the page says what each robot was doing the whole run.',
      'Robot A need not wait: take its “wait until message” away, so it sends “go” at once.',
      'Robot A: send message go, move 400 mm. Robot B stays as it is.',
    ],
    solution: [sendMessage('go'), move(400)],
    partner: {
      start: { xMm: 200, yMm: 650, headingDeg: 0 },
      program: [waitMessage('go'), sendMessage('go'), move(400)],
      solution: [waitMessage('go'), sendMessage('go'), move(400)],
    },
  },
  {
    id: 'team-4',
    unit: 'team',
    title: 'One lane',
    kind: 'build',
    story:
      'A one-lane bridge: one car crosses while the other waits. The robots come from opposite ends of a lane only one robot wide. Robot A crosses first, turns off the road, and sends “clear”; robot B waits for “clear”, then crosses. They must never touch.',
    goal: 'Both robots through the lane to their houses, one after the other, never touching.',
    scene: scene(
      [
        startBox('A', 150, 450),
        startBox('B', 1075, 450),
        // Robot A stops at x 850, its nose 40 mm from robot B's (each robot is 184 mm long).
        zone('green', 'Green house', 'goal', 'green', 770, 570, 160, 160),
        zone('blue', 'Blue house', 'goal', 'blue', 270, 170, 160, 160),
      ],
      { obstacles: [laneWall('wall-top', 600), laneWall('wall-bottom', 300)] },
    ),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(sendMessage('clear')),
      offer(waitMessage('clear')),
    ],
    program: [],
    goals: [
      { kind: 'robot-in', zone: 'green' },
      { kind: 'robot-in', zone: 'blue', robot: 'B' },
      NEVER_TOUCH,
      { ...SEND },
      { ...WAIT, robot: 'B' },
    ],
    best: 8,
    hints: [
      'Robot A: drive through the lane to x 850, turn left, drive up to the Green house, then send “clear”.',
      'Robot B: wait until message clear, then drive through the lane the other way, turn left and down to the Blue house.',
      'Robot A: move 700 mm, turn left 90°, move 200 mm, send message clear. Robot B: wait until message clear, move 725 mm, turn left 90°, move 200 mm.',
    ],
    solution: [move(700), turn(-90), move(200), sendMessage('clear')],
    // Both go at once, and meet in the lane.
    naive: [move(700), turn(-90), move(200)],
    partner: {
      start: { xMm: 1075, yMm: 450, headingDeg: 180 },
      program: [],
      solution: [waitMessage('clear'), move(725), turn(-90), move(200)],
      naive: [move(725), turn(-90), move(200)],
    },
  },
  {
    id: 'team-5',
    unit: 'team',
    title: 'Who is home first?',
    kind: 'predict',
    story:
      'Robot B drives for 1 second, then sends “go”. Robot A waits for “go”, then drives for 3 seconds. Both start together, and the run stops after 3 seconds.',
    goal: 'Choose where robot A will be when the run stops, then run the programs to see.',
    scene: scene([
      startBox('A', 200, 250),
      startBox('B', 200, 650),
      zone('a1', 'A', 'plain', 'yellow', AFTER_X[0] - 50, 200, 100, 100),
      zone('a2', 'B', 'plain', 'blue', AFTER_X[1] - 50, 200, 100, 100),
      zone('a3', 'C', 'plain', 'green', AFTER_X[2] - 50, 200, 100, 100),
    ]),
    start: { xMm: 200, yMm: 250, headingDeg: 0 },
    blocks: [offer(moveFor(1)), offer(wait(1)), ...MESSAGES],
    program: [waitMessage('go'), moveFor(3)],
    goals: [{ kind: 'robot-in', zone: 'a2' }],
    best: 5,
    seconds: 3,
    hints: [
      'Robot A does nothing until the message comes. When does robot B send it?',
      'Robot B sends “go” after 1 second of driving. Robot A starts then, and drives until the run stops.',
      'Robot A drives from 1 second to 3 seconds: 2 seconds of driving.',
    ],
    solution: [waitMessage('go'), moveFor(3)],
    prediction: {
      question: 'Where will robot A be when the run stops?',
      choices: ['a1', 'a2', 'a3'],
      answer: 'a2',
    },
    partner: {
      start: { xMm: 200, yMm: 650, headingDeg: 0 },
      // It keeps sending for a moment: a message sent as the program ends can be missed.
      program: [moveFor(1), sendMessage('go'), wait(2)],
      solution: [moveFor(1), sendMessage('go'), wait(2)],
    },
  },
];

export const TEAM: Unit = {
  id: 'team',
  number: 15,
  title: 'Two robots, one team',
  about:
    'Special: two robots on one mat, each with its own program, that agree only by messages: two jobs at once, passing a message, both waiting for ever, taking turns in one lane, and timing in parallel.',
  levels,
};
