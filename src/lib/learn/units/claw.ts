/**
 * Unit 7, The claw (ADR 0022): the course robot's claw on motor E, two fingers that close until
 * they hold what is between them (ADR 0020, 13d). Grab a parcel, carry it home and let it go; sort
 * a parcel by the card it stands on; and fix a program that lets go too soon. WRO RoboMission is
 * made of jobs like these.
 */
import {
  call,
  clawTo,
  clawZero,
  closeClaw,
  colourIs,
  define,
  ifElse,
  move,
  offer,
  openClaw,
  repeat,
  turn,
} from '../blocks';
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

/**
 * A parcel for the claw on the street at `x`, 82 mm ahead of the wheels when the robot stops 82 mm
 * short of it. With the SPIKE Prime set's L-shaped fingers (measured in the simulation on 7-1's
 * parcel, 2026-12-18) the claw grips a parcel that is 78 to 98 mm ahead when the robot stops; from
 * 100 mm the closing fingers mostly push it away, and the claw's back meets it at 82 to 83 mm (at
 * 82 mm it nudges the parcel 1.4 mm, well inside the grip). The first fingers gripped only 76 to
 * 86 mm ahead, and at 80 mm their claw's back pushed the second and third parcels out of reach.
 */
const streetParcel = (index: number, x: number): Parcel => ({
  id: `parcel-${index}`,
  label: `parcel ${index}`,
  colour: 'yellow',
  xMm: x,
  yMm: 450,
  sizeMm: 32,
  heightMm: 40,
  massG: 40,
});

/** Three parcels 200 mm apart along the street, and the warehouse's three bays above them. */
const threeParcels = () =>
  scene(
    [
      depot(200, 450),
      ...[1, 2, 3].map((index) =>
        zone(`bay-${index}`, `bay ${index}`, 'goal', 'blue', 160 + 200 * index, 640, 180, 240),
      ),
    ],
    { grid: false, parcels: [1, 2, 3].map((index) => streetParcel(index, 332 + 200 * index)) },
  );

const THREE_GOALS: Goal[] = [1, 2, 3].flatMap((index) => [
  { kind: 'parcel-in', parcel: `parcel-${index}`, zone: `bay-${index}` } as const,
  { kind: 'carried', parcel: `parcel-${index}` } as const,
]);

/**
 * Take the parcel between the fingers up to the bay above, let it go, and come back. The claw
 * opens by going back to position 0, where it was at the start: it closes until it holds, which is
 * a little different each time, so opening it by a fixed amount (“run for 40°”) left the fingers
 * too close together by the third parcel, and they knocked it away.
 */
const DELIVER_UP = [closeClaw(), turn(-90), move(250), clawTo(0), move(250, 'BACKWARD'), turn(90)];

// --- Bonus: two parcels, two houses -------------------------------------------------------------

type Card = 'blue' | 'green';
const CARD_WORD = { blue: 'Blue', green: 'Green' } as const;
const pair = (first: Card, second: Card) => `${CARD_WORD[first]}, then ${second}`;

/**
 * Two parcels 200 mm apart on the street, each on a card that the colour sensor is over when the
 * parcel is between the fingers (as in the sorting yard), the Blue house up the mat and the Green
 * house down it, each wide enough for both parcels.
 */
const twoParcels = (cards: readonly [Card, Card]) =>
  scene(
    [
      depot(200, 450),
      ...cards.map((card, index) =>
        zone(
          `card-${index + 1}`,
          `${CARD_WORD[card]} card ${index + 1}`,
          'plain',
          card,
          442 + 200 * index,
          410,
          120,
          80,
        ),
      ),
      zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 400, 200),
      zone('green', 'Green house', 'goal', 'green', 350, 40, 400, 200),
    ],
    { grid: false, parcels: [1, 2].map((index) => streetParcel(index, 332 + 200 * index)) },
  );

const twoGoals = (cards: readonly [Card, Card]): Goal[] => [
  ...cards.flatMap((card, index): Goal[] => [
    { kind: 'parcel-in', parcel: `parcel-${index + 1}`, zone: card },
    { kind: 'carried', parcel: `parcel-${index + 1}` },
  ]),
  { kind: 'uses', block: 'mp_func_call', name: 'deliver' },
];

/** Take the parcel between the fingers up (or down) to its house, let it go, and come back. */
const upAndBack = (way: 'up' | 'down') => {
  const there = way === 'up' ? -90 : 90;
  return [turn(there), move(250), clawTo(0), move(250, 'BACKWARD'), turn(-there)];
};

/** Close on the parcel, read its card, and take it to its house. */
const SORT_DELIVER = [closeClaw(), ifElse(colourIs('BLUE'), upAndBack('up'), upAndBack('down'))];

// --- Bonus: round the pond, onto the X ----------------------------------------------------------

/** The pond in the street, the X beyond it (where the parcel goes), and the depot to come back to. */
const pondScene = () =>
  scene(
    [
      depot(200, 450),
      zone('pond', 'pond', 'keep-out', 'blue', 620, 360, 180, 180),
      zone('x', 'X', 'goal', 'yellow', 877, 610, 40, 40),
    ],
    { parcels: [parcel('blue', 'blue parcel')] },
  );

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
      'Move the block that opens the claw (“motor E run … for 40 degrees”) from the middle to the end.',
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
    par: true,
    hints: [
      'After a 250 mm drive the colour sensor is over the card, and the parcel between the fingers.',
      'Close the claw first, then decide with “if D sees blue”, then open the claw after either way.',
      'move 250 mm, close the claw, if D sees blue: turn left 90°, move 300 mm; else: turn right 90°, move 300 mm; then open the claw.',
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
  {
    id: 'claw-5',
    unit: 'claw',
    title: 'Three parcels, one job',
    kind: 'challenge',
    story:
      'Three parcels stand along the street, 200 mm apart, and each goes up into the warehouse bay above it. Taking one up is the same job each time: build it once in “define deliver”, and let a loop do it three times. The job must leave the claw just as open as it found it, ready for the next parcel.',
    goal: 'Carry each parcel up into the bay above it, with “deliver” inside a repeat block.',
    scene: threeParcels(),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(clawTo(0)),
      offer(clawZero()),
      offer(repeat(3)),
      offer(call('deliver')),
    ],
    blockScale: 0.7,
    program: [],
    defines: [define('deliver')],
    goals: [...THREE_GOALS, { kind: 'uses', block: 'mp_func_call', name: 'deliver' } as const],
    best: 12,
    par: true,
    hints: [
      'From the start, 250 mm brings the first parcel between the fingers; each next parcel is 200 mm further on.',
      'The claw closes until it holds, a little differently each time. To open it just as wide every time, send it back to a place: first “set motor E position to 0” at the start, then “motor E go to position 0” to let go.',
      'Program: set motor E position to 0, move 250 mm, then repeat 3 times: deliver, move 200 mm. deliver: close the claw, turn left 90°, move 250 mm, motor E go to position 0, move backward 250 mm, turn right 90°.',
    ],
    solution: [clawZero(), move(250), repeat(3, [call('deliver'), move(200)])],
    solutionDefines: [define('deliver', DELIVER_UP)],
  },
  {
    id: 'claw-7',
    unit: 'claw',
    title: 'Forgot to let go',
    kind: 'fix',
    story:
      'The robot carries the blue parcel to the Blue house, and then it comes back with it. Someone forgot a block. A parcel is delivered only when the claw lets go of it in the house.',
    goal: 'Fix the program so the parcel stays in the Blue house.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200)],
      { parcels: [parcel('blue', 'blue parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW,
    program: [move(250), closeClaw(), turn(-90), move(300), move(300, 'BACKWARD')],
    goals: delivered('blue'),
    best: 6,
    par: true,
    hints: [
      'Run it: where is the parcel at the end?',
      'Between driving up and driving back, the claw must open.',
      'Put the block that opens the claw (“motor E run … for 40 degrees”) after “move forward for 300 mm” and before “move backward for 300 mm”.',
    ],
    solution: [move(250), closeClaw(), turn(-90), move(300), openClaw(), move(300, 'BACKWARD')],
  },
  {
    id: 'claw-8',
    unit: 'claw',
    title: 'Right on the spot',
    kind: 'challenge',
    story:
      'At WRO a piece often has to go exactly on a small mark, not just somewhere in a big area. The parcel goes on the yellow X, along the street. It is not at a round distance: measure it.',
    goal: 'Put the parcel down on the X, and leave it there.',
    scene: scene([depot(200, 450), zone('x', 'X', 'goal', 'yellow', 730, 420, 60, 60)], {
      parcels: [{ ...parcel('blue', 'blue parcel'), xMm: 532 }],
    }),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW,
    program: [],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel', zone: 'x' },
      { kind: 'carried', parcel: 'parcel' },
    ],
    best: 5,
    par: true,
    hints: [
      'Grab the parcel first: 250 mm brings it between the fingers.',
      'Press Measure, tap the parcel, then the X: that is how far to carry it.',
      'move 250 mm, close the claw, move 228 mm, open the claw, move backward 150 mm.',
    ],
    solution: [move(250), closeClaw(), move(228), openClaw(), move(150, 'BACKWARD')],
  },
  {
    id: 'claw-9',
    unit: 'claw',
    title: 'Where will it go?',
    kind: 'predict',
    story:
      'The parcel stands on a blue card, and a blue card means the Blue house, up the yard. But a robot does what its program says, not what the card says. Read the program: which way does it turn with the parcel?',
    goal: 'Choose where the robot will stop with the parcel, then run the program to see.',
    scene: yard('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW,
    blockScale: 0.7,
    program: [move(250), closeClaw(), turn(90), move(300), openClaw()],
    goals: [{ kind: 'robot-in', zone: 'green' }],
    best: 5,
    hints: [
      'The robot faces along the street, to the right. From there, a right turn points it down the mat, a left turn up.',
      'After it closes the claw, the program says “turn right 90°”.',
      'Down, into the Green house: the card does not change what the program does.',
    ],
    solution: [move(250), closeClaw(), turn(90), move(300), openClaw()],
    prediction: {
      question: 'Where will the robot stop with the parcel?',
      choices: ['blue', 'green', 'card'],
      answer: 'green',
    },
  },
  {
    id: 'claw-10',
    unit: 'claw',
    title: 'Fetch!',
    kind: 'build',
    story:
      'Like a dog fetching a stick! Drive out to the parcel and take it in the claw. Then drive backward all the way home to the depot, and let the parcel go there.',
    goal: 'Bring the parcel back into the depot with the claw, and let it go there.',
    scene: scene([depot(200, 450)], { parcels: [parcel('yellow', 'parcel')] }),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW,
    blockScale: 0.7,
    program: [],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel', zone: 'depot' },
      { kind: 'carried', parcel: 'parcel' },
    ],
    best: 4,
    hints: [
      'Out: 250 mm takes the parcel between the claw’s fingers. Close the claw.',
      'Back: set a move block to backward, and drive the same 250 mm with the parcel in the claw. Then open the claw.',
      'move 250 mm, close the claw, move backward 250 mm, open the claw.',
    ],
    solution: [move(250), closeClaw(), move(250, 'BACKWARD'), openClaw()],
  },
  {
    id: 'claw-6',
    unit: 'claw',
    title: 'A real parcel',
    kind: 'guide',
    story:
      'On the screen the parcel is a perfect box. A real one can be any light box about 32 mm wide: LEGO bricks work. Try level 7-1 with the real claw.',
    goal: 'Grab, carry and let go of a real parcel with 7-1’s program.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200)],
      {
        parcels: [parcel('blue', 'blue parcel')],
      },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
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
        text: 'Pass level 7-1, Grab it, take it home, on the screen.',
        link: { href: '/learn/claw-1', label: '7-1' },
      },
      {
        text: 'Make a parcel about 32 mm wide and 40 mm tall: two 2 × 4 LEGO bricks side by side, four layers high, work. Turn each layer a quarter turn from the one below, so that they hold together.',
      },
      {
        text: 'On 7-1’s page, open Set it up for real: put the parcel and the Blue house where it says, and the robot down where it says.',
      },
      {
        text: 'Open the claw wide by hand: a closed claw cannot take the parcel. Then, on 7-1’s page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run.',
      },
      {
        text: 'Does the claw close on the parcel and carry it? If it pushes the parcel away, check that the parcel is where the list says (its middle 530 mm across, 450 mm up), and put the robot down facing straight along the mat.',
      },
    ],
  },
  {
    id: 'claw-11',
    unit: 'claw',
    title: 'Bonus: Two parcels, two houses',
    kind: 'challenge',
    story:
      'A harder job for when the unit felt easy. Two parcels stand on the street, 200 mm apart, each on a card, and the cards change from day to day. A blue card’s parcel goes up to the Blue house, a green card’s down to the Green house. Sorting a parcel is the same job twice: build it once, in “define deliver”, and leave the claw as open as it found it, ready for the next parcel.',
    goal: 'Take each parcel to the house of its card’s colour, with your own “deliver” block.',
    label: pair('blue', 'green'),
    scene: twoParcels(['blue', 'green']),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(clawTo(0)),
      offer(clawZero()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(repeat(2)),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: [],
    defines: [define('deliver')],
    goals: twoGoals(['blue', 'green']),
    trials: (
      [
        ['green', 'blue'],
        ['green', 'green'],
      ] as const
    ).map((cards) => ({
      label: pair(cards[0], cards[1]),
      scene: twoParcels(cards),
      goals: twoGoals(cards),
    })),
    best: 19,
    par: true,
    hints: [
      'From the start, 250 mm brings the first parcel between the fingers, with the colour sensor over its card; the second parcel is 200 mm further on.',
      '“deliver” closes the claw, then asks “if D sees blue”: up, let go, back down and face along the street again; else the same, down. Let go with “motor E go to position 0”, after “set motor E position to 0” at the very start, so the claw opens just as wide each time.',
      'Program: set motor E position to 0, move 250 mm, deliver, move 200 mm, deliver. deliver: close the claw, then if D sees blue: turn left 90°, move 250 mm, motor E go to position 0, move backward 250 mm, turn right 90°; else: the same with right and left swapped.',
    ],
    solution: [clawZero(), move(250), call('deliver'), move(200), call('deliver')],
    solutionDefines: [define('deliver', SORT_DELIVER)],
    // The first version's up and down, without looking at the cards ("deliver", left empty, is
    // called only to count as used).
    blind: [
      call('deliver'),
      clawZero(),
      move(250),
      closeClaw(),
      ...upAndBack('up'),
      move(200),
      closeClaw(),
      ...upAndBack('down'),
    ],
  },
  {
    id: 'claw-12',
    unit: 'claw',
    title: 'Bonus: Round the pond, onto the X',
    kind: 'challenge',
    story:
      'The parcel has to go on a small yellow X on the far side of the pond, and then the robot goes home to the depot. The pond is in the way both there and back, and the X is not at a round distance from anything: measure it.',
    goal: 'Carry the parcel round the pond, put it down on the X, and drive back into the depot.',
    scene: pondScene(),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW,
    blockScale: 0.7,
    program: [],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel', zone: 'x' },
      { kind: 'carried', parcel: 'parcel' },
      { kind: 'avoid', zone: 'pond' },
      { kind: 'robot-in', zone: 'depot' },
    ],
    best: 12,
    hints: [
      'Grab the parcel first: 250 mm brings it between the fingers. Then go up, and along above the pond, so the parcel ends right on the X.',
      'Press Measure: how far up is the X from the street, and how far along is it from the parcel? Carried in the claw, the parcel stays the same distance ahead of the wheels.',
      'move 250 mm, close the claw, turn left 90°, move 180 mm, turn right 90°, move 365 mm, open the claw, move backward 365 mm, turn right 90°, move 180 mm, turn right 90°, move 250 mm.',
    ],
    solution: [
      move(250),
      closeClaw(),
      turn(-90),
      move(180),
      turn(90),
      move(365),
      openClaw(),
      move(365, 'BACKWARD'),
      turn(90),
      move(180),
      turn(90),
      move(250),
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
