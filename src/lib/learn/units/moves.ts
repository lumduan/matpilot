/**
 * Unit 1, First moves (ADR 0022): driving in millimetres and turning in degrees, where code.org
 * moves a square at a time. The robot works for Parcel Town's delivery service: it drives to a
 * house, backs into its garage, turns a corner, pushes a parcel home, goes around a flower bed,
 * fixes a wrong turn, and says where a program will stop before running it. The two bonus levels
 * are harder: a zigzag of slants between flower beds, and a day's pushing and parking in one go.
 *
 * Every mat is Parcel Town's (./town.ts).
 */
import { move, offer, turn } from '../blocks';
import type { Level, Unit } from '../level';
import { depot, flag, town as scene, zone } from './town';

const MOVE = [offer(move(100))];
const MOVE_TURN = [offer(move(100)), offer(turn(90))];

const levels: Level[] = [
  {
    id: 'moves-1',
    unit: 'moves',
    title: 'Hello, robot',
    kind: 'build',
    story:
      'Your robot works for the Parcel Town delivery service. Its first job: drive to the Green house.',
    goal: 'Drive into the Green house.',
    scene: scene([
      depot(250, 450),
      zone('green', 'Green house', 'goal', 'green', 600, 350, 200, 200),
    ]),
    start: { xMm: 250, yMm: 450, headingDeg: 0 },
    blocks: MOVE,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'green' }],
    best: 1,
    hints: [
      'Each square of the grid on the mat is 100 mm (10 cm) across.',
      'Press Measure, then tap the robot’s middle and the Green house’s middle: the ruler says how far it is.',
      'Change the move block to “move forward for 450 mm”.',
    ],
    solution: [move(450)],
  },
  {
    id: 'moves-2',
    unit: 'moves',
    title: 'Back into the garage',
    kind: 'build',
    story: 'The day is over. Park the robot in its garage: the garage is behind it.',
    goal: 'Back into the Blue garage.',
    scene: scene([zone('garage', 'Blue garage', 'goal', 'blue', 250, 350, 250, 200)]),
    start: { xMm: 800, yMm: 450, headingDeg: 0 },
    blocks: MOVE,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'garage' }],
    best: 1,
    hints: [
      'The garage is behind the robot, so the robot drives backward.',
      'The move block can drive backward: tap its arrow and choose the arrow that points down.',
      'Try “move backward for 425 mm”.',
    ],
    solution: [move(425, 'BACKWARD')],
  },
  {
    id: 'moves-3',
    unit: 'moves',
    title: 'Turn the corner',
    kind: 'build',
    story: 'A letter for the Yellow house. It is up the hill, round the corner.',
    goal: 'Drive into the Yellow house.',
    scene: scene([
      depot(250, 200),
      zone('yellow', 'Yellow house', 'goal', 'yellow', 500, 550, 200, 200),
    ]),
    start: { xMm: 250, yMm: 200, headingDeg: 0 },
    blocks: MOVE_TURN,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'yellow' }],
    // Nothing stands between the robot and the house, so any route is fair, and the fewest
    // blocks is a straight drive: turn to face the house, drive there (the maintainer's rule,
    // 2026-12-13, after a child did it in two). Along and up, three blocks, earns two stars.
    best: 2,
    hints: [
      'Along the bottom, then left and up, works. But nothing is in the way, so there is a shorter way.',
      'Turn to face the Yellow house, then drive straight to it. The turn block turns right: drag its dial the other way to turn left.',
      'turn left 45°, move forward 570 mm.',
    ],
    solution: [turn(-45), move(570)],
  },
  {
    id: 'moves-4',
    unit: 'moves',
    title: 'Push the parcel',
    kind: 'build',
    story:
      'A blue parcel is waiting on the road. Push it all the way into the Blue house. The parcel must be inside, not only the robot.',
    goal: 'Push the blue parcel into the Blue house.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 750, 350, 200, 200)],
      {
        parcels: [
          {
            id: 'parcel-blue',
            label: 'blue parcel',
            colour: 'blue',
            xMm: 450,
            yMm: 450,
            sizeMm: 60,
            heightMm: 60,
            massG: 50,
          },
        ],
      },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: MOVE,
    program: [],
    goals: [{ kind: 'parcel-in', parcel: 'parcel-blue', zone: 'blue' }],
    best: 1,
    hints: [
      'The robot pushes the parcel in front of it.',
      'The parcel is in front of the robot, so it ends up further on than the robot does. Measure from the robot’s middle to the house’s middle, then drive about 120 mm less.',
      'Try “move forward for 530 mm”.',
    ],
    solution: [move(530)],
  },
  {
    id: 'moves-5',
    unit: 'moves',
    title: 'Around the flower bed',
    kind: 'build',
    story:
      'The Green house is behind the flower bed. Do not drive over the flowers: go round them.',
    goal: 'Drive into the Green house without touching the flower bed.',
    scene: scene([
      depot(150, 200),
      zone('flowers', 'flower bed', 'keep-out', 'red', 420, 80, 280, 300),
      zone('green', 'Green house', 'goal', 'green', 850, 100, 200, 200),
    ]),
    start: { xMm: 150, yMm: 200, headingDeg: 0 },
    blocks: MOVE_TURN,
    program: [],
    goals: [
      { kind: 'robot-in', zone: 'green' },
      { kind: 'avoid', zone: 'flowers' },
    ],
    // Two slanted drives do it in four blocks: a good number for three stars, not the fewest.
    best: 6,
    par: true,
    hints: [
      'Go round the flower bed: up, across, then down.',
      'That way takes three turns. Plan the path on the grid before you build it.',
      'turn left 90°, move 350 mm, turn right 90°, move 800 mm, turn right 90°, move 350 mm.',
    ],
    solution: [turn(-90), move(350), turn(90), move(800), turn(90), move(350)],
  },
  {
    id: 'moves-6',
    unit: 'moves',
    title: 'Wrong turn',
    kind: 'fix',
    story:
      'Someone wrote this program to reach the Red house, but the robot gets lost. Find the mistake and fix it.',
    goal: 'Fix the program so the robot stops in the Red house.',
    scene: scene([depot(250, 450), zone('red', 'Red house', 'goal', 'red', 500, 650, 200, 200)]),
    start: { xMm: 250, yMm: 450, headingDeg: 0 },
    blocks: MOVE_TURN,
    program: [move(350), turn(90), move(250)],
    goals: [{ kind: 'robot-in', zone: 'red' }],
    // As in level 1-3, nothing is in the way: fixing the turn passes with two stars, and a
    // straight drive to the house is the fewest blocks.
    best: 2,
    hints: [
      'Run it first and watch which way the robot turns.',
      'The Red house is up the mat, so the robot must turn left there: change “turn right 90°” to “turn left 90°”.',
      'Nothing is in the way, so two blocks are enough: turn left 45°, move forward 460 mm.',
    ],
    solution: [turn(-45), move(460)],
  },
  {
    id: 'moves-7',
    unit: 'moves',
    title: 'Where will it stop?',
    kind: 'predict',
    story: 'Read the program before you run it. Think like the robot: where will it stop?',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(200, 650),
      zone('a', 'A', 'plain', 'yellow', 400, 250, 200, 200),
      zone('b', 'B', 'plain', 'blue', 700, 550, 200, 200),
      zone('c', 'C', 'plain', 'green', 750, 250, 200, 200),
    ]),
    start: { xMm: 200, yMm: 650, headingDeg: 0 },
    blocks: MOVE_TURN,
    program: [move(300), turn(90), move(300)],
    goals: [{ kind: 'robot-in', zone: 'a' }],
    best: 3,
    hints: [
      'The robot starts facing right.',
      'It drives 300 mm right, then turns right: now it faces down the mat.',
      'After the turn it drives 300 mm down.',
    ],
    solution: [move(300), turn(90), move(300)],
    prediction: {
      question: 'Where will the robot stop?',
      choices: ['a', 'b', 'c'],
      answer: 'a',
    },
  },
  {
    id: 'moves-8',
    unit: 'moves',
    title: 'Straight there',
    kind: 'build',
    story:
      'The Yellow house is not straight ahead, and not straight up either: the shortest way is a slant. How far is it, and how much must the robot turn? Do not guess: measure. Measure is a ruler on the mat.',
    goal: 'Turn to face the Yellow house, then drive straight into it.',
    scene: scene([
      depot(200, 450),
      zone('house', 'Yellow house', 'goal', 'yellow', 590, 690, 120, 120),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(turn(90)), offer(move(100))],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'house' }],
    best: 2,
    hints: [
      'Press Measure, tap the middle of the robot, then the middle of the Yellow house.',
      'The ruler says how far it is, and how much the robot must turn to face it, and which way.',
      'turn left 34°, then move forward 541 mm.',
    ],
    solution: [turn(-34), move(541)],
  },
  {
    id: 'moves-9',
    unit: 'moves',
    title: 'Your first real run',
    kind: 'guide',
    story:
      'Everything so far happened on the screen. Now the same program drives the real robot, on a real floor. Use level 1-1, Hello, robot: the middle of the Green house is 450 mm ahead.',
    goal: 'Run a level’s program on the real robot, and compare it with the screen.',
    scene: scene([
      depot(250, 450),
      zone('green', 'Green house', 'plain', 'green', 600, 350, 200, 200),
    ]),
    start: { xMm: 250, yMm: 450, headingDeg: 0 },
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
        text: 'Pass level 1-1, Hello, robot, on the screen.',
        link: { href: '/learn/moves-1', label: '1-1' },
      },
      {
        text: 'On 1-1’s page, open Set it up for real: put a 200 × 200 mm piece of green paper on the floor where it says for the Green house, and the robot down where it says. The grey Depot only marks the start: it can be left out.',
      },
      {
        text: 'On 1-1’s page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run.',
      },
      {
        text: 'Watch: does the robot stop in the green square? On the floor it may stop a little short or a little long.',
      },
      {
        text: 'Try it three times, putting the robot down the same way each time. Does it stop in the same place every time? That is what unit 9, Make it sure, is about.',
      },
    ],
  },
  {
    id: 'moves-10',
    unit: 'moves',
    title: 'Bonus: Zigzag',
    kind: 'challenge',
    story:
      'A harder one, for when the unit felt easy. It is market day: three flower beds stand in the street, and the robot zigzags between them, past the three flags, to the Green house. There is not one square corner on the way: every move is a slant. Measure, do not guess.',
    goal: 'Zigzag past the three flags into the Green house, without touching a flower bed.',
    scene: scene([
      depot(150, 250),
      flag('flag-1', 'flag 1', 350, 450),
      flag('flag-2', 'flag 2', 550, 250),
      flag('flag-3', 'flag 3', 750, 450),
      zone('flowers-1', 'flower bed', 'keep-out', 'red', 305, 205, 90, 90),
      zone('flowers-2', 'flower bed', 'keep-out', 'red', 505, 405, 90, 90),
      zone('flowers-3', 'flower bed', 'keep-out', 'red', 705, 205, 90, 90),
      zone('green', 'Green house', 'goal', 'green', 850, 150, 200, 200),
    ]),
    start: { xMm: 150, yMm: 250, headingDeg: 0 },
    blocks: MOVE_TURN,
    program: [],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'robot-in', zone: 'green' },
      { kind: 'avoid', zone: 'flowers-1' },
      { kind: 'avoid', zone: 'flowers-2' },
      { kind: 'avoid', zone: 'flowers-3' },
    ],
    best: 8,
    hints: [
      'Press Measure, tap the middle of the robot, then flag 1: the ruler says how far it is, and how much to turn.',
      'Every slant is as long as the first one. At flag 1 the robot faces up a slant, and the next slant goes down: that turn is twice 45°, so 90°.',
      'turn left 45°, move 283 mm, turn right 90°, move 283 mm, turn left 90°, move 283 mm, turn right 90°, move 283 mm.',
    ],
    solution: [
      turn(-45),
      move(283),
      turn(90),
      move(283),
      turn(-90),
      move(283),
      turn(90),
      move(283),
    ],
  },
  {
    id: 'moves-11',
    unit: 'moves',
    title: 'Bonus: A long day',
    kind: 'challenge',
    story:
      'A harder one. The last job of the day: push the blue parcel into the Blue house, then park for the night. The garage is at the bottom of the mat, and it is narrow. Back the robot into it, all of it inside, without driving over the flower bed.',
    goal: 'Push the parcel into the Blue house, then back the whole robot into the garage.',
    scene: scene(
      [
        depot(200, 650),
        zone('blue', 'Blue house', 'goal', 'blue', 750, 550, 200, 200),
        zone('flowers', 'flower bed', 'keep-out', 'red', 280, 330, 360, 190),
        zone('garage', 'garage', 'goal', 'grey', 60, 120, 220, 160),
      ],
      {
        parcels: [
          {
            id: 'parcel-blue',
            label: 'blue parcel',
            colour: 'blue',
            xMm: 450,
            yMm: 650,
            sizeMm: 60,
            heightMm: 60,
            massG: 50,
          },
        ],
      },
    ),
    start: { xMm: 200, yMm: 650, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90))],
    program: [],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel-blue', zone: 'blue' },
      { kind: 'robot-inside', zone: 'garage' },
      { kind: 'avoid', zone: 'flowers' },
    ],
    best: 5,
    hints: [
      'Plan it in three parts: push the parcel, as in 1-4; drive down to the bottom of the mat; then back into the garage.',
      'After the push, turn right to face down the mat. At the bottom, turn left: then the garage is straight behind the robot.',
      'move forward 530 mm, turn right 90°, move forward 450 mm, turn left 90°, move backward 560 mm.',
    ],
    solution: [move(530), turn(90), move(450), turn(-90), move(560, 'BACKWARD')],
  },
];

export const MOVES: Unit = {
  id: 'moves',
  number: 1,
  title: 'First moves',
  about: 'Drive in millimetres, turn in degrees, and push a parcel home.',
  levels,
};
