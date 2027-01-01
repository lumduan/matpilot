/**
 * Unit 11, Blocks with inputs (ADR 0022): a block of your own that takes a number. The number is
 * given where the block is used, and its input stands for it inside "define", so one block does a
 * job of any size. Fill one in, give it numbers, fix one that ignores its input, read one, make
 * one with two inputs, give one a variable, fix swapped numbers, and climb stairs of any size.
 * Two bonus levels: a block with three inputs, and steps fed by two variables, one growing and one
 * shrinking.
 */
import {
  callWith,
  changeVariable,
  defineWith,
  inputValue,
  move,
  moveBy,
  offer,
  repeat,
  setNumber,
  turn,
  turnBy,
  variable,
} from '../blocks';
import type { Level, Unit } from '../level';
import type { BlockState } from '../program';
import { depot, flag, town as scene, zone } from './town';

/** "define step (height)": up a stair as high as the input, then along its top. */
const STEP = [turn(-90), moveBy(inputValue('height')), turn(90), move(200)];
const step = (height: number) => callWith('step', ['height'], [height]);

/** "define square (side)": round a square with sides as long as the input. */
const SQUARE = [repeat(4, [moveBy(inputValue('side')), turn(-90)])];
const square = (side: number) => callWith('square', ['side'], [side]);

/**
 * Two flowerbeds, each to be driven round, and the garage after them. The robot starts at
 * (150, 150) facing right; the first square's far corner is `big` up and along, the second one
 * starts `big + 50` mm further on.
 */
function flowerbeds(big: number, small: number) {
  const second = 150 + big + 50;
  return scene([
    depot(150, 150),
    zone('bed-1', 'big bed', 'keep-out', 'green', 150 + big / 2 - 30, 150 + big / 2 - 30, 60, 60),
    zone(
      'bed-2',
      'small bed',
      'keep-out',
      'green',
      second + small / 2 - 25,
      150 + small / 2 - 25,
      50,
      50,
    ),
    flag('corner-1', 'corner 1', 150 + big, 150 + big),
    flag('corner-2', 'corner 2', second + small, 150 + small),
    zone('garage', 'garage', 'goal', 'red', 950, 60, 200, 180),
  ]);
}

const BED_GOALS = [
  { kind: 'visit', zone: 'corner-1' },
  { kind: 'visit', zone: 'corner-2' },
  { kind: 'avoid', zone: 'bed-1' },
  { kind: 'avoid', zone: 'bed-2' },
  { kind: 'robot-in', zone: 'garage' },
  // One corner leads past both flags: the block with the input is what the level is about.
  { kind: 'uses', block: 'mp_func_call', name: 'square' },
] as const;

/** "define drive (distance, angle)": along, then turn. */
const DRIVE = [moveBy(inputValue('distance')), turnBy(inputValue('angle'))];
const drive = (distance: number, angle: number) =>
  callWith('drive', ['distance', 'angle'], [distance, angle]);

/** "define bed (long, short, way)": round a bed beside the street, turning `way` at each corner. */
const BED = [
  repeat(2, [
    moveBy(inputValue('long')),
    turnBy(inputValue('way')),
    moveBy(inputValue('short')),
    turnBy(inputValue('way')),
  ]),
];
const BED_INPUTS = ['long', 'short', 'way'];
const bed = (long: number, short: number, way: number) =>
  callWith('bed', BED_INPUTS, [long, short, way]);

/** A bed, the street along its bottom or top edge: a keep-out zone 75 mm inside where it drives. */
const bedZone = (id: string, label: string, x: number, y: number, w: number, h: number) =>
  zone(id, label, 'keep-out', 'green', x + 75, y + 75, w - 150, h - 150);

/** "define step (up, along)", as in 11-8. */
const STEP_UP_ALONG = [turn(-90), moveBy(inputValue('up')), turn(90), moveBy(inputValue('along'))];
const stepWith = (up: number | BlockState, along: number | BlockState) =>
  callWith('step', ['up', 'along'], [up, along]);

const levels: Level[] = [
  {
    id: 'inputs-1',
    unit: 'inputs',
    title: 'One block, many heights',
    kind: 'build',
    story:
      'Three steps up to the Red house, each a different height: 100 mm, then 200, then 150. One block of your own, “step”, climbs them all. It has an input, “height”: each time the program uses “step”, the number on that block goes where “height” is.',
    goal: 'Fill in “define step with height”: up as high as “height”, then 200 mm along the top. Touch the flag on every step.',
    scene: scene([
      depot(150, 150),
      flag('stair-1', 'step 1', 250, 250),
      flag('stair-2', 'step 2', 450, 450),
      flag('stair-3', 'step 3', 650, 600),
      zone('house', 'Red house', 'goal', 'red', 700, 500, 200, 200),
    ]),
    start: { xMm: 150, yMm: 150, headingDeg: 0 },
    blocks: [
      offer(move(200)),
      offer(turn(90)),
      offer(moveBy(inputValue('height'))),
      offer(inputValue('height')),
    ],
    program: [step(100), step(200), step(150)],
    defines: [defineWith('step', ['height'])],
    solutionDefines: [defineWith('step', ['height'], STEP)],
    goals: [
      { kind: 'visit', zone: 'stair-1' },
      { kind: 'visit', zone: 'stair-2' },
      { kind: 'visit', zone: 'stair-3' },
      { kind: 'robot-in', zone: 'house' },
      // The unit's skill: without it, plain moves and turns pass in fewer blocks (ADR 0022,
      // 2026-12-13).
      { kind: 'uses', block: 'mp_func_call', name: 'step' },
    ],
    best: 9,
    hints: [
      'Inside “define step”: turn left, go up, turn right, go along.',
      'Going up uses “move forward (height) mm”: drag the “height” block into the move block’s number.',
      'Inside define step: turn left 90°, move forward (height) mm, turn right 90°, move forward 200 mm.',
    ],
    solution: [step(100), step(200), step(150)],
  },
  {
    id: 'inputs-2',
    unit: 'inputs',
    title: 'Give it the numbers',
    kind: 'build',
    story:
      'Two flowerbeds to drive round, and the garage after them. The big bed needs a square of 400 mm, the small one a square of 200 mm. “square” is ready: it drives round a square as big as its input, “side”.',
    goal: 'Use “square” twice, with the right number each time, to touch both corner flags, then park in the garage.',
    scene: flowerbeds(400, 200),
    start: { xMm: 150, yMm: 150, headingDeg: 0 },
    blocks: [offer(move(100)), offer(square(100))],
    program: [],
    defines: [defineWith('square', ['side'], SQUARE)],
    goals: BED_GOALS,
    best: 9,
    seconds: 45,
    hints: [
      'The number in the “square” block, after “side”, is how long each side is.',
      'Round the big bed, then 450 mm along to the small bed, round it, then on to the garage.',
      'square side 400, move forward 450 mm, square side 200, move forward 450 mm.',
    ],
    solution: [square(400), move(450), square(200), move(450)],
  },
  {
    id: 'inputs-3',
    unit: 'inputs',
    title: 'The input nobody uses',
    kind: 'fix',
    story:
      'This time the beds need squares of 300 mm and 200 mm, and the program gives “square” those numbers. But the robot drives over the big bed: “square” has its input, “side”, and never uses it. Inside, it always moves 200 mm.',
    goal: 'Make “square” use its input, so each square is as big as the number it is given.',
    scene: flowerbeds(300, 200),
    start: { xMm: 150, yMm: 150, headingDeg: 0 },
    blocks: [offer(move(100)), offer(moveBy(inputValue('side'))), offer(inputValue('side'))],
    program: [square(300), move(350), square(200), move(500)],
    defines: [defineWith('square', ['side'], [repeat(4, [move(200), turn(-90)])])],
    solutionDefines: [defineWith('square', ['side'], SQUARE)],
    goals: BED_GOALS,
    best: 9,
    seconds: 45,
    hints: [
      'Look inside “define square”: which number does the move block use?',
      'Drag the “side” block onto the move block’s 200.',
      'In “define square”, change “move forward 200 mm” to “move forward (side) mm”, and keep “turn left 90°”.',
    ],
    solution: [square(300), move(350), square(200), move(500)],
  },
  {
    id: 'inputs-4',
    unit: 'inputs',
    title: 'Where does zig go?',
    kind: 'predict',
    story:
      'Read “zig” first: it goes right as far as its input, “size”, and up as far again. Then the program: “zig size 100”, then “zig size 300”.',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(200, 200),
      zone('a', 'A', 'plain', 'yellow', 520, 520, 160, 160),
      zone('b', 'B', 'plain', 'blue', 320, 320, 160, 160),
      zone('c', 'C', 'plain', 'green', 820, 220, 160, 160),
    ]),
    start: { xMm: 200, yMm: 200, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(moveBy(inputValue('size'))),
      offer(inputValue('size')),
      offer(callWith('zig', ['size'], [100])),
    ],
    program: [callWith('zig', ['size'], [100]), callWith('zig', ['size'], [300])],
    defines: [
      defineWith(
        'zig',
        ['size'],
        [moveBy(inputValue('size')), turn(-90), moveBy(inputValue('size')), turn(90)],
      ),
    ],
    goals: [{ kind: 'robot-in', zone: 'a' }],
    best: 9,
    hints: [
      'With 100, “zig” goes 100 mm right and 100 mm up. With 300, 300 mm right and 300 mm up.',
      'Add them up: how far right, and how far up, from the start?',
      '400 mm right and 400 mm up from the start: at A.',
    ],
    solution: [callWith('zig', ['size'], [100]), callWith('zig', ['size'], [300])],
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'a' },
  },
  {
    id: 'inputs-5',
    unit: 'inputs',
    title: 'Two inputs',
    kind: 'challenge',
    story:
      'Round the park to the Blue house: 500 mm along, turn left, 400 mm up, turn left, 300 mm along. A block of your own can take two numbers: “drive” goes as far as “distance”, then turns by “angle”: 90 turns right, −90 turns left, 0 does not turn.',
    goal: 'Fill in “define drive with distance angle”, then use it to touch both flags and reach the Blue house.',
    scene: scene([
      depot(150, 150),
      zone('park', 'park', 'keep-out', 'green', 280, 260, 260, 200),
      flag('corner-1', 'corner 1', 650, 150),
      flag('corner-2', 'corner 2', 650, 550),
      zone('house', 'Blue house', 'goal', 'blue', 250, 470, 200, 200),
    ]),
    start: { xMm: 150, yMm: 150, headingDeg: 0 },
    blocks: [
      offer(moveBy(inputValue('distance'))),
      offer(turnBy(inputValue('angle'))),
      offer(inputValue('distance')),
      offer(inputValue('angle')),
      offer(drive(100, 90)),
    ],
    program: [],
    defines: [defineWith('drive', ['distance', 'angle'])],
    solutionDefines: [defineWith('drive', ['distance', 'angle'], DRIVE)],
    goals: [
      { kind: 'visit', zone: 'corner-1' },
      { kind: 'visit', zone: 'corner-2' },
      { kind: 'avoid', zone: 'park' },
      { kind: 'robot-in', zone: 'house' },
      // The unit's skill: without it, plain moves and turns pass in fewer blocks (ADR 0022,
      // 2026-12-13).
      { kind: 'uses', block: 'mp_func_call', name: 'drive' },
    ],
    best: 8,
    hints: [
      'Inside “define drive”: move forward (distance) mm, then turn (angle).',
      'Then the program uses “drive” three times, one for each side of the park. A left turn is an angle of −90; the last side needs no turn, 0.',
      'drive distance 500 angle −90, drive distance 400 angle −90, drive distance 300 angle 0.',
    ],
    solution: [drive(500, -90), drive(400, -90), drive(300, 0)],
  },
  {
    id: 'inputs-6',
    unit: 'inputs',
    title: 'Squares that grow',
    kind: 'build',
    story:
      'Three squares, all starting where the robot stands, each 100 mm bigger than the one before: 100, 200 and 300 mm. You can put a variable into a block’s input too: give “square” the variable “size”, and let “size” grow each time round.',
    goal: 'Put one “square” inside “repeat 3 times”, with the variable “size” in its “side”, to touch all three flags and end back in the start area.',
    scene: scene([
      zone('home', 'start area', 'start', 'grey', 120, 80, 160, 140),
      flag('corner-1', 'corner 1', 300, 250),
      flag('corner-2', 'corner 2', 400, 350),
      flag('corner-3', 'corner 3', 500, 450),
    ]),
    start: { xMm: 200, yMm: 150, headingDeg: 0 },
    variables: ['size'],
    blocks: [
      offer(setNumber('size', 100)),
      offer(repeat(3)),
      offer(square(100)),
      offer(variable('size')),
      offer(changeVariable('size', 100)),
    ],
    program: [],
    defines: [defineWith('square', ['side'], SQUARE)],
    goals: [
      { kind: 'visit', zone: 'corner-1' },
      { kind: 'visit', zone: 'corner-2' },
      { kind: 'visit', zone: 'corner-3' },
      { kind: 'robot-in', zone: 'home' },
      // The move and turn blocks inside “square” can be copied out: without this, they pass
      // flag to flag in fewer blocks (ADR 0022, 2026-12-13).
      { kind: 'uses', block: 'mp_func_call', name: 'square' },
    ],
    best: 10,
    seconds: 45,
    hints: [
      'Each square is 100 mm bigger than the last: the same block three times, with a number that grows. A variable can hold that number.',
      'Set “size” to 100 first. Inside “repeat 3 times”: “square”, with the “size” block dragged onto its number, then “change size by 100”.',
      'set size to 100, then repeat 3 times: square side (size), change size by 100.',
    ],
    solution: [
      setNumber('size', 100),
      repeat(3, [callWith('square', ['side'], [variable('size')]), changeVariable('size', 100)]),
    ],
  },
  {
    id: 'inputs-7',
    unit: 'inputs',
    title: 'The numbers swapped',
    kind: 'fix',
    story:
      'This program uses “drive” three times to go round the pond to the Red house. But one “drive” has its two numbers the wrong way round: the angle is where the distance should be, and the distance is where the angle should be.',
    goal: 'Find the “drive” block with its two numbers swapped, and swap them back.',
    scene: scene([
      depot(150, 150),
      zone('pond', 'pond', 'keep-out', 'blue', 280, 220, 180, 100),
      flag('corner-1', 'corner 1', 550, 150),
      flag('corner-2', 'corner 2', 550, 450),
      zone('house', 'Red house', 'goal', 'red', 250, 380, 200, 160),
    ]),
    start: { xMm: 150, yMm: 150, headingDeg: 0 },
    blocks: [offer(drive(100, 90))],
    program: [drive(400, -90), drive(-90, 300), drive(200, 0)],
    defines: [defineWith('drive', ['distance', 'angle'], DRIVE)],
    goals: [
      { kind: 'visit', zone: 'corner-1' },
      { kind: 'visit', zone: 'corner-2' },
      { kind: 'avoid', zone: 'pond' },
      { kind: 'robot-in', zone: 'house' },
      // The blocks inside “drive” can be copied out: without this, they pass flag to flag in
      // fewer blocks (ADR 0022, 2026-12-13).
      { kind: 'uses', block: 'mp_func_call', name: 'drive' },
    ],
    best: 8,
    hints: [
      '“drive” takes the distance first, then the angle: “drive distance 400 angle −90” goes 400 mm, then turns left.',
      'The second “drive” says distance −90 and angle 300: it should go 300 mm and turn left.',
      'drive distance 400 angle −90, drive distance 300 angle −90, drive distance 200 angle 0.',
    ],
    solution: [drive(400, -90), drive(300, -90), drive(200, 0)],
  },
  {
    id: 'inputs-8',
    unit: 'inputs',
    title: 'Stairs of any size',
    kind: 'build',
    story:
      'These three steps are all different. The first is 100 mm high and 200 mm long, the second 150 mm high and 150 mm long, the last 200 mm high and 100 mm long. One block, “step”, climbs them all. It has two inputs: “up” and “along”.',
    goal: 'Fill in “define step with up along”, then climb all three steps, touching the flag on each, into the Green house.',
    scene: scene([
      depot(150, 150),
      flag('stair-1', 'step 1', 250, 250),
      flag('stair-2', 'step 2', 425, 400),
      flag('stair-3', 'step 3', 550, 600),
      zone('house', 'Green house', 'goal', 'green', 520, 520, 200, 200),
    ]),
    start: { xMm: 150, yMm: 150, headingDeg: 0 },
    blocks: [
      offer(turn(90)),
      offer(moveBy(inputValue('up'))),
      offer(inputValue('up')),
      offer(inputValue('along')),
      offer(callWith('step', ['up', 'along'], [100, 100])),
    ],
    program: [],
    defines: [defineWith('step', ['up', 'along'])],
    solutionDefines: [
      defineWith(
        'step',
        ['up', 'along'],
        [turn(-90), moveBy(inputValue('up')), turn(90), moveBy(inputValue('along'))],
      ),
    ],
    goals: [
      { kind: 'visit', zone: 'stair-1' },
      { kind: 'visit', zone: 'stair-2' },
      { kind: 'visit', zone: 'stair-3' },
      { kind: 'robot-in', zone: 'house' },
      // The unit's skill: without it, plain moves and turns pass in fewer blocks (ADR 0022,
      // 2026-12-13).
      { kind: 'uses', block: 'mp_func_call', name: 'step' },
    ],
    best: 10,
    hints: [
      'Inside “define step”: turn left, go up as far as “up”, turn right, go along as far as “along”.',
      'For the second move, take another “move forward (up) mm” and drop “along” onto its number. Then the program uses “step” three times, with each step’s two numbers.',
      'Inside define step: turn left 90°, move forward (up) mm, turn right 90°, move forward (along) mm. Then: step up 100 along 200, step up 150 along 150, step up 200 along 100.',
    ],
    solution: [
      callWith('step', ['up', 'along'], [100, 200]),
      callWith('step', ['up', 'along'], [150, 150]),
      callWith('step', ['up', 'along'], [200, 100]),
    ],
  },
  {
    id: 'inputs-9',
    unit: 'inputs',
    title: 'Bonus: Round any bed',
    kind: 'challenge',
    story:
      'Three flower beds along a long street, each a different size, two above the street and one below it. One block of your own goes round any of them, with three inputs: “long”, how far along; “short”, how far up or down; and “way”, which way it turns at each corner: −90 turns left, round a bed above the street, 90 turns right, round a bed below it.',
    goal: 'Fill in “define bed with long short way”, then use it to go round all three beds, touching the flag at each far corner, and park in the garage.',
    scene: scene(
      [
        depot(150, 450),
        bedZone('bed-1', 'first bed', 150, 450, 300, 250),
        bedZone('bed-2', 'second bed', 550, 150, 250, 300),
        bedZone('bed-3', 'third bed', 900, 450, 200, 200),
        flag('corner-1', 'corner 1', 450, 700),
        flag('corner-2', 'corner 2', 800, 150),
        flag('corner-3', 'corner 3', 1100, 650),
        zone('garage', 'garage', 'goal', 'red', 1220, 360, 200, 180),
      ],
      { widthMm: 1600 },
    ),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(repeat(2)),
      offer(moveBy(inputValue('long'))),
      offer(turnBy(inputValue('way'))),
      offer(inputValue('long')),
      offer(inputValue('short')),
      offer(inputValue('way')),
      offer(bed(100, 100, -90)),
      offer(move(100)),
    ],
    blockScale: 0.7,
    program: [],
    defines: [defineWith('bed', BED_INPUTS)],
    solutionDefines: [defineWith('bed', BED_INPUTS, BED)],
    goals: [
      { kind: 'visit', zone: 'corner-1' },
      { kind: 'visit', zone: 'corner-2' },
      { kind: 'visit', zone: 'corner-3' },
      { kind: 'avoid', zone: 'bed-1' },
      { kind: 'avoid', zone: 'bed-2' },
      { kind: 'avoid', zone: 'bed-3' },
      { kind: 'robot-in', zone: 'garage' },
    ],
    best: 16,
    seconds: 60,
    hints: [
      'Round a bed is the same thing twice: along, turn, up (or down), turn. Put that inside “repeat 2 times” in “define bed”, with “long”, “short” and “way” where their numbers go. After it, the robot is back where it started the bed, facing along the street.',
      'The first bed is 300 mm long and 250 mm up, the second 250 mm long and 300 mm down, the third 200 mm long and 200 mm up. Between them, drive along the street: 400 mm from the first bed to the second, 350 mm to the third, and 400 mm on to the garage.',
      'Inside define bed: repeat 2 times: move forward (long) mm, turn (way), move forward (short) mm, turn (way). Then: bed long 300 short 250 way −90, move forward 400 mm, bed long 250 short 300 way 90, move forward 350 mm, bed long 200 short 200 way −90, move forward 400 mm.',
    ],
    solution: [
      bed(300, 250, -90),
      move(400),
      bed(250, 300, 90),
      move(350),
      bed(200, 200, -90),
      move(400),
    ],
  },
  {
    id: 'inputs-10',
    unit: 'inputs',
    title: 'Bonus: The steep hill',
    kind: 'challenge',
    story:
      'The steps up the hill to the Red house get steeper as they go: each step is 50 mm higher than the one before, and 50 mm shorter. The first is 50 mm high and 250 mm long. “step” from 11-8 is ready. Two variables can hold its numbers: “height” grows each time round, and “length” shrinks.',
    goal: 'Climb all four steps with one “step” inside “repeat 4 times”, its numbers from the variables, touching each flag, into the Red house.',
    scene: scene([
      depot(150, 150),
      flag('stair-1', 'step 1', 390, 200),
      flag('stair-2', 'step 2', 590, 300),
      flag('stair-3', 'step 3', 740, 450),
      zone('house', 'Red house', 'goal', 'red', 770, 570, 160, 160),
    ]),
    start: { xMm: 150, yMm: 150, headingDeg: 0 },
    variables: ['height', 'length'],
    blocks: [
      offer(setNumber('height', 50)),
      offer(setNumber('length', 250)),
      offer(repeat(4)),
      offer(stepWith(100, 100)),
      offer(variable('height')),
      offer(variable('length')),
      offer(changeVariable('height', 50)),
      offer(changeVariable('length', -50)),
    ],
    blockScale: 0.7,
    program: [],
    defines: [defineWith('step', ['up', 'along'], STEP_UP_ALONG)],
    goals: [
      { kind: 'visit', zone: 'stair-1' },
      { kind: 'visit', zone: 'stair-2' },
      { kind: 'visit', zone: 'stair-3' },
      { kind: 'robot-in', zone: 'house' },
      { kind: 'uses', block: 'controls_repeat_ext', name: 'repeat' },
      { kind: 'uses', block: 'math_change', name: 'change … by' },
    ],
    best: 15,
    seconds: 45,
    hints: [
      'Set “height” to 50 and “length” to 250 first. Then each time round the loop: one step, with “height” in “up” and “length” in “along”.',
      'After each step, make the next one 50 mm higher and 50 mm shorter: change height by 50, and change length by −50.',
      'set height to 50, set length to 250, then repeat 4 times: step up (height) along (length), change height by 50, change length by −50.',
    ],
    solution: [
      setNumber('height', 50),
      setNumber('length', 250),
      repeat(4, [
        stepWith(variable('height'), variable('length')),
        changeVariable('height', 50),
        changeVariable('length', -50),
      ]),
    ],
  },
];

export const INPUTS: Unit = {
  id: 'inputs',
  number: 11,
  title: 'Blocks with inputs',
  about: 'Give a block of your own a number: one block for a job of any size.',
  levels,
};
