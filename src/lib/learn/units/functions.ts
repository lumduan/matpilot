/**
 * Unit 5, Your own blocks (ADR 0022): functions, as code.org teaches them. A job done more than
 * once gets a name: build it once inside its "define" block, then use it wherever it is needed.
 * Fill in a block of your own, use one in a loop, fix one mistake that is in every use, and read a
 * program that uses one before it runs.
 */
import { call, define, move, moveUntil, offer, repeat, turn } from '../blocks';
import type { Goal, Level, Unit } from '../level';
import { depot, flag, town as scene, zone } from './town';

/** Round a puddle on the street: up, along, down, and on along the street again. */
const GO_ROUND = [turn(-90), move(200), turn(90), move(300), turn(90), move(200), turn(-90)];

/** The street with two puddles, and the house at its end. */
const puddleStreet = () =>
  scene([
    depot(150, 450),
    zone('puddle-1', 'first puddle', 'keep-out', 'blue', 400, 400, 60, 100),
    zone('puddle-2', 'second puddle', 'keep-out', 'blue', 820, 400, 60, 100),
    zone('house', 'Red house', 'goal', 'red', 1030, 350, 150, 200),
  ]);

const STREET_GOALS = [
  { kind: 'robot-in', zone: 'house' },
  { kind: 'avoid', zone: 'puddle-1' },
  { kind: 'avoid', zone: 'puddle-2' },
  // One corner leads round both puddles: the block of your own is what the level is about.
  { kind: 'uses', block: 'mp_func_call', name: 'go_round' },
] as const;

// --- Bonus: doors on both sides ---------------------------------------------------------------

/** Where the doors are along the street, and which side each one opens onto. */
const DOOR_XS = [310, 470, 630, 790, 950] as const;
const DOOR_SIDES = ['up', 'down', 'down', 'up', 'down'] as const;

/**
 * The street with five doors, each on the top or the bottom side, and a flower bed across the
 * street from each: a robot that knocks on both sides drives into the flowers.
 */
const bothSides = () =>
  scene([
    depot(150, 450),
    ...DOOR_XS.flatMap((x, index) => {
      const up = DOOR_SIDES[index] === 'up';
      return [
        flag(`door-${index + 1}`, `door ${index + 1}`, x, up ? 650 : 250),
        zone(
          `flowers-${index + 1}`,
          'flower bed',
          'keep-out',
          'red',
          x - 50,
          up ? 200 : 600,
          100,
          100,
        ),
      ];
    }),
  ]);

const BOTH_SIDES_GOALS: Goal[] = [
  ...DOOR_XS.map((_, index): Goal => ({ kind: 'visit', zone: `door-${index + 1}` })),
  ...DOOR_XS.map((_, index): Goal => ({ kind: 'avoid', zone: `flowers-${index + 1}` })),
  { kind: 'uses', block: 'mp_func_call', name: 'knock_up' },
];

const KNOCK_UP = [move(160), turn(-90), move(200), move(200, 'BACKWARD'), turn(90)];
const KNOCK_DOWN = [move(160), turn(90), move(200), move(200, 'BACKWARD'), turn(-90)];

// --- Bonus: doors anywhere ---------------------------------------------------------------------

/**
 * The robot's middle stops this far before a red line when its colour sensor first sees it
 * (measured in the simulation), so each door is there, 200 mm up.
 */
const LINE_BACK_MM = 25;

/** Red lines across the street at `xs`, each in front of a door on the street's top side. */
const redLineDoors = (xs: readonly [number, number, number]) =>
  scene([
    depot(150, 450),
    ...xs.flatMap((x, index) => [
      zone(`line-${index + 1}`, 'red line', 'plain', 'red', x, 370, 30, 160),
      flag(`door-${index + 1}`, `door ${index + 1}`, x - LINE_BACK_MM, 650),
    ]),
  ]);

const LINE_DOOR_GOALS: Goal[] = [
  { kind: 'visit', zone: 'door-1' },
  { kind: 'visit', zone: 'door-2' },
  { kind: 'visit', zone: 'door-3' },
  { kind: 'uses', block: 'mp_func_call', name: 'knock' },
];

const KNOCK_AT_LINE = [
  moveUntil('RED'),
  turn(-90),
  move(200),
  move(200, 'BACKWARD'),
  turn(90),
  move(40),
];

/** Up to a door, knock, and back down to the street, facing along it again. */
const UP_AND_BACK = [turn(-90), move(200), move(200, 'BACKWARD'), turn(90)];

const levels: Level[] = [
  {
    id: 'functions-1',
    unit: 'functions',
    title: 'Fill in your own block',
    kind: 'build',
    story:
      'Two puddles lie on the street to the Red house. Going round a puddle is the same job twice, so the program uses a block of its own, “go_round”, twice. But “go_round” is empty.',
    goal: 'Put the blocks for going round a puddle inside “define go_round”.',
    scene: puddleStreet(),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90))],
    program: [move(130), call('go_round'), move(120), call('go_round'), move(100)],
    defines: [define('go_round')],
    goals: [...STREET_GOALS],
    best: 13,
    hints: [
      'The program under “when the program starts” is done: only “go_round” needs its blocks.',
      'Round a puddle: turn left, go up, along past the puddle, down again, and face along the street.',
      'Inside go_round: turn left 90°, move 200 mm, turn right 90°, move 300 mm, turn right 90°, move 200 mm, turn left 90°.',
    ],
    solution: [move(130), call('go_round'), move(120), call('go_round'), move(100)],
    solutionDefines: [define('go_round', GO_ROUND)],
  },
  {
    id: 'functions-2',
    unit: 'functions',
    title: 'One fix, every time',
    kind: 'fix',
    story:
      'The robot gets round neither puddle. The mistake is in “go_round”, and the program uses it twice: fix it once, and both are fixed.',
    goal: 'Fix “go_round” so the robot gets round both puddles to the Red house.',
    scene: puddleStreet(),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90))],
    program: [move(130), call('go_round'), move(120), call('go_round'), move(100)],
    defines: [
      define('go_round', [
        turn(-90),
        move(200),
        turn(90),
        move(300),
        turn(-90),
        move(200),
        turn(90),
      ]),
    ],
    goals: [...STREET_GOALS],
    best: 13,
    hints: [
      'Run it and watch the first puddle: where does the robot go after the long move?',
      'After going along past the puddle, the robot must come down again: that is a right turn.',
      'In go_round, the last two turns are the wrong way: make them turn right 90°, then turn left 90°.',
    ],
    solution: [move(130), call('go_round'), move(120), call('go_round'), move(100)],
    solutionDefines: [define('go_round', GO_ROUND)],
  },
  {
    id: 'functions-3',
    unit: 'functions',
    title: 'Steps of your own',
    kind: 'build',
    story:
      'The staircase to the Green house again. This time one step is a block of its own, “step”. Fill it in, then use it in a loop.',
    goal: 'Climb past both flags into the Green house, with “step” inside a repeat block.',
    scene: scene([
      depot(200, 150),
      flag('step-1', 'step 1', 400, 300),
      flag('step-2', 'step 2', 600, 450),
      zone('green', 'Green house', 'goal', 'green', 700, 500, 200, 200),
    ]),
    start: { xMm: 200, yMm: 150, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(repeat(3)), offer(call('step'))],
    program: [],
    defines: [define('step')],
    goals: [
      { kind: 'visit', zone: 'step-1' },
      { kind: 'visit', zone: 'step-2' },
      { kind: 'robot-in', zone: 'green' },
      { kind: 'uses', block: 'mp_func_call', name: 'step' },
    ],
    best: 7,
    hints: [
      'One step: move 200 mm along, turn left, move 150 mm up, turn right.',
      'Under “when the program starts”, a repeat block with the “step” block inside it.',
      'define step: move 200 mm, turn left 90°, move 150 mm, turn right 90°. Program: repeat 3 times: step.',
    ],
    solution: [repeat(3, [call('step')])],
    solutionDefines: [define('step', [move(200), turn(-90), move(150), turn(90)])],
  },
  {
    id: 'functions-4',
    unit: 'functions',
    title: 'Where does it end?',
    kind: 'predict',
    story: 'Read “zig” first, then the program. The robot does all of “zig” each time it is used.',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(200, 200),
      zone('a', 'A', 'plain', 'yellow', 520, 520, 160, 160),
      zone('b', 'B', 'plain', 'blue', 520, 120, 160, 160),
      zone('c', 'C', 'plain', 'green', 820, 120, 160, 160),
    ]),
    start: { xMm: 200, yMm: 200, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(call('zig'))],
    program: [call('zig'), call('zig')],
    defines: [define('zig', [move(200), turn(-90), move(200), turn(90)])],
    goals: [{ kind: 'robot-in', zone: 'a' }],
    best: 7,
    hints: [
      'One “zig” moves the robot 200 mm right and 200 mm up, and it ends facing right again.',
      'The program uses “zig” twice.',
      'Twice: 400 mm right and 400 mm up from the start.',
    ],
    solution: [call('zig'), call('zig')],
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'a' },
  },
  {
    id: 'functions-5',
    unit: 'functions',
    title: 'Knock on every door',
    kind: 'challenge',
    story:
      'Three doors open onto the street, 200 mm apart. At each one the robot drives up to the door, knocks, and backs down to the street again. Knocking is the same job three times: a block of your own, in a loop.',
    goal: 'Drive up to all three doors and back, with “knock” inside a repeat block.',
    scene: scene([
      depot(200, 450),
      flag('door-1', 'door 1', 400, 660),
      flag('door-2', 'door 2', 600, 660),
      flag('door-3', 'door 3', 800, 660),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(repeat(3)), offer(call('knock'))],
    program: [],
    defines: [define('knock')],
    goals: [
      { kind: 'visit', zone: 'door-1' },
      { kind: 'visit', zone: 'door-2' },
      { kind: 'visit', zone: 'door-3' },
      { kind: 'uses', block: 'mp_func_call', name: 'knock' },
    ],
    best: 8,
    hints: [
      'Each door is 200 mm further along the street, and 200 mm up from it.',
      'knock: turn left, move up 200 mm, move back down 200 mm, turn right: the robot faces along the street again.',
      'knock: turn left 90°, move forward 200 mm, move backward 200 mm, turn right 90°. Program: repeat 3 times: move forward 200 mm, knock.',
    ],
    solution: [repeat(3, [move(200), call('knock')])],
    solutionDefines: [define('knock', [turn(-90), move(200), move(200, 'BACKWARD'), turn(90)])],
  },
  {
    id: 'functions-6',
    unit: 'functions',
    title: 'A block that uses a block',
    kind: 'challenge',
    story:
      'Two staircases lead up to the Green house, with a landing between them. Each step is 120 mm along and 80 mm up. A step is a block of your own, and so is a whole staircase: “stairs” uses “step” three times. Then the program is short: stairs, across the landing, stairs.',
    goal: 'Climb both staircases into the Green house, with “stairs” using “step”.',
    scene: scene([
      depot(150, 150),
      flag('landing', 'the landing', 585, 390),
      zone('house', 'Green house', 'goal', 'green', 950, 560, 160, 160),
    ]),
    start: { xMm: 150, yMm: 150, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(repeat(3)),
      offer(call('step')),
      offer(call('stairs')),
    ],
    blockScale: 0.75,
    program: [],
    defines: [define('step'), define('stairs')],
    goals: [
      { kind: 'visit', zone: 'landing' },
      { kind: 'robot-in', zone: 'house' },
      { kind: 'uses', block: 'mp_func_call', name: 'stairs' },
    ],
    best: 11,
    hints: [
      'One step: 120 mm along, a left turn, 80 mm up, a right turn.',
      '“stairs” is “repeat 3 times: step”. A block of your own can use another one.',
      'step: move 120 mm, turn left 90°, move 80 mm, turn right 90°. stairs: repeat 3 times: step. Program: stairs, move 150 mm, stairs.',
    ],
    solution: [call('stairs'), move(150), call('stairs')],
    solutionDefines: [
      define('step', [move(120), turn(-90), move(80), turn(90)]),
      define('stairs', [repeat(3, [call('step')])]),
    ],
  },
  {
    id: 'functions-7',
    unit: 'functions',
    title: 'Predict the corners',
    kind: 'predict',
    story:
      'Read “corner” first: it drives along and turns left. Then the program: it uses “corner” three times. Where does the robot end?',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(300, 250),
      zone('a', 'A', 'plain', 'yellow', 220, 520, 160, 160),
      zone('b', 'B', 'plain', 'blue', 570, 520, 160, 160),
      zone('c', 'C', 'plain', 'green', 570, 170, 160, 160),
    ]),
    start: { xMm: 300, yMm: 250, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(repeat(3)), offer(call('corner'))],
    program: [repeat(3, [call('corner')])],
    defines: [define('corner', [move(350), turn(-90)])],
    goals: [{ kind: 'robot-in', zone: 'a' }],
    best: 5,
    hints: [
      'One “corner”: 350 mm along, then a quarter turn to the left.',
      'Three corners: across the mat to the right, then up, then back to the left. The robot turns left at every corner.',
      'It ends 350 mm above the start: at A.',
    ],
    solution: [repeat(3, [call('corner')])],
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'a' },
  },
  {
    id: 'functions-8',
    unit: 'functions',
    title: 'One step too many',
    kind: 'fix',
    story:
      'The staircase to the Green house has three steps, and “step” climbs one of them just right. But the robot climbs on past the house and into the fountain. The mistake is not inside “step”.',
    goal: 'Fix the program so the robot climbs the stairs and stops in the Green house.',
    scene: scene([
      depot(200, 150),
      flag('step-1', 'step 1', 400, 300),
      flag('step-2', 'step 2', 600, 450),
      zone('green', 'Green house', 'goal', 'green', 700, 500, 200, 200),
      zone('fountain', 'fountain', 'keep-out', 'blue', 960, 680, 180, 180),
    ]),
    start: { xMm: 200, yMm: 150, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(repeat(3)), offer(call('step'))],
    program: [repeat(4, [call('step')])],
    defines: [define('step', [move(200), turn(-90), move(150), turn(90)])],
    goals: [
      { kind: 'visit', zone: 'step-1' },
      { kind: 'visit', zone: 'step-2' },
      { kind: 'robot-in', zone: 'green' },
      { kind: 'avoid', zone: 'fountain' },
      // Without it, plain moves and turns straight from flag to flag pass in 4 blocks, and the
      // fix (repeat 3 times) is never needed (ADR 0022, 2026-12-13).
      { kind: 'uses', block: 'mp_func_call', name: 'step' },
    ],
    best: 7,
    hints: [
      'Run it and count the steps the robot climbs. How many steps does the staircase have?',
      '“step” is right: one step along and one up. The repeat block says how many times it runs.',
      'Change “repeat 4 times” to “repeat 3 times”.',
    ],
    solution: [repeat(3, [call('step')])],
  },
  {
    id: 'functions-9',
    unit: 'functions',
    title: 'Two squares, one block',
    kind: 'build',
    story:
      'The night guard drives round two squares on the way to the garage, each with its flag on the far corner: the same square, in two places. Build the square once, in “define square”, and use it twice.',
    goal: 'Go round both squares past their flags, then park in the garage.',
    scene: scene([
      zone('start', 'start', 'start', 'grey', 70, 220, 160, 160),
      flag('flag-1', 'flag 1', 350, 500),
      flag('flag-2', 'flag 2', 800, 500),
      zone('garage', 'garage', 'goal', 'grey', 920, 200, 200, 200),
    ]),
    start: { xMm: 150, yMm: 300, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(repeat(4)), offer(call('square'))],
    program: [],
    defines: [define('square')],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'robot-in', zone: 'garage' },
      { kind: 'uses', block: 'mp_func_call', name: 'square' },
    ],
    best: 8,
    hints: [
      'One square: four sides of 200 mm, with a left turn after each. It ends where it began, facing the same way.',
      'Program: square, then 450 mm along to the next square, square again, then on to the garage.',
      'define square: repeat 4 times: move 200 mm, turn left 90°. Program: square, move 450 mm, square, move 420 mm.',
    ],
    solution: [call('square'), move(450), call('square'), move(420)],
    solutionDefines: [define('square', [repeat(4, [move(200), turn(-90)])])],
  },
  {
    id: 'functions-10',
    unit: 'functions',
    title: 'Bonus: Doors on both sides',
    kind: 'challenge',
    story:
      'A harder street for when the unit felt easy. Five doors open onto it, 160 mm apart: some on the top side, some on the bottom side, and across the street from every door is a flower bed. Knocking on a top door and knocking on a bottom door are two different jobs, so make two blocks of your own and use each where it belongs. The doors follow no pattern, so this time a loop does not help.',
    goal: 'Knock on all five doors without driving into a flower bed, with “knock_up” and “knock_down”.',
    scene: bothSides(),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(call('knock_up')), offer(call('knock_down'))],
    blockScale: 0.75,
    program: [],
    defines: [define('knock_up'), define('knock_down')],
    goals: BOTH_SIDES_GOALS,
    best: 17,
    hints: [
      'Read the street from left to right: up, down, down, up, down. Each door is 160 mm further along than the one before, and the first is 160 mm from the start.',
      'Put the drive to the next door inside the blocks too: knock_up drives 160 mm along, turns left, goes up to the door and back down, and turns right again. knock_down is the same, the other way round.',
      'knock_up: move 160 mm, turn left 90°, move 200 mm, move backward 200 mm, turn right 90°. knock_down: move 160 mm, turn right 90°, move 200 mm, move backward 200 mm, turn left 90°. Program: knock_up, knock_down, knock_down, knock_up, knock_down.',
    ],
    solution: DOOR_SIDES.map((side) => call(side === 'up' ? 'knock_up' : 'knock_down')),
    solutionDefines: [define('knock_up', KNOCK_UP), define('knock_down', KNOCK_DOWN)],
  },
  {
    id: 'functions-11',
    unit: 'functions',
    title: 'Bonus: Doors anywhere',
    kind: 'challenge',
    story:
      'Three doors open onto the top side of the street, and a red line on the street marks each one. The doors are in other places every day, so measuring will not do: the colour sensor has to find each line. Finding a door and knocking on it is one job, done three times.',
    goal: 'Knock on all three doors, wherever they are, with “knock” inside a repeat block.',
    label: 'Doors here',
    scene: redLineDoors([350, 600, 850]),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(moveUntil('RED')),
      offer(move(100)),
      offer(turn(90)),
      offer(repeat(3)),
      offer(call('knock')),
    ],
    blockScale: 0.75,
    program: [],
    defines: [define('knock')],
    goals: LINE_DOOR_GOALS,
    trials: [
      {
        label: 'Doors close together',
        scene: redLineDoors([300, 450, 600]),
        goals: LINE_DOOR_GOALS,
      },
      {
        label: 'Doors far apart',
        scene: redLineDoors([400, 700, 1000]),
        goals: LINE_DOOR_GOALS,
      },
    ],
    best: 9,
    hints: [
      'In “knock”, first find the line: “move until D sees red”. The door is straight up from there.',
      'After knocking, the sensor still sees the same red line, so the next “until red” would stop at once. Drive a little on, off the line, at the end of “knock”.',
      'knock: move until D sees red, turn left 90°, move 200 mm, move backward 200 mm, turn right 90°, move 40 mm. Program: repeat 3 times: knock.',
    ],
    solution: [repeat(3, [call('knock')])],
    solutionDefines: [define('knock', KNOCK_AT_LINE)],
    // The first version's distances, without looking ("knock", left empty, is called only to
    // count as used).
    blind: [
      call('knock'),
      move(160),
      ...UP_AND_BACK,
      move(250),
      ...UP_AND_BACK,
      move(250),
      ...UP_AND_BACK,
    ],
  },
];

export const FUNCTIONS: Unit = {
  id: 'functions',
  number: 5,
  title: 'Your own blocks',
  about: 'Give a job a name, build it once, and use it wherever it is needed.',
  levels,
};
