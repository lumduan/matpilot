/**
 * Unit 3, Sensors and decisions (ADR 0022): the course robot's colour sensors (D on the left, C
 * on the right, 24 mm ahead of the wheels, looking down). Drive until a colour, choose with
 * "if … else …", repeat until something is seen, fix a question that asks the wrong colour, and
 * read a decision before it runs. The two bonus levels, harder, choose among three colours and
 * turn left or right at signs, with an "if" inside an "else".
 *
 * Each level but the predict and guide levels has two or more versions of its mat, as a WRO mat
 * changes from run to run: the line elsewhere, the card another colour. A program that guesses
 * passes one and fails another; one that looks passes them all.
 */
import { colourIs, ifElse, move, moveUntil, offer, repeatUntil, turn } from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Zone } from '../scene';
import { depot, town as scene, zone } from './town';

const uses = (block: string, name: string): Goal => ({ kind: 'uses', block, name });

/** A red line across the robot's way at `x`, and the place just before it to stop in. */
const redLine = (x: number): Zone[] => [
  zone('red-line', 'red line', 'plain', 'red', x, 250, 30, 400),
  { ...zone('at-line', 'red line', 'goal', 'grey', x - 70, 0, 110, 900), hidden: true },
];

/** Two red lines across the robot's way, and the place just before the second to stop in. */
const twoRedLines = (first: number, second: number): Zone[] => [
  zone('red-line-1', 'first red line', 'plain', 'red', first, 250, 30, 400),
  zone('red-line-2', 'second red line', 'plain', 'red', second, 250, 30, 400),
  { ...zone('at-line', 'second red line', 'goal', 'grey', second - 70, 0, 110, 900), hidden: true },
];

/** A yellow line across the robot's way at `x`, and the place just before it to stop in. */
const yellowLine = (x: number): Zone[] => [
  zone('yellow-line', 'yellow line', 'plain', 'yellow', x, 250, 30, 400),
  { ...zone('at-line', 'yellow line', 'goal', 'grey', x - 70, 0, 110, 900), hidden: true },
];

/** The crossroads of the card levels: a card to read, the Blue house up and the Green one down. */
const crossroads = (card: 'blue' | 'green' | 'yellow') =>
  scene([
    depot(200, 450),
    zone(
      'card',
      `${card[0]!.toUpperCase()}${card.slice(1)} card`,
      'plain',
      card,
      400,
      400,
      100,
      100,
    ),
    zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200),
    zone('green', 'Green house', 'goal', 'green', 350, 50, 200, 200),
  ]);

/** The signs street: blue cards say "turn left here", a red line says "stop". */
const signs = (two: boolean) =>
  scene([
    depot(200, 200),
    zone('sign-1', 'blue sign', 'plain', 'blue', 560, 160, 80, 80),
    ...(two
      ? [
          zone('sign-2', 'blue sign', 'plain', 'blue', 480, 500, 80, 80),
          zone('stop', 'red line', 'plain', 'red', 240, 350, 30, 250),
          { ...zone('at-stop', 'red line', 'goal', 'grey', 200, 400, 140, 160), hidden: true },
        ]
      : [
          zone('stop', 'red line', 'plain', 'red', 400, 700, 300, 30),
          { ...zone('at-stop', 'red line', 'goal', 'grey', 460, 620, 160, 140), hidden: true },
        ]),
  ]);

/**
 * A red card on the right of the robot's way at `x`, centred under sensor C (y 434): only C
 * passes over it, 16 mm inside each of its edges; D (y 466) passes 16 mm above it.
 */
const rightCard = (x: number): Zone[] => [
  zone('card', 'red card', 'plain', 'red', x, 418, 60, 32),
  { ...zone('at-card', 'red card', 'goal', 'grey', x - 70, 0, 110, 900), hidden: true },
];

const CARD_BLOCKS = [offer(move(100)), offer(turn(90)), offer(ifElse()), offer(colourIs('BLUE'))];

/** The crossroads with three ways: the Blue house up, the Green one down, the Yellow one ahead. */
const threeWays = (card: 'blue' | 'green' | 'yellow') =>
  scene([
    ...crossroads(card).zones,
    zone('yellow', 'Yellow house', 'goal', 'yellow', 750, 350, 200, 200),
  ]);
const threeWaysGoals = (card: 'blue' | 'green' | 'yellow'): Goal[] => [
  { kind: 'robot-in', zone: card },
];

/**
 * The street of left and right signs: from the start, a blue sign means "turn left here", a green
 * one "turn right here", and a red line "stop". Each sign is 60 mm square, centred on the way
 * sensor D (24 mm ahead of the wheels, 16 mm left) goes, so turning always takes D off it.
 */
type Turns = 'left-right' | 'right-left' | 'left-right-right';
const turnSigns = (way: Turns) => {
  const sign = (k: number, colour: 'blue' | 'green', x: number, y: number) =>
    zone(
      `sign-${k}`,
      colour === 'blue' ? 'blue sign' : 'green sign',
      'plain',
      colour,
      x - 30,
      y - 30,
      60,
      60,
    );
  /** The red line, and the place to stop in, 140 × 160 mm from (atX, atY). */
  const stop = (x: number, y: number, w: number, h: number, atX: number, atY: number) => [
    zone('stop', 'red line', 'plain', 'red', x, y, w, h),
    { ...zone('at-stop', 'red line', 'goal', 'grey', atX, atY, 140, 160), hidden: true },
  ];
  switch (way) {
    case 'left-right':
      return scene([
        depot(150, 200),
        sign(1, 'blue', 430, 216),
        sign(2, 'green', 374, 590),
        ...stop(850, 450, 30, 200, 760, 460),
      ]);
    case 'right-left':
      return scene([
        depot(150, 700),
        sign(1, 'green', 530, 716),
        sign(2, 'blue', 506, 330),
        ...stop(900, 300, 30, 200, 820, 300),
      ]);
    case 'left-right-right':
      return scene([
        depot(150, 150),
        sign(1, 'blue', 330, 166),
        sign(2, 'green', 274, 530),
        sign(3, 'green', 730, 506),
        ...stop(600, 200, 200, 30, 620, 170),
      ]);
  }
};

const levels: Level[] = [
  {
    id: 'sensors-1',
    unit: 'sensors',
    title: 'Stop at the red line',
    kind: 'build',
    story:
      'A red line crosses the street, and it is not always in the same place. Do not guess how far: the colour sensor can find it.',
    goal: 'Stop just before the red line, wherever it is.',
    label: 'Red line here',
    scene: scene([depot(200, 450), ...redLine(600)]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(moveUntil('RED')), offer(move(100))],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'at-line' }],
    trials: [
      {
        label: 'Red line further',
        scene: scene([depot(200, 450), ...redLine(850)]),
        goals: [{ kind: 'robot-in', zone: 'at-line' }],
      },
    ],
    best: 1,
    hints: [
      'Press Run, then look at both versions of the mat: the line moves.',
      'The “move … until … sees …” block drives until a sensor sees a colour.',
      'Use “move forward until D sees red”.',
    ],
    solution: [moveUntil('RED')],
    blind: [move(380)],
  },
  {
    id: 'sensors-2',
    unit: 'sensors',
    title: 'Blue or green?',
    kind: 'build',
    story:
      'At the crossroads lies a card. A blue card means the parcel goes to the Blue house, up the road. Any other card: the Green house, down the road.',
    goal: 'Drive onto the card, then go to the house of its colour.',
    label: 'Blue card',
    scene: crossroads('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CARD_BLOCKS,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'blue' }],
    trials: [
      {
        label: 'Green card',
        scene: crossroads('green'),
        goals: [{ kind: 'robot-in', zone: 'green' }],
      },
    ],
    best: 7,
    par: true,
    hints: [
      'First drive 250 mm, so the colour sensor is over the card.',
      'Put “D sees blue?” into the “if” block. Under “do”: the way to the Blue house. Under “else”: the way to the Green house.',
      'move 250 mm, then if D sees blue: turn left 90°, move 300 mm; else: turn right 90°, move 300 mm.',
    ],
    solution: [move(250), ifElse(colourIs('BLUE'), [turn(-90), move(300)], [turn(90), move(300)])],
    blind: [move(250), turn(-90), move(300)],
  },
  {
    id: 'sensors-3',
    unit: 'sensors',
    title: 'Little steps',
    kind: 'build',
    story:
      'The robot creeps up to a yellow line in small steps, looking each time. A “repeat until” loop goes round until its question is true.',
    goal: 'Step forward 20 mm at a time until the colour sensor sees yellow.',
    label: 'Line near',
    scene: scene([depot(200, 450), ...yellowLine(550)]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(repeatUntil()), offer(colourIs('YELLOW')), offer(move(20))],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'at-line' }, uses('controls_whileUntil', 'repeat until')],
    trials: [
      {
        label: 'Line far',
        scene: scene([depot(200, 450), ...yellowLine(900)]),
        goals: [{ kind: 'robot-in', zone: 'at-line' }, uses('controls_whileUntil', 'repeat until')],
      },
    ],
    best: 3,
    hints: [
      'The loop asks its question first, then does the blocks inside, again and again.',
      'Inside the loop: one small step. The question: does D see yellow?',
      'repeat until D sees yellow: move forward 20 mm.',
    ],
    solution: [repeatUntil(colourIs('YELLOW'), [move(20)])],
    // Drives the near line's distance, then a loop that only looks: on the far line it turns
    // on the spot until the run stops.
    blind: [move(330), repeatUntil(colourIs('YELLOW'), [turn(5)])],
  },
  {
    id: 'sensors-4',
    unit: 'sensors',
    title: 'The wrong question',
    kind: 'fix',
    story:
      'This program should send blue parcels up to the Blue house and the rest down to the Green house. It always goes down. What does it ask?',
    goal: 'Fix the question so each card sends the robot to the right house.',
    label: 'Blue card',
    scene: crossroads('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CARD_BLOCKS,
    program: [move(250), ifElse(colourIs('RED'), [turn(-90), move(300)], [turn(90), move(300)])],
    goals: [{ kind: 'robot-in', zone: 'blue' }],
    trials: [
      {
        label: 'Green card',
        scene: crossroads('green'),
        goals: [{ kind: 'robot-in', zone: 'green' }],
      },
    ],
    best: 7,
    par: true,
    hints: [
      'Run it on both versions: with the green card it is right, with the blue card it is wrong.',
      'Read the question in the “if” block. Which colour does it ask about?',
      'Change “D sees red?” to “D sees blue?”.',
    ],
    solution: [move(250), ifElse(colourIs('BLUE'), [turn(-90), move(300)], [turn(90), move(300)])],
    blind: [move(250), turn(-90), move(300)],
  },
  {
    id: 'sensors-5',
    unit: 'sensors',
    title: 'Which way at the card?',
    kind: 'predict',
    story:
      'Today the card is yellow. Read the program: what does the robot do when the card is not blue?',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(200, 450),
      zone('card', 'Yellow card', 'plain', 'yellow', 400, 400, 100, 100),
      zone('a', 'A', 'plain', 'blue', 350, 650, 200, 200),
      zone('b', 'B', 'plain', 'green', 350, 50, 200, 200),
      zone('c', 'C', 'plain', 'red', 750, 350, 200, 200),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CARD_BLOCKS,
    program: [move(250), ifElse(colourIs('BLUE'), [turn(-90), move(300)], [turn(90), move(300)])],
    goals: [{ kind: 'robot-in', zone: 'b' }],
    best: 7,
    hints: [
      'The robot stops with its sensor over the yellow card.',
      'Is the card blue? If not, the robot does the blocks under “else”.',
      'Under “else” it turns right and drives 300 mm: down the mat.',
    ],
    solution: [move(250), ifElse(colourIs('BLUE'), [turn(-90), move(300)], [turn(90), move(300)])],
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'b' },
  },
  {
    id: 'sensors-6',
    unit: 'sensors',
    title: 'The second red line',
    kind: 'challenge',
    story:
      'Two red lines cross the street, and the robot must stop at the second. Careful: when the robot stops at the first line, its sensor still sees red, so a second “until red” stops at once.',
    goal: 'Stop just before the second red line, wherever the lines are.',
    label: 'Lines here',
    scene: scene([depot(200, 450), ...twoRedLines(450, 750)]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(moveUntil('RED')), offer(move(40))],
    blockScale: 0.75,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'at-line' }],
    trials: [
      {
        label: 'Lines elsewhere',
        scene: scene([depot(200, 450), ...twoRedLines(400, 850)]),
        goals: [{ kind: 'robot-in', zone: 'at-line' }],
      },
    ],
    best: 3,
    hints: [
      'Find the first line with “move until D sees red”.',
      'Then drive a little on, off the line, before you look for the second one.',
      'move until D sees red, move forward 40 mm, move until D sees red.',
    ],
    solution: [moveUntil('RED'), move(40), moveUntil('RED')],
    blind: [move(526)],
  },
  {
    id: 'sensors-7',
    unit: 'sensors',
    title: 'Follow the signs',
    kind: 'challenge',
    story:
      'On this street a blue sign on the ground means “turn left here”, and a red line means “stop”. Some days there is one sign, some days two. A program of fixed moves fits only one of them: the robot has to look at every step, and decide.',
    goal: 'Turn left at every blue sign, and stop at the red line, however many signs there are.',
    label: 'One sign',
    scene: signs(false),
    start: { xMm: 200, yMm: 200, headingDeg: 0 },
    blocks: [
      offer(repeatUntil()),
      offer(colourIs('RED')),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(turn(90)),
      offer(move(20)),
      offer(moveUntil('BLUE')),
    ],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'at-stop' }],
    trials: [
      { label: 'Two signs', scene: signs(true), goals: [{ kind: 'robot-in', zone: 'at-stop' }] },
    ],
    best: 7,
    par: true,
    hints: [
      'One small step at a time, and look before each step: “repeat until D sees red”.',
      'Inside the loop: if D sees blue, turn left and drive a little on, off the sign; else take a small step.',
      'repeat until D sees red: if D sees blue: turn left 90°, move forward 60 mm; else: move forward 20 mm.',
    ],
    solution: [
      repeatUntil(colourIs('RED'), [ifElse(colourIs('BLUE'), [turn(-90), move(60)], [move(20)])]),
    ],
    blind: [moveUntil('BLUE'), turn(-90), move(60), moveUntil('RED')],
  },
  {
    id: 'sensors-9',
    unit: 'sensors',
    title: 'The right-hand sensor',
    kind: 'build',
    story:
      'The robot has two colour sensors: D on its left and C on its right. A small red card lies on the street, on the robot’s right, so only C drives over it. Stop at the card, wherever it is.',
    goal: 'Stop at the red card, with the sensor that drives over it.',
    label: 'Card near',
    scene: scene([depot(200, 450), ...rightCard(550)]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(moveUntil('RED')), offer(move(100))],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'at-card' }],
    trials: [
      {
        label: 'Card far',
        scene: scene([depot(200, 450), ...rightCard(820)]),
        goals: [{ kind: 'robot-in', zone: 'at-card' }],
      },
    ],
    best: 1,
    hints: [
      '“move forward until D sees red” never stops here: D is on the robot’s left, and the card is on its right, so D never passes over it.',
      'The move-until block lets you choose the sensor: tap D and choose C.',
      'Use “move forward until C sees red”.',
    ],
    solution: [moveUntil('RED', 'C')],
    blind: [move(326)],
  },
  {
    id: 'sensors-8',
    unit: 'sensors',
    title: 'Colours for real',
    kind: 'guide',
    story:
      'On the screen the colour sensor always sees the same red. A real sensor sees paper, light and shadow. Try level 3-1 on the floor, with a real red line.',
    goal: 'Run 3-1’s program on the real robot, on a red line made of paper or tape.',
    scene: scene([depot(200, 450), ...redLine(600)]),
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
        text: 'Pass level 3-1, Stop at the red line, on the screen.',
        link: { href: '/learn/sensors-1', label: '3-1' },
      },
      {
        text: 'On 3-1’s page, open Set it up for real. Make the red line from red paper or red tape, 30 mm wide and 400 mm long, where it says.',
      },
      {
        text: 'On 3-1’s page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run.',
      },
      {
        text: 'Does the robot stop just before the line? Move the line further away and run it again: the same program finds it.',
      },
      {
        text: 'Try a darker room, or the line in a shadow. Does it still stop? If not, the sensor sees the colour differently there.',
      },
    ],
  },
  {
    id: 'sensors-10',
    unit: 'sensors',
    title: 'Bonus: Three colours',
    kind: 'challenge',
    story:
      'A harder one, for when the unit felt easy. Now the card at the crossroads can be blue, green or yellow. Blue: the Blue house, up the road. Green: the Green house, down the road. Yellow: the Yellow house, straight on. One “if … else …” chooses between two ways. For three ways, put another one inside its “else”.',
    goal: 'Drive onto the card, then go to the house of its colour, whichever of the three it is.',
    label: 'Blue card',
    scene: threeWays('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CARD_BLOCKS,
    program: [],
    goals: threeWaysGoals('blue'),
    trials: [
      { label: 'Green card', scene: threeWays('green'), goals: threeWaysGoals('green') },
      { label: 'Yellow card', scene: threeWays('yellow'), goals: threeWaysGoals('yellow') },
    ],
    best: 10,
    hints: [
      'Start as in 3-2: move 250 mm, so the colour sensor is over the card.',
      'If D sees blue: up to the Blue house. Else: another “if”. If D sees green: down to the Green house, else straight on to the Yellow house.',
      'move 250 mm, then if D sees blue: turn left 90°, move 300 mm; else: (if D sees green: turn right 90°, move 300 mm; else: move 400 mm).',
    ],
    solution: [
      move(250),
      ifElse(
        colourIs('BLUE'),
        [turn(-90), move(300)],
        [ifElse(colourIs('GREEN'), [turn(90), move(300)], [move(400)])],
      ),
    ],
    // 3-2's program: it knows blue and green, and takes yellow for green.
    blind: [move(250), ifElse(colourIs('BLUE'), [turn(-90), move(300)], [turn(90), move(300)])],
  },
  {
    id: 'sensors-11',
    unit: 'sensors',
    title: 'Bonus: Left or right',
    kind: 'challenge',
    story:
      'A harder one. On this street a blue sign on the ground means “turn left here”, a green sign means “turn right here”, and a red line means “stop”. The signs are somewhere else every day, and there are two or three of them. Look at every step, and decide: this time, one question is not enough.',
    goal: 'Turn left at every blue sign and right at every green one, and stop at the red line.',
    label: 'Left, then right',
    scene: turnSigns('left-right'),
    start: { xMm: 150, yMm: 200, headingDeg: 0 },
    blocks: [
      offer(repeatUntil()),
      offer(colourIs('RED')),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(colourIs('GREEN')),
      offer(turn(90)),
      offer(move(20)),
    ],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'at-stop' }],
    trials: [
      {
        label: 'Right, then left',
        scene: turnSigns('right-left'),
        start: { xMm: 150, yMm: 700, headingDeg: 0 },
        goals: [{ kind: 'robot-in', zone: 'at-stop' }],
      },
      {
        label: 'Left, right, right',
        scene: turnSigns('left-right-right'),
        start: { xMm: 150, yMm: 150, headingDeg: 0 },
        goals: [{ kind: 'robot-in', zone: 'at-stop' }],
      },
    ],
    best: 11,
    par: true,
    hints: [
      'Start from 3-7’s plan: repeat until D sees red, one small step at a time, and look before each step.',
      'Inside the loop: if D sees blue, turn left; else, another “if”: if D sees green, turn right, else take a small step. After a turn, drive a little on, off the sign.',
      'repeat until D sees red: if D sees blue: turn left 90°, move forward 60 mm; else: (if D sees green: turn right 90°, move forward 60 mm; else: move forward 20 mm).',
    ],
    solution: [
      repeatUntil(colourIs('RED'), [
        ifElse(
          colourIs('BLUE'),
          [turn(-90), move(60)],
          [ifElse(colourIs('GREEN'), [turn(90), move(60)], [move(20)])],
        ),
      ]),
    ],
    // The first day's way, without looking.
    blind: [move(240), turn(-90), move(340), turn(90), move(440)],
  },
];

export const SENSORS: Unit = {
  id: 'sensors',
  number: 3,
  title: 'Sensors and decisions',
  about: 'Look at the mat with the colour sensor, and choose what to do with “if … else …”.',
  levels,
};
