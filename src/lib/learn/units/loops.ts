/**
 * Unit 2, Loops (ADR 0022): "repeat … times", as code.org teaches it, for a robot. The night
 * guard drives round the block past three flags; the robot climbs a staircase of steps; a loop
 * that stops one side short is fixed; a loop is read before it runs; and a loop inside a loop
 * goes round two blocks. The two bonus levels are harder: a loop in a loop round four flower beds,
 * and a slalom whose loop turns right and then left.
 *
 * Flags on the way must be passed, so a loop has to drive the whole path, and a level that
 * teaches the loop asks for one.
 */
import { move, offer, repeat, turn } from '../blocks';
import type { Goal, Level, Unit } from '../level';
import { depot, flag, town as scene, zone } from './town';

const LOOP = { kind: 'uses', block: 'controls_repeat_ext', name: 'repeat' } as const satisfies Goal;
const BLOCKS = [offer(move(100)), offer(turn(90)), offer(repeat(4))];

/** The four flower beds of the town square, each in the middle of a 250 mm square round it. */
const SQUARE_BEDS = [
  [725, 575],
  [475, 575],
  [475, 325],
  [725, 325],
].map(([x, y], k) =>
  zone(`flowers-${k + 1}`, 'flower bed', 'keep-out', 'red', x! - 35, y! - 35, 70, 70),
);

/**
 * The road works of the slalom: barriers from the bottom of the mat under the zigzag's tops, and
 * from the top over its bottoms, so the robot can only weave between them.
 */
const BARRIERS = [
  zone('barrier-1', 'barrier', 'keep-out', 'orange', 280, 40, 40, 280),
  zone('barrier-2', 'barrier', 'keep-out', 'orange', 430, 430, 40, 430),
  zone('barrier-3', 'barrier', 'keep-out', 'orange', 580, 40, 40, 280),
  zone('barrier-4', 'barrier', 'keep-out', 'orange', 730, 430, 40, 430),
  zone('barrier-5', 'barrier', 'keep-out', 'orange', 880, 40, 40, 280),
];

const levels: Level[] = [
  {
    id: 'loops-1',
    unit: 'loops',
    title: 'Round the block',
    kind: 'build',
    story:
      'The night guard drives round the block, past the three flags, and back to the depot. All four sides are the same: a loop can do them.',
    goal: 'Pass the three flags and come back to the depot, with a repeat block.',
    scene: scene([
      depot(300, 250),
      flag('flag-1', 'flag 1', 650, 250),
      flag('flag-2', 'flag 2', 650, 600),
      flag('flag-3', 'flag 3', 300, 600),
    ]),
    start: { xMm: 300, yMm: 250, headingDeg: 0 },
    blocks: BLOCKS,
    program: [],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'robot-in', zone: 'depot' },
      LOOP,
    ],
    best: 3,
    hints: [
      'One side is: drive to the next flag, then turn left.',
      'Put the move and turn blocks inside the repeat block. The robot does them four times.',
      'repeat 4 times: move forward 350 mm, turn left 90°.',
    ],
    solution: [repeat(4, [move(350), turn(-90)])],
  },
  {
    id: 'loops-2',
    unit: 'loops',
    title: 'Up the stairs',
    kind: 'build',
    story:
      'The Green house is at the top of a staircase. Each step is the same: along, up, and face along again.',
    goal: 'Climb the steps past both flags into the Green house, with a repeat block.',
    scene: scene([
      depot(200, 150),
      flag('step-1', 'step 1', 400, 300),
      flag('step-2', 'step 2', 600, 450),
      zone('green', 'Green house', 'goal', 'green', 700, 500, 200, 200),
    ]),
    start: { xMm: 200, yMm: 150, headingDeg: 0 },
    blocks: BLOCKS,
    program: [],
    goals: [
      { kind: 'visit', zone: 'step-1' },
      { kind: 'visit', zone: 'step-2' },
      { kind: 'robot-in', zone: 'green' },
      LOOP,
    ],
    best: 5,
    hints: [
      'Build one step first: move along, turn left, move up, turn right. Run it and check.',
      'Then put the step inside a repeat block. Count them: step 1, step 2, and one more step up into the house.',
      'repeat 3 times: move 200 mm, turn left 90°, move 150 mm, turn right 90°.',
    ],
    solution: [repeat(3, [move(200), turn(-90), move(150), turn(90)])],
  },
  {
    id: 'loops-3',
    unit: 'loops',
    title: 'Round the park',
    kind: 'fix',
    story:
      'This loop should take the robot round the park, past the three flags, and back to the depot, but it stops on the far side. Find the mistake.',
    goal: 'Fix the loop so the robot passes the three flags and comes back to the depot, without driving over the park.',
    // The flags make it drive: without them, four turns on the spot end in the depot too.
    scene: scene([
      depot(300, 200),
      zone('park', 'park', 'keep-out', 'green', 450, 350, 250, 250),
      flag('flag-1', 'flag 1', 850, 200),
      flag('flag-2', 'flag 2', 850, 750),
      flag('flag-3', 'flag 3', 300, 750),
    ]),
    start: { xMm: 300, yMm: 200, headingDeg: 0 },
    blocks: BLOCKS,
    program: [repeat(3, [move(550), turn(-90)])],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'robot-in', zone: 'depot' },
      { kind: 'avoid', zone: 'park' },
      LOOP,
    ],
    best: 3,
    hints: [
      'Run it and count the sides the robot drives.',
      'Going all the way round takes as many sides as the park has.',
      'Change “repeat 3 times” to “repeat 4 times”.',
    ],
    solution: [repeat(4, [move(550), turn(-90)])],
  },
  {
    id: 'loops-4',
    unit: 'loops',
    title: 'Where does the loop end?',
    kind: 'predict',
    story: 'Follow the loop in your head, one time round after another. Where does the robot stop?',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(300, 600),
      zone('a', 'A', 'plain', 'yellow', 220, 320, 160, 160),
      zone('b', 'B', 'plain', 'blue', 420, 320, 160, 160),
      zone('c', 'C', 'plain', 'green', 440, 520, 160, 160),
    ]),
    start: { xMm: 300, yMm: 600, headingDeg: 0 },
    blocks: BLOCKS,
    program: [repeat(3, [move(200), turn(90)])],
    goals: [{ kind: 'robot-in', zone: 'a' }],
    best: 3,
    hints: [
      'Each time round, the robot drives 200 mm and then turns right.',
      'Time 1 ends facing down, time 2 facing left. Where is it after time 3?',
      'Three sides of a square: right, down, left.',
    ],
    solution: [repeat(3, [move(200), turn(90)])],
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'a' },
  },
  {
    id: 'loops-5',
    unit: 'loops',
    title: 'Two blocks, one plan',
    kind: 'challenge',
    story:
      'Tonight the guard goes round the Red block, then round the Blue block, then parks in the garage. Going round a block and moving on is the same job twice.',
    goal: 'Go round both blocks past their flags and park in the garage, with as few blocks as you can.',
    scene: scene([
      depot(200, 200),
      zone('red-block', 'Red block', 'keep-out', 'red', 290, 290, 120, 120),
      zone('blue-block', 'Blue block', 'keep-out', 'blue', 690, 290, 120, 120),
      flag('flag-1', 'flag 1', 500, 500),
      flag('flag-2', 'flag 2', 900, 500),
      zone('garage', 'garage', 'goal', 'grey', 950, 120, 200, 160),
    ]),
    start: { xMm: 200, yMm: 200, headingDeg: 0 },
    blocks: BLOCKS,
    program: [],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'avoid', zone: 'red-block' },
      { kind: 'avoid', zone: 'blue-block' },
      { kind: 'robot-in', zone: 'garage' },
      LOOP,
    ],
    best: 5,
    hints: [
      'Going round one block is a loop: repeat 4 times, move 300 mm and turn left.',
      'Round a block, then move on 400 mm: you do that twice. A repeat block can go inside another one.',
      'repeat 2 times: (repeat 4 times: move 300 mm, turn left 90°), then move 400 mm.',
    ],
    solution: [repeat(2, [repeat(4, [move(300), turn(-90)]), move(400)])],
  },
  {
    id: 'loops-6',
    unit: 'loops',
    title: 'Round the hexagon',
    kind: 'challenge',
    story:
      'The new park is a hexagon: six sides the same, six turns the same. Drive round it past both flags and back to the start. How far must each turn be, if all six turns make one whole turn, 360°?',
    goal: 'Drive the six sides past both flags and back to the start, with a repeat block.',
    scene: scene([
      zone('start', 'start', 'start', 'grey', 430, 190, 140, 120),
      flag('flag-1', 'flag 1', 800, 423),
      flag('flag-2', 'flag 2', 500, 596),
    ]),
    start: { xMm: 500, yMm: 250, headingDeg: 0 },
    blocks: BLOCKS,
    program: [],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'robot-in', zone: 'start' },
      LOOP,
    ],
    best: 3,
    hints: [
      'Each side is 200 mm long, with a left turn after it.',
      'Six turns make one whole turn of 360°: each turn is 360 ÷ 6.',
      'repeat 6 times: move forward 200 mm, turn left 60°.',
    ],
    solution: [repeat(6, [move(200), turn(-60)])],
  },
  {
    id: 'loops-7',
    unit: 'loops',
    title: 'Draw a star',
    kind: 'challenge',
    story:
      'Four flags and the start make a star on the mat. A star is five straight lines and five sharp turns, all the same: a loop. Going round a star, the robot turns twice all the way round, 720° in all.',
    goal: 'Drive the star: past all four flags, and back to the start.',
    scene: scene([
      zone('start', 'start', 'start', 'grey', 390, 240, 120, 120),
      flag('flag-1', 'flag 1', 750, 300),
      flag('flag-2', 'flag 2', 507, 476),
      flag('flag-3', 'flag 3', 600, 191),
      flag('flag-4', 'flag 4', 693, 476),
    ]),
    start: { xMm: 450, yMm: 300, headingDeg: 0 },
    blocks: [offer(repeat(5)), offer(move(100)), offer(turn(90))],
    program: [],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'visit', zone: 'flag-4' },
      { kind: 'robot-in', zone: 'start' },
    ],
    best: 3,
    hints: [
      'Each side of the star is 300 mm long. Use Measure from one flag to the next to check.',
      'Five turns make 720°, so each turn is 720 ÷ 5 = 144°, to the left.',
      'repeat 5 times: move forward 300 mm, turn left 144°.',
    ],
    solution: [repeat(5, [move(300), turn(-144)])],
  },
  {
    id: 'loops-8',
    unit: 'loops',
    title: 'Fix the star',
    kind: 'fix',
    story:
      'This loop should drive the star of 2-7, but the robot drives a five-sided shape instead and misses three of the four flags. Five turns of 72° make 360°: once round. What does a star need?',
    goal: 'Fix the turn so the robot drives the star: past all four flags, and back to the start.',
    scene: scene([
      zone('start', 'start', 'start', 'grey', 390, 240, 120, 120),
      flag('flag-1', 'flag 1', 750, 300),
      flag('flag-2', 'flag 2', 507, 476),
      flag('flag-3', 'flag 3', 600, 191),
      flag('flag-4', 'flag 4', 693, 476),
    ]),
    start: { xMm: 450, yMm: 300, headingDeg: 0 },
    blocks: [offer(repeat(5)), offer(move(100)), offer(turn(90))],
    program: [repeat(5, [move(300), turn(-72)])],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'visit', zone: 'flag-4' },
      { kind: 'robot-in', zone: 'start' },
    ],
    best: 3,
    hints: [
      'Run it and watch: after five turns of 72°, the robot has turned all the way round once.',
      'Going round a star the robot turns all the way round twice: 720°. Five turns share it.',
      'Change “turn left 72°” to “turn left 144°”.',
    ],
    solution: [repeat(5, [move(300), turn(-144)])],
  },
  {
    id: 'loops-9',
    unit: 'loops',
    title: 'A square for real',
    kind: 'guide',
    story:
      'On the screen, four sides and four turns bring the robot back exactly where it started. On a real floor the wheels slip a little and each turn is a little off, and the four little errors add up. See how much.',
    goal: 'Drive 2-1’s square on the real robot, and see where it ends.',
    scene: scene([
      depot(300, 250),
      flag('flag-1', 'flag 1', 650, 250),
      flag('flag-2', 'flag 2', 650, 600),
      flag('flag-3', 'flag 3', 300, 600),
    ]),
    start: { xMm: 300, yMm: 250, headingDeg: 0 },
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
        text: 'Pass level 2-1, Round the block, on the screen.',
        link: { href: '/learn/loops-1', label: '2-1' },
      },
      {
        text: 'Find a clear, flat floor. The robot drives a square 350 mm on each side, turning left, so leave room on its left. Mark where it starts: a piece of tape at the front of each wheel.',
      },
      {
        text: 'On 2-1’s page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run.',
      },
      {
        text: 'Where does it end? Measure how far the wheels are from the tape, and look: does it point the same way as at the start?',
      },
      {
        text: 'On 2-1’s page, change the loop to repeat 8 times (twice round), press On the real robot again, and run it. Is it further off? Then try another floor, such as a carpet.',
      },
    ],
  },
  {
    id: 'loops-10',
    unit: 'loops',
    title: 'Bonus: Four flower beds',
    kind: 'challenge',
    story:
      'A harder one, for when the unit felt easy. Four flower beds grow in the town square, in a square of four. The gardener’s robot goes round each bed in turn, past the flag at its far corner, and comes back to the middle. Going round one bed is a loop. Going round all four is a loop of that loop.',
    goal: 'Go round all four flower beds past the four flags, and back to the start, with as few blocks as you can.',
    scene: scene([
      zone('start', 'start', 'start', 'grey', 540, 390, 120, 120),
      ...SQUARE_BEDS,
      flag('flag-1', 'flag 1', 850, 700),
      flag('flag-2', 'flag 2', 350, 700),
      flag('flag-3', 'flag 3', 350, 200),
      flag('flag-4', 'flag 4', 850, 200),
    ]),
    start: { xMm: 600, yMm: 450, headingDeg: 0 },
    blocks: BLOCKS,
    program: [],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'visit', zone: 'flag-4' },
      ...SQUARE_BEDS.map((bed): Goal => ({ kind: 'avoid', zone: bed.id })),
      { kind: 'robot-in', zone: 'start' },
      LOOP,
    ],
    best: 5,
    seconds: 60,
    hints: [
      'Round one bed: repeat 4 times: move 250 mm, turn left 90°. Run it: the robot is back in the middle, facing the way it started.',
      'Then turn left 90°, so the next square goes round the next bed. Put that loop and the turn inside another repeat block.',
      'repeat 4 times: (repeat 4 times: move 250 mm, turn left 90°), then turn left 90°.',
    ],
    solution: [repeat(4, [repeat(4, [move(250), turn(-90)]), turn(-90)])],
  },
  {
    id: 'loops-11',
    unit: 'loops',
    title: 'Bonus: Slalom',
    kind: 'challenge',
    story:
      'A harder one. Road works! Barriers stand in the street, from the bottom and from the top in turn, and the robot weaves between them to the finish: up a slant, down a slant, again and again. Level 1-10 had a zigzag too. This one is longer, and a loop can drive it.',
    goal: 'Weave between the barriers to the finish without touching one, with a repeat block.',
    scene: scene([
      depot(150, 300),
      ...BARRIERS,
      zone('finish', 'finish', 'goal', 'grey', 970, 220, 160, 160),
    ]),
    start: { xMm: 150, yMm: 300, headingDeg: 0 },
    blocks: BLOCKS,
    program: [],
    goals: [
      ...BARRIERS.map((barrier): Goal => ({ kind: 'avoid', zone: barrier.id })),
      { kind: 'robot-in', zone: 'finish' },
      LOOP,
    ],
    best: 6,
    hints: [
      'Each slant goes 150 mm along and 150 mm up or down: 212 mm long. Up a slant and down again is one time round the loop.',
      'Turn left 45° first, outside the loop. Inside it: move 212 mm, turn right 90°, move 212 mm, turn left 90°.',
      'turn left 45°, then repeat 3 times: move 212 mm, turn right 90°, move 212 mm, turn left 90°.',
    ],
    solution: [turn(-45), repeat(3, [move(212), turn(90), move(212), turn(-90)])],
  },
];

export const LOOPS: Unit = {
  id: 'loops',
  number: 2,
  title: 'Loops',
  about: 'Repeat moves instead of building them again: rounds, steps, and a loop in a loop.',
  levels,
};
