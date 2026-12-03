/**
 * Unit 5, Your own blocks (ADR 0022): functions, as code.org teaches them. A job done more than
 * once gets a name: build it once inside its "define" block, then use it wherever it is needed.
 * Fill in a block of your own, use one in a loop, fix one mistake that is in every use, and read a
 * program that uses one before it runs.
 */
import { call, clawTo, clawZero, closeClaw, define, move, offer, repeat, turn } from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Parcel } from '../scene';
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

/**
 * A parcel for the claw on the street at `x`, 82 mm ahead of the wheels when the robot stops 82 mm
 * short of it: the claw grips a parcel 76 to 86 mm ahead (measured in the simulation), and at 80 mm
 * the claw's back just touches it, which pushed the second and third parcels out of reach.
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
    goals: [...THREE_GOALS, { kind: 'uses', block: 'mp_func_call', name: 'deliver' }],
    best: 12,
    hints: [
      'From the start, 250 mm brings the first parcel between the fingers; each next parcel is 200 mm further on.',
      'The claw closes until it holds, a little differently each time. To open it just as wide every time, send it back to a place: first “set motor E position to 0” at the start, then “motor E go to position 0” to let go.',
      'Program: set motor E position to 0, move 250 mm, then repeat 3 times: deliver, move 200 mm. deliver: close the claw, turn left 90°, move 250 mm, motor E go to position 0, move backward 250 mm, turn right 90°.',
    ],
    solution: [clawZero(), move(250), repeat(3, [call('deliver'), move(200)])],
    solutionDefines: [define('deliver', DELIVER_UP)],
  },
];

export const FUNCTIONS: Unit = {
  id: 'functions',
  number: 5,
  title: 'Your own blocks',
  about: 'Give a job a name, build it once, and use it wherever it is needed.',
  levels,
};
