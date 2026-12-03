/**
 * Unit 6, Variables (ADR 0022): a name that holds a value. Remember the colour of a card after
 * the robot has driven away from it, and let a distance grow each time round a loop (a spiral).
 * WRO robots remember what they saw at the start (random colours) to decide later.
 */
import {
  changeVariable,
  colour,
  colourSeen,
  compare,
  ifElse,
  move,
  moveBy,
  offer,
  repeat,
  setNumber,
  setVariable,
  turn,
  variable,
} from '../blocks';
import type { Level, Unit } from '../level';
import { flag, town as scene, zone } from './town';

/** The card the robot starts on, a long street, and the two houses at its far end. */
const remember = (card: 'blue' | 'green') =>
  scene([
    zone('card', `${card === 'blue' ? 'Blue' : 'Green'} card`, 'plain', card, 180, 410, 100, 100),
    zone('blue', 'Blue house', 'goal', 'blue', 600, 650, 200, 200),
    zone('green', 'Green house', 'goal', 'green', 600, 50, 200, 200),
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
];

export const VARIABLES: Unit = {
  id: 'variables',
  number: 6,
  title: 'Variables',
  about: 'Give a value a name: remember what the robot saw, and let a number grow.',
  levels,
};
