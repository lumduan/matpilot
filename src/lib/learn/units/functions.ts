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
];

export const FUNCTIONS: Unit = {
  id: 'functions',
  number: 5,
  title: 'Your own blocks',
  about: 'Give a job a name, build it once, and use it wherever it is needed.',
  levels,
};
