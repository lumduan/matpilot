/**
 * Unit 5, Your own blocks (ADR 0022): functions, as code.org teaches them. A job done more than
 * once gets a name: build it once inside its "define" block, then use it wherever it is needed.
 * Fill in a block of your own, use one in a loop, fix one mistake that is in every use, and read a
 * program that uses one before it runs.
 */
import { call, define, move, offer, repeat, turn } from '../blocks';
import type { Level, Unit } from '../level';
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
] as const;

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
    best: 8,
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
];

export const FUNCTIONS: Unit = {
  id: 'functions',
  number: 5,
  title: 'Your own blocks',
  about: 'Give a job a name, build it once, and use it wherever it is needed.',
  levels,
};
