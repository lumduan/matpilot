/**
 * Unit 12, The parking sensor (ADR 0022): the claw robot with a distance sensor at its back,
 * looking back, as a car's parking sensor does (../course-robot.ts, `parking`). Back up until the
 * wall is close, in one go or in little steps, fix a robot that drives the wrong way, say where
 * it stops, park wherever it was put down, choose by how near the wall is, and fix steps too big
 * to stop in time. The guide puts the sensor on the real robot. Two bonus levels: a card says how
 * far from the wall to park, and a narrow lane whose end wall moves.
 */
import {
  closerThan,
  colourIs,
  ifElse,
  lineUp,
  move,
  offer,
  repeatUntil,
  startMoving,
  stopMoving,
  turn,
  waitUntil,
} from '../blocks';
import { COURSE_PORTS, PARKING_ROBOT_URL } from '../course-robot';
import type { Goal, Level, Trial, Unit } from '../level';
import type { Scene } from '../scene';
import { zone, town } from './town';

/** The mat with walls round it; the robot backs up towards the left one. */
const walled = (zones: Parameters<typeof town>[0]) => town(zones, { grid: false, walls: true });

/** Other versions of a level: the robot put down nearer or further on, facing away from the wall. */
const putDown = (
  scene: Scene,
  goals: readonly Goal[],
  places: readonly (readonly [string, number, number?])[],
): Trial[] =>
  places.map(([label, xMm, yMm = 450]) => ({
    label,
    scene,
    goals,
    start: { xMm, yMm, headingDeg: 0 },
  }));

/** A parking space this far from the wall (its left edge), and the goals of parking in it. */
const spaceScene = (fromWall: number) =>
  walled([
    zone('start', 'start area', 'start', 'grey', 600, 370, 200, 160),
    zone('space', 'parking space', 'goal', 'blue', fromWall, 370, 110, 160),
  ]);
const PARK_GOALS: readonly Goal[] = [{ kind: 'robot-in', zone: 'space' }, { kind: 'no-bump' }];

/** Back up until the wall is closer than `mm`, in one go. */
const backUpTo = (mm: number) => [startMoving('BACKWARD'), waitUntil(closerThan(mm)), stopMoving()];

/** 12-6's mat: the parking space by the wall, and the garden further out. */
const NEAR_FAR = walled([
  zone('garden', 'garden', 'goal', 'green', 560, 380, 140, 140),
  zone('space', 'parking space', 'goal', 'blue', 170, 370, 110, 160),
]);

/** 12-5's garage, up beside the wall. */
const GARAGE_SCENE = walled([
  zone('start', 'start area', 'start', 'grey', 600, 170, 200, 160),
  zone('garage', 'garage', 'goal', 'red', 140, 560, 180, 200),
]);
const GARAGE_GOALS: readonly Goal[] = [{ kind: 'robot-in', zone: 'garage' }, { kind: 'no-bump' }];

type Card = 'blue' | 'red' | 'green';
const CARD_NAME: Record<Card, string> = { blue: 'Blue', red: 'Red', green: 'Green' };

/**
 * Bonus: three parking spaces of three colours, nearer and further from the wall, and a card under
 * the robot's colour sensor D (24 mm ahead of its middle, 16 mm to the left) where it is put down.
 */
const cardPark = (card: Card, startX: number) =>
  walled([
    zone('blue', 'Blue space', 'goal', 'blue', 170, 370, 110, 160),
    zone('red', 'Red space', 'goal', 'red', 320, 370, 110, 160),
    zone('green', 'Green space', 'goal', 'green', 470, 370, 110, 160),
    zone('card', `${CARD_NAME[card]} card`, 'plain', card, startX - 36, 420, 120, 80),
  ]);
const cardGoals = (card: Card): readonly Goal[] => [
  { kind: 'robot-in', zone: card },
  { kind: 'no-bump' },
];

/** Bonus: the narrow lane's middle, 150 mm on from where lining up on the line leaves the robot. */
const LANE_X = 716;
/**
 * A narrow lane down from the street, 20 mm wider than the robot on each side, its end wall
 * `endY` up from the mat's bottom; and a black line across the street 150 mm before the lane.
 */
function lane(endY: number): Scene {
  const inside = 63 + 20;
  const wall = (id: string, label: string, x: number, y: number, l: number, w: number) => ({
    id,
    label,
    xMm: x,
    yMm: y,
    lengthMm: l,
    widthMm: w,
    heightMm: 60,
  });
  return {
    ...walled([
      zone('space', 'parking space', 'goal', 'blue', LANE_X - inside, endY + 10, 2 * inside, 340),
    ]),
    roads: [
      {
        points: [
          [600, 560],
          [600, 760],
        ],
        widthMm: 20,
      },
    ],
    obstacles: [
      wall('left', 'lane wall', LANE_X - inside - 10, 270, 20, 420),
      wall('right', 'lane wall', LANE_X + inside + 10, 270, 20, 420),
      wall('end', 'end wall', LANE_X, endY, 2 * inside + 40, 20),
    ],
  };
}
const LANE_GOALS: readonly Goal[] = [{ kind: 'robot-inside', zone: 'space' }, { kind: 'no-bump' }];

const BACK_UP_BLOCKS = [
  offer(startMoving('BACKWARD')),
  offer(waitUntil()),
  offer(closerThan(100)),
  offer(stopMoving()),
];

const levels: Level[] = [
  {
    id: 'parking-1',
    unit: 'parking',
    title: 'Back up to the wall',
    kind: 'build',
    robot: 'parking',
    story:
      'The robot has a new sensor at its back, looking back, like a car’s parking sensor: a distance sensor, in port F. It tells how far away the wall behind is. Back up, and stop when the wall is close.',
    goal: 'Back up until the wall is closer than 100 mm, then stop in the parking space.',
    label: 'Put down here',
    scene: spaceScene(170),
    start: { xMm: 700, yMm: 450, headingDeg: 0 },
    trials: putDown(spaceScene(170), PARK_GOALS, [
      ['Put down further on', 950],
      ['Put down nearer', 450],
    ]),
    blocks: BACK_UP_BLOCKS,
    program: [],
    goals: PARK_GOALS,
    best: 4,
    par: true,
    hints: [
      '“start moving backward”, then wait, then stop.',
      'Put “distance sensor F is closer than 100 mm” into “wait until”.',
      'start moving backward, wait until distance sensor F is closer than 100 mm, stop moving.',
    ],
    solution: backUpTo(100),
    blind: [move(476, 'BACKWARD')],
  },
  {
    id: 'parking-2',
    unit: 'parking',
    title: 'Little steps back',
    kind: 'build',
    robot: 'parking',
    story:
      'Another way to park: little steps back, looking after each one. This parking space is a little further from the wall: stop when the wall is closer than 200 mm.',
    goal: 'Back up in 20 mm steps until the wall is closer than 200 mm, and stop in the parking space.',
    label: 'Put down here',
    scene: spaceScene(270),
    start: { xMm: 700, yMm: 450, headingDeg: 0 },
    trials: putDown(spaceScene(270), PARK_GOALS, [
      ['Put down further on', 950],
      ['Put down nearer', 500],
    ]),
    blocks: [offer(repeatUntil()), offer(closerThan(200)), offer(move(20, 'BACKWARD'))],
    program: [],
    goals: PARK_GOALS,
    best: 3,
    hints: [
      'A “repeat until” block looks before each time round.',
      'Inside it: “move backward 20 mm”. Its question: “distance sensor F is closer than 200 mm”.',
      'repeat until distance sensor F is closer than 200 mm: move backward 20 mm.',
    ],
    solution: [repeatUntil(closerThan(200), [move(20, 'BACKWARD')])],
    blind: [move(376, 'BACKWARD')],
  },
  {
    id: 'parking-3',
    unit: 'parking',
    title: 'The wrong way',
    kind: 'fix',
    robot: 'parking',
    story:
      'This program should park the robot, but the robot drives away from the wall until it hits the other one. The parking sensor looks back, so the robot must go back too.',
    goal: 'Fix the program so the robot backs up and stops in the parking space.',
    scene: spaceScene(170),
    start: { xMm: 700, yMm: 450, headingDeg: 0 },
    blocks: BACK_UP_BLOCKS,
    program: [startMoving('FORWARD'), waitUntil(closerThan(100)), stopMoving()],
    goals: PARK_GOALS,
    best: 4,
    par: true,
    hints: [
      'Which way does the parking sensor look? Which way does the robot drive?',
      'Change “start moving forward” to backward.',
      'start moving backward, wait until distance sensor F is closer than 100 mm, stop moving.',
    ],
    solution: backUpTo(100),
  },
  {
    id: 'parking-4',
    unit: 'parking',
    title: 'Where will it park?',
    kind: 'predict',
    robot: 'parking',
    story:
      'This program backs up until the wall is closer than 400 mm. The sensor is at the very back of the robot, and the robot’s middle is about 120 mm in front of it.',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: walled([
      zone('a', 'A', 'plain', 'yellow', 160, 370, 140, 160),
      zone('b', 'B', 'plain', 'blue', 450, 370, 140, 160),
      zone('c', 'C', 'plain', 'green', 740, 370, 140, 160),
    ]),
    start: { xMm: 1020, yMm: 450, headingDeg: 0 },
    blocks: BACK_UP_BLOCKS,
    program: backUpTo(400),
    goals: [{ kind: 'robot-in', zone: 'b' }],
    best: 4,
    hints: [
      'The sensor stops the robot when the wall is a little closer than 400 mm.',
      'Then the robot’s middle is about 400 + 120 mm from the wall.',
      'About 520 mm from the wall: at B.',
    ],
    solution: backUpTo(400),
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'b' },
  },
  {
    id: 'parking-5',
    unit: 'parking',
    title: 'Park, then turn in',
    kind: 'challenge',
    robot: 'parking',
    story:
      'The garage is up beside the wall. Wherever the robot is put down, the parking sensor finds the same place by the wall: from there, the garage is always the same drive away.',
    goal: 'Back up until the wall is closer than 100 mm, then drive up into the garage.',
    label: 'Put down here',
    scene: GARAGE_SCENE,
    start: { xMm: 700, yMm: 250, headingDeg: 0 },
    trials: putDown(GARAGE_SCENE, GARAGE_GOALS, [
      ['Put down further on', 950, 250],
      ['Put down nearer', 480, 250],
    ]),
    blocks: [...BACK_UP_BLOCKS, offer(move(100)), offer(turn(90))],
    program: [],
    goals: GARAGE_GOALS,
    best: 6,
    par: true,
    hints: [
      'First park as in 12-1. Then the robot is about 220 mm from the wall, facing away from it.',
      'The garage is up: turn left 90°, then drive up 400 mm.',
      'start moving backward, wait until distance sensor F is closer than 100 mm, stop moving, turn left 90°, move forward 400 mm.',
    ],
    solution: [...backUpTo(100), turn(-90), move(400)],
    blind: [move(476, 'BACKWARD'), turn(-90), move(400)],
  },
  {
    id: 'parking-7',
    unit: 'parking',
    title: 'Near or far?',
    kind: 'build',
    robot: 'parking',
    story:
      'Sometimes the robot is put down near the wall, sometimes far from it. Near the wall, it should drive away into the garden; far from it, it should back up and park. The parking sensor can tell which.',
    goal: 'If the wall is closer than 300 mm, drive forward 300 mm into the garden; if not, back up and park in the parking space.',
    label: 'Put down far from the wall',
    scene: NEAR_FAR,
    start: { xMm: 800, yMm: 450, headingDeg: 0 },
    trials: [
      {
        label: 'Put down near the wall',
        scene: NEAR_FAR,
        goals: [{ kind: 'robot-in', zone: 'garden' }, { kind: 'no-bump' }],
        start: { xMm: 330, yMm: 450, headingDeg: 0 },
      },
    ],
    blocks: [...BACK_UP_BLOCKS, offer(ifElse()), offer(closerThan(300)), offer(move(100))],
    program: [],
    goals: PARK_GOALS,
    best: 7,
    par: true,
    hints: [
      'An “if … else” block: its question is “distance sensor F is closer than 300 mm”.',
      'If yes: move forward 300 mm. Else: back up until the wall is closer than 100 mm, as in 12-1.',
      'if distance sensor F is closer than 300 mm: move forward 300 mm; else: start moving backward, wait until distance sensor F is closer than 100 mm, stop moving.',
    ],
    solution: [ifElse(closerThan(300), [move(300)], backUpTo(100))],
    // Always parks: right when put down far, wrong when put down near.
    blind: backUpTo(100),
  },
  {
    id: 'parking-8',
    unit: 'parking',
    title: 'Steps too big',
    kind: 'fix',
    robot: 'parking',
    story:
      'This robot backs up in steps and looks after each one, as in 12-2. But its steps are 200 mm long: between two looks it drives right into the wall.',
    goal: 'Make the steps small enough that the robot stops in the parking space without touching the wall.',
    label: 'Put down here',
    scene: spaceScene(170),
    start: { xMm: 700, yMm: 450, headingDeg: 0 },
    // Put down in other places too: one "move backward" of a fixed length parks it from one place
    // only, so looking is what parks it (ADR 0022, 2026-12-13).
    trials: putDown(spaceScene(170), PARK_GOALS, [
      ['Put down further on', 950],
      ['Put down nearer', 500],
    ]),
    blocks: [offer(repeatUntil()), offer(closerThan(100)), offer(move(20, 'BACKWARD'))],
    program: [repeatUntil(closerThan(100), [move(200, 'BACKWARD')])],
    goals: PARK_GOALS,
    best: 3,
    hints: [
      'The robot only looks between two steps. How far can it go in one step?',
      'Change the 200 to 20: with 20 mm steps, it never goes more than 20 mm past where it should stop.',
      'repeat until distance sensor F is closer than 100 mm: move backward 20 mm.',
    ],
    solution: [repeatUntil(closerThan(100), [move(20, 'BACKWARD')])],
    blind: [move(475, 'BACKWARD')],
  },
  {
    id: 'parking-6',
    unit: 'parking',
    title: 'A parking sensor for real',
    kind: 'guide',
    robot: 'parking',
    story:
      'Put the distance sensor on your real robot, at its back, looking back, and see whether it parks the same way wherever you put it down.',
    goal: 'Build the parking sensor onto the real robot, then try it against a real wall.',
    scene: spaceScene(170),
    start: { xMm: 700, yMm: 450, headingDeg: 0 },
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
        text: 'Find a 9-hole beam, four black pins and the distance sensor.',
        link: { href: PARKING_ROBOT_URL, label: 'claw-bot-parking.ldr' },
      },
      {
        text: 'Push two pins into the two outer holes at the back of the ball caster’s beam, pointing back.',
      },
      { text: 'Put the 9-hole beam on those two pins, across the back of the robot.' },
      { text: 'Push two pins into the beam’s second hole from each end, pointing back.' },
      { text: 'Put the distance sensor on those two pins, its eyes looking back.' },
      { text: `Plug its cable into port ${COURSE_PORTS.distance}.` },
      {
        text: 'On 12-1’s page, take the program to the robot with On the real robot. Put the robot down in front of a wall, facing away from it, and run it three times from different places. Does it stop the same distance from the wall each time?',
        link: { href: '/learn/parking-1', label: '12-1' },
      },
    ],
  },
  {
    id: 'parking-9',
    unit: 'parking',
    title: 'Bonus: The card says how far',
    kind: 'challenge',
    robot: 'parking',
    story:
      'The market’s car park has three parking spaces by the wall: blue nearest, red in the middle, green furthest out. Each morning a card under the robot says which one is free, and the robot is put down in a different place. Read the card, then back up until the wall is as close as that space needs.',
    goal: 'Park in the space of the card’s colour, whatever the card and wherever the robot is put down.',
    label: 'Blue card',
    scene: cardPark('blue', 700),
    start: { xMm: 700, yMm: 450, headingDeg: 0 },
    trials: [
      {
        label: 'Green card, further on',
        scene: cardPark('green', 950),
        goals: cardGoals('green'),
        start: { xMm: 950, yMm: 450, headingDeg: 0 },
      },
      {
        label: 'Red card',
        scene: cardPark('red', 800),
        goals: cardGoals('red'),
        start: { xMm: 800, yMm: 450, headingDeg: 0 },
      },
    ],
    blocks: [...BACK_UP_BLOCKS, offer(ifElse()), offer(colourIs('BLUE'))],
    blockScale: 0.7,
    program: [],
    goals: cardGoals('blue'),
    best: 16,
    par: true,
    hints: [
      'Three answers: ask “blue?”, and if not, “green?”, as in Three ways (10-2). Each answer backs up until the wall is closer than a different distance.',
      'The robot’s middle stops about 120 mm further from the wall than the distance in the block. The blue space needs 100 mm, the red one 250 mm, the green one 400 mm.',
      'if D sees blue: back up until distance sensor F is closer than 100 mm; else: if D sees green: back up until closer than 400 mm; else: back up until closer than 250 mm. Each “back up”: start moving backward, wait until distance sensor F is closer than …, stop moving.',
    ],
    solution: [
      ifElse(colourIs('BLUE'), backUpTo(100), [
        ifElse(colourIs('GREEN'), backUpTo(400), backUpTo(250)),
      ]),
    ],
    // Always the blue space.
    blind: backUpTo(100),
  },
  {
    id: 'parking-10',
    unit: 'parking',
    title: 'Bonus: The narrow lane',
    kind: 'challenge',
    robot: 'parking',
    story:
      'A narrow lane, only a little wider than the robot, with a wall at its end, and the end wall is in a different place every day. The robot is put down a little turned, and never in the same place. A black line across the street marks the lane, 150 mm before it. Back in straight, without touching the lane’s walls, and stop before the end wall.',
    goal: 'Back the whole robot into the parking space at the end of the lane without touching anything, however it is put down.',
    label: 'Put down straight',
    scene: lane(150),
    start: { xMm: 250, yMm: 650, headingDeg: 0 },
    trials: [
      {
        label: 'Turned left, further back, a short lane',
        scene: lane(250),
        goals: LANE_GOALS,
        start: { xMm: 200, yMm: 650, headingDeg: 4 },
      },
      {
        label: 'Turned right, further on, a long lane',
        scene: lane(80),
        goals: LANE_GOALS,
        start: { xMm: 300, yMm: 650, headingDeg: -4 },
      },
    ],
    blocks: [...BACK_UP_BLOCKS, offer(lineUp()), offer(move(100)), offer(turn(90))],
    blockScale: 0.7,
    program: [],
    goals: LANE_GOALS,
    best: 7,
    par: true,
    // Lining up takes 24 s of the run in the simulation (as in 9-1 and 9-8, where the whole run takes
    // about 26 s), so the usual 30 s would leave little room.
    seconds: 40,
    hints: [
      'Two things change: where the robot is put down, and where the end wall is. Line up on the black line first (9-1), then the parking sensor finds the end wall.',
      'After lining up, the lane’s middle is 150 mm further on. Turn so the robot’s back, where the parking sensor looks, faces down the lane.',
      'line up on the line going forward, move forward 150 mm, turn left 90°, start moving backward, wait until distance sensor F is closer than 100 mm, stop moving.',
    ],
    solution: [lineUp(), move(150), turn(-90), ...backUpTo(100)],
    // Without lining up: fits only the robot put down straight.
    blind: [move(466), turn(-90), ...backUpTo(100)],
  },
];

export const PARKING: Unit = {
  id: 'parking',
  number: 12,
  title: 'The parking sensor',
  about: 'A distance sensor at the back, as cars have: back up until the wall is close.',
  levels,
};
