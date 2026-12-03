/**
 * Unit 7, The claw (ADR 0022): the course robot's claw on motor E, two fingers that close until
 * they hold what is between them (ADR 0020, 13d). Grab a parcel, carry it home and let it go; sort
 * a parcel by the card it stands on; and fix a program that lets go too soon. WRO RoboMission is
 * made of jobs like these.
 */
import { closeClaw, colourIs, ifElse, move, offer, openClaw, turn } from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Parcel } from '../scene';
import { depot, town as scene, zone } from './town';

/**
 * A parcel small enough for the claw (32 mm). After a 250 mm drive it is between the open
 * fingers, 80 mm ahead of the wheels, 4 mm short of the claw's back: driving into it would knock
 * it out of the fingers' reach (the simulation's parcel slides on after a push).
 */
const parcel = (colour: Parcel['colour'], label: string): Parcel => ({
  id: 'parcel',
  label,
  colour,
  xMm: 530,
  yMm: 450,
  sizeMm: 32,
  heightMm: 40,
  massG: 40,
});

const delivered = (house: string): Goal[] => [
  { kind: 'parcel-in', parcel: 'parcel', zone: house },
  { kind: 'carried', parcel: 'parcel' },
];

/** The sorting yard: the parcel on a card, the Blue house up and the Green house down. */
const yard = (card: 'blue' | 'green') =>
  scene(
    [
      depot(200, 450),
      zone('card', `${card === 'blue' ? 'Blue' : 'Green'} card`, 'plain', card, 440, 410, 120, 80),
      zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200),
      zone('green', 'Green house', 'goal', 'green', 350, 40, 200, 200),
    ],
    { parcels: [parcel('yellow', 'parcel')] },
  );

const CLAW = [offer(move(100)), offer(turn(90)), offer(closeClaw()), offer(openClaw())];

const levels: Level[] = [
  {
    id: 'claw-1',
    unit: 'claw',
    title: 'Grab it, take it home',
    kind: 'build',
    story:
      'A small blue parcel waits on the street. Drive up until it is between the claw’s fingers, close the claw, carry the parcel up to the Blue house, and open the claw to let it go.',
    goal: 'Carry the blue parcel into the Blue house with the claw, and let it go there.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200)],
      { parcels: [parcel('blue', 'blue parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW,
    blockScale: 0.7,
    program: [],
    goals: delivered('blue'),
    best: 5,
    hints: [
      'Drive 250 mm: the parcel is then between the claw’s open fingers. Drive further and the claw knocks it away.',
      '“motor E run until it stalls” closes the claw until it holds the parcel. “motor E run for 40 degrees” the other way opens it.',
      'move 250 mm, close the claw, turn left 90°, move 300 mm, open the claw.',
    ],
    solution: [move(250), closeClaw(), turn(-90), move(300), openClaw()],
  },
  {
    id: 'claw-2',
    unit: 'claw',
    title: 'Too soon',
    kind: 'fix',
    story:
      'This program grabs the parcel, but the parcel never reaches the Blue house. Watch the claw: when does it open?',
    goal: 'Fix the program so the parcel is let go in the Blue house.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200)],
      { parcels: [parcel('blue', 'blue parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW,
    blockScale: 0.7,
    program: [move(250), closeClaw(), openClaw(), turn(-90), move(300)],
    goals: delivered('blue'),
    best: 5,
    hints: [
      'The claw opens right after it closes, before the robot drives anywhere.',
      'Open the claw only when the parcel is in the house: at the end of the program.',
      'Move “open the claw” from the middle to the end.',
    ],
    solution: [move(250), closeClaw(), turn(-90), move(300), openClaw()],
  },
  {
    id: 'claw-3',
    unit: 'claw',
    title: 'Sort the parcel',
    kind: 'challenge',
    story:
      'The parcel stands on a card. A blue card means the Blue house, up the yard; any other colour, the Green house, down the yard. Grab the parcel, read the card, and take it to the right house.',
    goal: 'Take the parcel to the house of its card’s colour, and let it go there.',
    label: 'Blue card',
    scene: yard('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [...CLAW, offer(ifElse()), offer(colourIs('BLUE'))],
    blockScale: 0.7,
    program: [],
    goals: delivered('blue'),
    trials: [{ label: 'Green card', scene: yard('green'), goals: delivered('green') }],
    best: 9,
    hints: [
      'After a 250 mm drive the colour sensor is over the card, and the parcel between the fingers.',
      'Close the claw first, then decide with “if C sees blue”, then open the claw after either way.',
      'move 250 mm, close the claw, if C sees blue: turn left 90°, move 300 mm; else: turn right 90°, move 300 mm; then open the claw.',
    ],
    solution: [
      move(250),
      closeClaw(),
      ifElse(colourIs('BLUE'), [turn(-90), move(300)], [turn(90), move(300)]),
      openClaw(),
    ],
    blind: [move(250), closeClaw(), turn(-90), move(300), openClaw()],
  },
  {
    id: 'claw-4',
    unit: 'claw',
    title: 'Round the flowers, parcel in hand',
    kind: 'build',
    story:
      'The Blue house is on the other side of the flower bed. Grab the parcel, carry it round the flowers without driving over them, and let it go in the house.',
    goal: 'Carry the parcel round the flower bed into the Blue house, and let it go there.',
    scene: scene(
      [
        depot(200, 450),
        zone('flowers', 'flower bed', 'keep-out', 'red', 600, 330, 160, 240),
        zone('blue', 'Blue house', 'goal', 'blue', 800, 270, 200, 200),
      ],
      { parcels: [parcel('blue', 'blue parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW,
    blockScale: 0.7,
    program: [],
    goals: [...delivered('blue'), { kind: 'avoid', zone: 'flowers' }],
    best: 9,
    hints: [
      'Grab first: move 250 mm and close the claw. Then plan the way round on the grid.',
      'Up, across past the flowers, then down to the house: three turns.',
      'move 250 mm, close the claw, turn left 90°, move 250 mm, turn right 90°, move 450 mm, turn right 90°, move 250 mm, open the claw.',
    ],
    solution: [
      move(250),
      closeClaw(),
      turn(-90),
      move(250),
      turn(90),
      move(450),
      turn(90),
      move(250),
      openClaw(),
    ],
  },
];

export const CLAW_UNIT: Unit = {
  id: 'claw',
  number: 7,
  title: 'The claw',
  about: 'Grab a parcel, carry it, and put it down where it belongs.',
  levels,
};
