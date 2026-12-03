/**
 * Unit 6, Variables (ADR 0022): a name that holds a value. Remember the colour of a card after
 * the robot has driven away from it, and let a distance grow each time round a loop (a spiral).
 * WRO robots remember what they saw at the start (random colours) to decide later.
 */
import {
  changeVariable,
  colour,
  colourIs,
  colourSeen,
  compare,
  ifElse,
  move,
  moveBy,
  moveUntil,
  number,
  offer,
  repeat,
  repeatUntil,
  setNumber,
  setVariable,
  turn,
  variable,
} from '../blocks';
import type { Level, Unit } from '../level';
import type { Road } from '../scene';
import { flag, town as scene, zone } from './town';

/** Three places along the street, each with a blue card or nothing, and the two houses. */
const countStreet = (cards: readonly [boolean, boolean, boolean]) =>
  scene([
    zone('start', 'start', 'start', 'grey', 60, 380, 180, 140),
    ...cards.flatMap((blue, index) =>
      blue
        ? [zone(`card-${index + 1}`, 'Blue card', 'plain', 'blue', 284 + 150 * index, 410, 80, 80)]
        : [],
    ),
    zone('blue', 'Blue house', 'goal', 'blue', 500, 650, 200, 200),
    zone('green', 'Green house', 'goal', 'green', 500, 50, 200, 200),
  ]);

/** The card the robot starts on, a long street, and the two houses at its far end. */
const remember = (card: 'blue' | 'green') =>
  scene([
    zone('card', `${card === 'blue' ? 'Blue' : 'Green'} card`, 'plain', card, 180, 410, 100, 100),
    zone('blue', 'Blue house', 'goal', 'blue', 600, 650, 200, 200),
    zone('green', 'Green house', 'goal', 'green', 600, 50, 200, 200),
  ]);

/** Black lines across the street at `xs`, and the bakery just past the third. */
function lineStreet(xs: readonly [number, number, number, number]) {
  const across = (x: number): Road => ({
    points: [
      [x, 300],
      [x, 600],
    ],
    widthMm: 20,
  });
  const third = xs[2];
  return scene(
    [
      zone('start', 'start', 'start', 'grey', 60, 380, 180, 140),
      zone('bakery-picture', 'Bakery', 'plain', 'yellow', third + 40, 620, 160, 140),
      {
        ...zone('bakery', 'just past the third line', 'goal', 'grey', third, 0, 100, 900),
        hidden: true,
      },
    ],
    { grid: false, roads: xs.map(across) },
  );
}

/** Two cards along the street, the first for this robot, and the two houses at the end. */
const twoCards = (first: 'blue' | 'green', second: 'blue' | 'green') =>
  scene([
    zone('start', 'start', 'start', 'grey', 40, 380, 180, 140),
    zone('card-1', `${first === 'blue' ? 'Blue' : 'Green'} card`, 'plain', first, 280, 410, 80, 80),
    zone(
      'card-2',
      `${second === 'blue' ? 'Blue' : 'Green'} card`,
      'plain',
      second,
      580,
      410,
      80,
      80,
    ),
    zone('blue', 'Blue house', 'goal', 'blue', 800, 650, 200, 200),
    zone('green', 'Green house', 'goal', 'green', 800, 50, 200, 200),
  ]);

const levels: Level[] = [
  {
    id: 'variables-1',
    unit: 'variables',
    title: 'Remember the card',
    kind: 'build',
    story:
      'The robot starts on a card. The houses are far away, at the end of the street: by then the robot cannot see the card any more. A variable can remember its colour.',
    goal: 'Remember the card’s colour, drive 500 mm, then go to the house of that colour.',
    label: 'Blue card',
    scene: remember('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    variables: ['card'],
    blockScale: 0.75,
    blocks: [
      offer(setVariable('card')),
      offer(colourSeen()),
      offer(move(100)),
      offer(turn(90)),
      offer(ifElse()),
      offer(compare()),
      offer(variable('card')),
      offer(colour('BLUE')),
    ],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'blue' }],
    trials: [
      {
        label: 'Green card',
        scene: remember('green'),
        goals: [{ kind: 'robot-in', zone: 'green' }],
      },
    ],
    best: 11,
    hints: [
      'At the end of the street the sensor sees only the white mat. Look at the card at the start, before the robot moves.',
      '“set card to (colour sensor C colour)” first. At the end, ask: is card = blue?',
      'set card to C’s colour, move 500 mm, then if card = blue: turn left 90°, move 300 mm; else: turn right 90°, move 300 mm.',
    ],
    solution: [
      setVariable('card', colourSeen()),
      move(500),
      ifElse(
        compare(variable('card'), colour('BLUE')),
        [turn(-90), move(300)],
        [turn(90), move(300)],
      ),
    ],
    blind: [move(500), turn(-90), move(300)],
  },
  {
    id: 'variables-2',
    unit: 'variables',
    title: 'The spiral',
    kind: 'build',
    story:
      'The guard’s round grows: each side is 100 mm longer than the one before. A variable, “side”, holds how long the next side is, and the loop makes it longer each time round.',
    goal: 'Drive the spiral past the three flags into the house, with “change side by 100”.',
    scene: scene([
      zone('start', 'start', 'start', 'grey', 440, 410, 120, 80),
      flag('flag-1', 'flag 1', 600, 650),
      flag('flag-2', 'flag 2', 300, 650),
      flag('flag-3', 'flag 3', 300, 250),
      zone('house', 'Yellow house', 'goal', 'yellow', 700, 150, 200, 200),
    ]),
    start: { xMm: 500, yMm: 450, headingDeg: 0 },
    variables: ['side'],
    blockScale: 0.8,
    blocks: [
      offer(setNumber('side', 100)),
      offer(repeat(5)),
      offer(moveBy(variable('side'))),
      offer(turn(90)),
      offer(changeVariable('side', 100)),
      offer(variable('side')),
    ],
    program: [],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'robot-in', zone: 'house' },
      { kind: 'uses', block: 'math_change', name: 'change side by' },
    ],
    best: 6,
    hints: [
      'The sides are 100, 200, 300, 400 and 500 mm long, with a left turn after each.',
      'Start with side = 100. Each time round: move “side” mm, turn left, then make side 100 longer.',
      'set side to 100, then repeat 5 times: move forward for (side) mm, turn left 90°, change side by 100.',
    ],
    solution: [
      setNumber('side', 100),
      repeat(5, [moveBy(variable('side')), turn(-90), changeVariable('side', 100)]),
    ],
  },
  {
    id: 'variables-3',
    unit: 'variables',
    title: 'Count the blue cards',
    kind: 'challenge',
    story:
      'Three places on the street may have a blue card, or nothing. Count the blue cards on the way. Two or more: the parcel goes up to the Blue house. Fewer: down to the Green house. WRO mats hide things like this, and a robot that counts wins.',
    goal: 'Count the blue cards, then go up if there are two or more, down if not.',
    label: 'Two blue cards',
    scene: countStreet([true, false, true]),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    variables: ['count'],
    blockScale: 0.75,
    blocks: [
      offer(setNumber('count', 0)),
      offer(repeat(3)),
      offer(move(150)),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(changeVariable('count', 1)),
      offer(compare(undefined, undefined, 'GT')),
      offer(variable('count')),
      offer(number(1)),
      offer(turn(90)),
    ],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'blue' }],
    trials: [
      {
        label: 'One blue card',
        scene: countStreet([false, true, false]),
        goals: [{ kind: 'robot-in', zone: 'green' }],
      },
      {
        label: 'Three blue cards',
        scene: countStreet([true, true, true]),
        goals: [{ kind: 'robot-in', zone: 'blue' }],
      },
    ],
    best: 14,
    hints: [
      'Start with count = 0. Three times: drive 150 mm to the next place, and if C sees blue, add 1 to count.',
      'After the loop, ask “count > 1”: that is two or more.',
      'set count to 0; repeat 3 times: move 150 mm, if C sees blue: change count by 1. Then if count > 1: turn left 90°, move 300 mm; else: turn right 90°, move 300 mm.',
    ],
    solution: [
      setNumber('count', 0),
      repeat(3, [move(150), ifElse(colourIs('BLUE'), [changeVariable('count', 1)])]),
      ifElse(
        compare(variable('count'), number(1), 'GT'),
        [turn(-90), move(300)],
        [turn(90), move(300)],
      ),
    ],
    blind: [move(450), turn(-90), move(300)],
  },
  {
    id: 'variables-4',
    unit: 'variables',
    title: 'How far does it go?',
    kind: 'predict',
    story:
      'Read it carefully: “side” starts at 100, and the loop makes it 100 longer each time round. The robot drives straight on.',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      zone('start', 'start', 'start', 'grey', 120, 380, 160, 140),
      zone('a', 'A', 'plain', 'yellow', 420, 370, 160, 160),
      zone('b', 'B', 'plain', 'blue', 720, 370, 160, 160),
      zone('c', 'C', 'plain', 'green', 970, 370, 160, 160),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    variables: ['side'],
    blocks: [
      offer(setNumber('side', 100)),
      offer(repeat(3)),
      offer(moveBy(variable('side'))),
      offer(changeVariable('side', 100)),
    ],
    program: [
      setNumber('side', 100),
      repeat(3, [moveBy(variable('side')), changeVariable('side', 100)]),
    ],
    goals: [{ kind: 'robot-in', zone: 'b' }],
    best: 5,
    hints: [
      'Time 1 the robot drives 100 mm, then side becomes 200.',
      'Time 2: 200 mm. Time 3: 300 mm. Add them up.',
      '100 + 200 + 300 = 600 mm from the start.',
    ],
    solution: [
      setNumber('side', 100),
      repeat(3, [moveBy(variable('side')), changeVariable('side', 100)]),
    ],
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'b' },
  },
  {
    id: 'variables-5',
    unit: 'variables',
    title: 'The third line',
    kind: 'build',
    story:
      'The bakery is just past the third black line across the street, and the lines are not always in the same places. Measuring does not work here: count the lines instead. A variable, “lines”, counts them.',
    goal: 'Stop just past the third line, wherever the lines are.',
    label: 'Lines close together',
    scene: lineStreet([400, 520, 640, 900]),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    variables: ['lines'],
    blockScale: 0.7,
    blocks: [
      offer(setNumber('lines', 0)),
      offer(repeatUntil()),
      offer(compare(variable('lines'), number(3))),
      offer(variable('lines')),
      offer(moveUntil('LINE')),
      offer(changeVariable('lines', 1)),
      offer(move(40)),
    ],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'bakery' }],
    trials: [
      {
        label: 'Lines far apart',
        scene: lineStreet([450, 680, 900, 1050]),
        goals: [{ kind: 'robot-in', zone: 'bakery' }],
      },
    ],
    best: 8,
    hints: [
      'Each time round: drive until the sensor sees a line, count it, and drive a little on, off the line, so the next look does not see the same line again.',
      'Start with lines = 0. The loop stops when lines = 3.',
      'set lines to 0, then repeat until lines = 3: move forward until C sees the line, change lines by 1, move forward 40 mm.',
    ],
    solution: [
      setNumber('lines', 0),
      repeatUntil(compare(variable('lines'), number(3)), [
        moveUntil('LINE'),
        changeVariable('lines', 1),
        move(40),
      ]),
    ],
    blind: [move(530)],
  },
  {
    id: 'variables-6',
    unit: 'variables',
    title: 'Counted wrong',
    kind: 'fix',
    story:
      'This program should stop just past the third line, like “The third line”. It stops past the second. Every line is counted: so where does the counting start?',
    goal: 'Fix the program so the robot stops just past the third line, wherever the lines are.',
    label: 'Lines close together',
    scene: lineStreet([400, 520, 640, 900]),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    variables: ['lines'],
    blockScale: 0.7,
    blocks: [
      offer(setNumber('lines', 0)),
      offer(repeatUntil()),
      offer(compare(variable('lines'), number(3))),
      offer(variable('lines')),
      offer(moveUntil('LINE')),
      offer(changeVariable('lines', 1)),
      offer(move(40)),
    ],
    program: [
      setNumber('lines', 1),
      repeatUntil(compare(variable('lines'), number(3)), [
        moveUntil('LINE'),
        changeVariable('lines', 1),
        move(40),
      ]),
    ],
    goals: [{ kind: 'robot-in', zone: 'bakery' }],
    trials: [
      {
        label: 'Lines far apart',
        scene: lineStreet([450, 680, 900, 1050]),
        goals: [{ kind: 'robot-in', zone: 'bakery' }],
      },
    ],
    best: 8,
    hints: [
      'Before the robot has seen any line, how many lines has it counted?',
      'The loop ends when “lines” is 3. Starting at 1, it needs only two more lines.',
      'Change “set lines to 1” to “set lines to 0”.',
    ],
    solution: [
      setNumber('lines', 0),
      repeatUntil(compare(variable('lines'), number(3)), [
        moveUntil('LINE'),
        changeVariable('lines', 1),
        move(40),
      ]),
    ],
    blind: [move(530)],
  },
  {
    id: 'variables-7',
    unit: 'variables',
    title: 'The first card',
    kind: 'challenge',
    story:
      'Two cards lie on the street. The FIRST one says which house the parcel goes to; the second is for another robot. By the end of the street the robot has seen both, so it has to remember the first one, and only the first.',
    goal: 'Go to the house of the first card’s colour, whatever the second card says.',
    label: 'Blue, then green',
    scene: twoCards('blue', 'green'),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    variables: ['first'],
    blockScale: 0.7,
    blocks: [
      offer(setVariable('first')),
      offer(colourSeen()),
      offer(move(100)),
      offer(turn(90)),
      offer(ifElse()),
      offer(compare()),
      offer(variable('first')),
      offer(colour('BLUE')),
    ],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'blue' }],
    trials: [
      {
        label: 'Green, then blue',
        scene: twoCards('green', 'blue'),
        goals: [{ kind: 'robot-in', zone: 'green' }],
      },
    ],
    best: 12,
    hints: [
      'Drive 150 mm: the colour sensor is over the first card. Remember its colour there, before driving on.',
      'The robot drives over the second card too, but “first” does not change unless a block sets it again.',
      'move 150 mm, set first to C’s colour, move 600 mm, then if first = blue: turn left 90°, move 300 mm; else: turn right 90°, move 300 mm.',
    ],
    solution: [
      move(150),
      setVariable('first', colourSeen()),
      move(600),
      ifElse(
        compare(variable('first'), colour('BLUE')),
        [turn(-90), move(300)],
        [turn(90), move(300)],
      ),
    ],
    blind: [move(750), turn(-90), move(300)],
  },
];

export const VARIABLES: Unit = {
  id: 'variables',
  number: 6,
  title: 'Variables',
  about: 'Give a value a name: remember what the robot saw, count, and let a number grow.',
  levels,
};
