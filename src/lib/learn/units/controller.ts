/**
 * Unit 8, The controller (ADR 0022): programs that read the Xbox controller (ADR 0012). On the
 * mat the controller is a driver's recording (../../controller/tape.ts): what they did with the
 * sticks, triggers and buttons, moment by moment, played back to the program from the moment it
 * connects. The child writes the program that turns the driver's hands into the robot's moves:
 * read the controller again and again, drive the way the driver drives, and give the claw its
 * buttons. The same program runs on the real robot with the real controller.
 *
 * The recordings' times are worked out from the course robot's speeds at full stick, measured in
 * the simulation: about 195 mm/s straight and 167°/s turning, so 1280 ms drives 250 mm and 540 ms
 * turns 90° (speeding up and slowing down about cancel out). The driver lets go between moves, so
 * each move ends before the next one starts.
 */
import type { ControllerMoment, ControllerTape } from '../../controller/tape';
import { controllerDrive, controllerMotor, forever, offer } from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Parcel } from '../scene';
import { depot, town as scene, zone } from './town';

const UP = [0, 100] as const;
const DOWN = [0, -100] as const;
const LEFT = [-100, 0] as const;
const RIGHT = [100, 0] as const;

const letGo = (atMs: number): ControllerMoment => ({ atMs, words: 'Lets go: the robot stops' });
const menu = (atMs: number): ControllerMoment => ({
  atMs,
  buttons: ['MENU'],
  words: 'Menu: the program ends',
});
/** Every recording starts as the program connects; the driver waits for its two beeps. */
const CONNECTED: ControllerMoment = { atMs: 0, words: 'The controller connects: two beeps' };

/** The one-stick driver of the first level: forward, a left turn, forward into the garage. */
const ONE_STICK_DRIVE: ControllerTape = [
  CONNECTED,
  { atMs: 500, left: UP, words: 'Left stick up: forward' },
  letGo(2800),
  { atMs: 3300, left: LEFT, words: 'Left stick left: turn left' },
  letGo(3840),
  { atMs: 4340, left: UP, words: 'Left stick up: forward' },
  letGo(5580),
  menu(6100),
];

/** A tank driver: both sticks up goes forward, one up and one down spins. */
const TANK_DRIVE: ControllerTape = [
  CONNECTED,
  { atMs: 500, left: UP, right: UP, words: 'Both sticks up: forward' },
  letGo(2300),
  { atMs: 2800, left: UP, right: DOWN, words: 'Left stick up, right stick down: spin right' },
  letGo(3340),
  { atMs: 3840, left: UP, right: UP, words: 'Both sticks up: forward' },
  letGo(5100),
  menu(5600),
];

/** A racing driver: the right trigger goes, the left stick steers. */
const RACING_DRIVE: ControllerTape = [
  CONNECTED,
  { atMs: 500, triggers: [0, 100], words: 'Right trigger RT, all the way' },
  letGo(2300),
  { atMs: 2800, left: LEFT, words: 'Left stick left' },
  letGo(3340),
  { atMs: 3840, triggers: [0, 100], words: 'Right trigger RT, all the way' },
  letGo(5100),
  menu(5600),
];

/** Drive up to the parcel, close the claw, take it up or down to a house, let it go, back off. */
function delivery(close: 'A' | 'RB', open: 'B' | 'LB', way: 'up' | 'down'): ControllerTape {
  const turn = way === 'up' ? LEFT : RIGHT;
  return [
    CONNECTED,
    { atMs: 500, left: UP, words: 'Left stick up: forward, up to the parcel' },
    letGo(1780),
    { atMs: 2200, buttons: [close], words: `${close}: the claw closes on the parcel` },
    { atMs: 2800, words: `Lets go of ${close}` },
    { atMs: 3100, left: turn, words: `Left stick ${way === 'up' ? 'left' : 'right'}: turn` },
    letGo(3640),
    { atMs: 4000, left: UP, words: 'Left stick up: forward, to the house' },
    letGo(5400),
    { atMs: 5800, buttons: [open], words: `${open}, a short press: the claw opens` },
    { atMs: 6100, words: `Lets go of ${open}` },
    { atMs: 6400, left: DOWN, words: 'Left stick down: back away' },
    letGo(7800),
    menu(8400),
  ];
}

/**
 * The same delivery driven racing style: the right trigger goes, the left trigger backs up, and
 * the left stick turns the robot on the spot while no trigger is pressed. The claw is on the
 * bumpers.
 */
const RACING_DELIVERY: ControllerTape = [
  CONNECTED,
  { atMs: 500, triggers: [0, 100], words: 'RT, all the way: forward, up to the parcel' },
  letGo(1780),
  { atMs: 2200, buttons: ['RB'], words: 'RB: the claw closes on the parcel' },
  { atMs: 2800, words: 'Lets go of RB' },
  { atMs: 3100, left: LEFT, words: 'Left stick left, no trigger: turn on the spot' },
  letGo(3640),
  { atMs: 4000, triggers: [0, 100], words: 'RT, all the way: forward, to the house' },
  letGo(5400),
  { atMs: 5800, buttons: ['LB'], words: 'LB, a short press: the claw opens' },
  { atMs: 6100, words: 'Lets go of LB' },
  { atMs: 6400, triggers: [100, 0], words: 'LT, all the way: back away' },
  letGo(7800),
  menu(8400),
];

/**
 * A tank driver delivers two parcels, working the claw with X and Y: the first up to the Blue
 * house, back down to the street, on to the second, and down with it to the Green house.
 */
const TWO_PARCELS_TANK: ControllerTape = [
  CONNECTED,
  { atMs: 500, left: UP, right: UP, words: 'Both sticks up: forward, up to the first parcel' },
  letGo(1780),
  { atMs: 2200, buttons: ['X'], words: 'X: the claw closes on the parcel' },
  { atMs: 2800, words: 'Lets go of X' },
  { atMs: 3100, left: DOWN, right: UP, words: 'Left stick down, right stick up: spin left' },
  letGo(3640),
  { atMs: 4000, left: UP, right: UP, words: 'Both sticks up: forward, to the Blue house' },
  letGo(5400),
  { atMs: 5800, buttons: ['Y'], words: 'Y, a short press: the claw opens' },
  { atMs: 6000, words: 'Lets go of Y' },
  { atMs: 6700, left: DOWN, right: DOWN, words: 'Both sticks down: back to the street' },
  letGo(8100),
  { atMs: 8500, left: UP, right: DOWN, words: 'Left stick up, right stick down: spin right' },
  letGo(9040),
  { atMs: 9400, left: UP, right: UP, words: 'Both sticks up: forward, up to the second parcel' },
  letGo(10380),
  { atMs: 10800, buttons: ['X'], words: 'X: the claw closes on the second parcel' },
  { atMs: 11400, words: 'Lets go of X' },
  { atMs: 11700, left: UP, right: DOWN, words: 'Left stick up, right stick down: spin right' },
  letGo(12240),
  { atMs: 12600, left: UP, right: UP, words: 'Both sticks up: forward, to the Green house' },
  letGo(14000),
  { atMs: 14400, buttons: ['Y'], words: 'Y, a short press: the claw opens' },
  { atMs: 14600, words: 'Lets go of Y' },
  { atMs: 15300, left: DOWN, right: DOWN, words: 'Both sticks down: back away' },
  letGo(16700),
  menu(17200),
];

/**
 * A racing driver who works the claw with the D-pad: ▲ closes, ▼ opens. The parcel goes down to
 * the Green house, and the robot comes home to the depot.
 */
const RACING_DPAD: ControllerTape = [
  CONNECTED,
  { atMs: 500, triggers: [0, 100], words: 'RT, all the way: forward, up to the parcel' },
  letGo(1780),
  { atMs: 2200, buttons: ['UP'], words: 'D-pad ▲: the claw closes on the parcel' },
  { atMs: 2800, words: 'Lets go of ▲' },
  { atMs: 3100, left: RIGHT, words: 'Left stick right, no trigger: turn on the spot' },
  letGo(3640),
  { atMs: 4000, triggers: [0, 100], words: 'RT, all the way: forward, to the Green house' },
  letGo(5400),
  { atMs: 5800, buttons: ['DOWN'], words: 'D-pad ▼, a short press: the claw opens' },
  { atMs: 6100, words: 'Lets go of ▼' },
  { atMs: 6400, triggers: [100, 0], words: 'LT, all the way: back away' },
  letGo(7800),
  { atMs: 8200, left: RIGHT, words: 'Left stick right, no trigger: turn on the spot' },
  letGo(8740),
  { atMs: 9100, triggers: [0, 100], words: 'RT, all the way: forward, home to the depot' },
  letGo(10380),
  menu(10900),
];

/** A parcel for the claw, 80 mm ahead of the wheels after a 250 mm drive (as in unit 7). */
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

/** A second parcel, 200 mm further along the street. */
const secondParcel = (): Parcel => ({
  ...parcel('yellow', 'second parcel'),
  id: 'parcel-2',
  xMm: 730,
});

const DRIVE_BLOCKS = [offer(forever()), offer(controllerDrive())];
const CLAW_BLOCKS = [...DRIVE_BLOCKS, offer(controllerMotor('A_B', 'E-'))];

const levels: Level[] = [
  {
    id: 'controller-1',
    unit: 'controller',
    title: 'Drive it yourself',
    kind: 'build',
    story:
      'A driver took the robot into the Blue garage with the Xbox controller, and the drive was recorded: look at the recording beside the mat. The robot only follows a controller when its program reads it, and a program reads it only when a controller block runs.',
    goal: 'Make a program that drives the robot with the left stick, so the recording takes it into the garage.',
    scene: scene([
      depot(200, 450),
      zone('garage', 'Blue garage', 'goal', 'blue', 548, 560, 200, 240),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: DRIVE_BLOCKS,
    blockScale: 0.8,
    program: [],
    controller: ONE_STICK_DRIVE,
    goals: [{ kind: 'robot-in', zone: 'garage' }],
    best: 2,
    hints: [
      '“drive with the controller” reads the controller once and sets the wheels going. Then it is done.',
      'To keep following the driver, the program must read the controller again and again: put the block inside “repeat forever”.',
      'repeat forever: drive with the controller: one stick.',
    ],
    solution: [forever([controllerDrive('ONE_STICK')])],
  },
  {
    id: 'controller-2',
    unit: 'controller',
    title: 'Two sticks',
    kind: 'fix',
    story:
      'This driver drives like a tank: the left stick works the left wheel and the right stick the right wheel. Both up goes forward; one up and one down spins on the spot. The program reads only the left stick, so the robot never turns, and it drives into the flower bed.',
    goal: 'Make the program drive the way this driver drives, so the recording takes the robot to the Green house.',
    scene: scene([
      depot(200, 450),
      zone('flowers', 'flower bed', 'keep-out', 'red', 700, 370, 200, 160),
      zone('house', 'Green house', 'goal', 'green', 451, 100, 200, 220),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: DRIVE_BLOCKS,
    blockScale: 0.8,
    program: [forever([controllerDrive('ONE_STICK')])],
    controller: TANK_DRIVE,
    goals: [
      { kind: 'robot-in', zone: 'house' },
      { kind: 'avoid', zone: 'flowers' },
    ],
    best: 2,
    hints: [
      'Read the recording: which sticks does the driver use?',
      'The drive block has three ways to drive. Tap its words to choose another.',
      'Choose “two sticks: one for each side (tank)”.',
    ],
    solution: [forever([controllerDrive('TANK')])],
  },
  {
    id: 'controller-3',
    unit: 'controller',
    title: 'Racing',
    kind: 'predict',
    story:
      'This program drives racing style: the right trigger RT goes, the left trigger LT backs up, and the left stick steers. Read the recording, then the program.',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(200, 450),
      zone('a', 'A', 'plain', 'blue', 451, 557, 200, 200),
      zone('b', 'B', 'plain', 'yellow', 751, 350, 200, 200),
      zone('c', 'C', 'plain', 'green', 451, 143, 200, 200),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(forever()), offer(controllerDrive('RACING'))],
    blockScale: 0.8,
    program: [forever([controllerDrive('RACING')])],
    controller: RACING_DRIVE,
    goals: [{ kind: 'robot-in', zone: 'a' }],
    best: 2,
    hints: [
      'With no trigger pressed the robot does not go forward. What does the left stick do then?',
      'Steering with no speed turns the robot on the spot.',
      'Forward, a quarter turn to the left on the spot, forward again: up the mat.',
    ],
    solution: [forever([controllerDrive('RACING')])],
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'a' },
  },
  {
    id: 'controller-4',
    unit: 'controller',
    title: 'A and B work the claw',
    kind: 'build',
    story:
      'The driver takes the parcel to the Blue house: A closes the claw, B opens it. The robot has to do two things at once, again and again: drive with the stick, and run the claw with the buttons.',
    goal: 'Drive with the left stick, and close and open the claw with A and B, so the recording delivers the parcel.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200)],
      { parcels: [parcel('yellow', 'parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW_BLOCKS,
    blockScale: 0.7,
    program: [],
    controller: delivery('A', 'B', 'up'),
    goals: delivered('blue'),
    best: 3,
    hints: [
      'Both controller blocks go inside the same “repeat forever”: each time round, the robot reads the stick and the buttons.',
      '“A ↻ and B ↺ runs motors E ↺” runs the claw motor one way while A is held, the other way while B is held.',
      'repeat forever: drive with the controller: one stick, then A ↻ and B ↺ runs motors E ↺.',
    ],
    solution: [forever([controllerDrive(), controllerMotor('A_B', 'E-')])],
  },
  {
    id: 'controller-5',
    unit: 'controller',
    title: 'The driver’s own buttons',
    kind: 'fix',
    story:
      'Another driver likes the bumpers on top of the controller: RB closes the claw and LB opens it. The program gives the claw A and B, so the claw never moves and the parcel stays behind.',
    goal: 'Give the claw the buttons this driver uses, so the recording delivers the parcel to the Green house.',
    scene: scene(
      [depot(200, 450), zone('green', 'Green house', 'goal', 'green', 350, 50, 200, 200)],
      { parcels: [parcel('yellow', 'parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW_BLOCKS,
    blockScale: 0.7,
    program: [forever([controllerDrive(), controllerMotor('A_B', 'E-')])],
    controller: delivery('RB', 'LB', 'down'),
    goals: delivered('green'),
    best: 3,
    hints: [
      'Read the recording: which buttons does this driver press for the claw?',
      'Tap “A ↻ and B ↺” in the motor block to choose other buttons.',
      'Choose “RB ↻ and LB ↺”.',
    ],
    solution: [forever([controllerDrive(), controllerMotor('RB_LB', 'E-')])],
  },
  {
    id: 'controller-6',
    unit: 'controller',
    title: 'The racing driver',
    kind: 'challenge',
    story:
      'The last driver drives racing style, with the triggers, and works the claw with the bumpers. Read the recording: which way of driving, and which buttons for the claw?',
    goal: 'Make the program drive and work the claw the way this driver does, so the recording delivers the parcel.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200)],
      { parcels: [parcel('yellow', 'parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW_BLOCKS,
    blockScale: 0.7,
    program: [],
    controller: RACING_DELIVERY,
    goals: delivered('blue'),
    best: 3,
    hints: [
      'RT and LT drive, the left stick steers: that is “racing” in the drive block.',
      'The claw closes on RB and opens on LB: choose “RB ↻ and LB ↺” in the motor block.',
      'repeat forever: drive with the controller: racing, then RB ↻ and LB ↺ runs motors E ↺.',
    ],
    solution: [forever([controllerDrive('RACING'), controllerMotor('RB_LB', 'E-')])],
  },
  {
    id: 'controller-8',
    unit: 'controller',
    title: 'Outside the loop',
    kind: 'fix',
    story:
      'The same driver as 8-4: A closes the claw, B opens it. This program drives fine, but the claw never moves. Look where the claw’s block is: a block outside “repeat forever” runs once, at the start, and never again.',
    goal: 'Fix the program so the claw follows A and B the whole time, and the recording delivers the parcel.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200)],
      { parcels: [parcel('yellow', 'parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW_BLOCKS,
    blockScale: 0.7,
    program: [controllerMotor('A_B', 'E-'), forever([controllerDrive()])],
    controller: delivery('A', 'B', 'up'),
    goals: delivered('blue'),
    best: 3,
    hints: [
      'When does the claw’s block read the buttons? Only once, before the loop starts, when nobody has pressed A yet.',
      'Every block that reads the controller must be inside “repeat forever”, to read it again and again.',
      'Move “A ↻ and B ↺ runs motors E ↺” into “repeat forever”, under the drive block.',
    ],
    solution: [forever([controllerDrive(), controllerMotor('A_B', 'E-')])],
  },
  {
    id: 'controller-9',
    unit: 'controller',
    title: 'The wrong style',
    kind: 'predict',
    story:
      'This is the racing driver’s recording from 8-3: the right trigger RT to go, the left stick to steer. But this program drives with one stick, and with one stick the triggers do nothing. Read the recording, then the program.',
    goal: 'Choose where the robot will stop, then run the program to see.',
    scene: scene([
      depot(200, 450),
      zone('a', 'A', 'plain', 'blue', 451, 557, 200, 200),
      zone('b', 'B', 'plain', 'yellow', 751, 350, 200, 200),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(forever()), offer(controllerDrive('ONE_STICK'))],
    blockScale: 0.8,
    program: [forever([controllerDrive('ONE_STICK')])],
    controller: RACING_DRIVE,
    goals: [{ kind: 'robot-in', zone: 'depot' }],
    best: 2,
    hints: [
      'With one stick, the left stick does everything. Which parts of the recording use the left stick?',
      'Only “left stick left” reaches the robot: with no stick up, it turns on the spot.',
      'A quarter turn to the left on the spot, and nothing else: it stays in the depot.',
    ],
    solution: [forever([controllerDrive('ONE_STICK')])],
    prediction: {
      question: 'Where will the robot stop?',
      choices: ['a', 'b', 'depot'],
      answer: 'depot',
    },
  },
  {
    id: 'controller-7',
    unit: 'controller',
    title: 'The real controller',
    kind: 'guide',
    story:
      'On the screen the controller is a recording. On the real robot, the hub reads a real Xbox controller, by Bluetooth. Take a controller level’s program to the robot, and drive.',
    goal: 'Drive the real robot with a real Xbox controller, using 8-4’s program.',
    scene: scene(
      [depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200)],
      {
        parcels: [parcel('yellow', 'parcel')],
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
        text: 'Pass level 8-4, A and B work the claw, on the screen.',
        link: { href: '/learn/controller-4', label: '8-4' },
      },
      {
        text: 'On 8-4’s page, press 🤖 On the real robot. On the Blocks page, press Open it and connect the hub.',
      },
      {
        text: 'Press Run. The hub looks for the controller: its light blinks blue. The first time, hold the controller’s small pair button (on its top edge) until its Xbox button flashes fast. After that, just turn it on with its Xbox button.',
      },
      {
        text: 'When the light turns green and the hub beeps, drive: the left stick drives, A closes the claw, B opens it. The Controller pane on the Blocks page shows what you press.',
      },
      {
        text: 'Press Menu (☰) to stop the program.',
      },
    ],
  },
  {
    id: 'controller-10',
    unit: 'controller',
    title: 'Bonus: Two parcels',
    kind: 'challenge',
    story:
      'A harder one for when the unit felt easy. This driver delivers two parcels in one go: the first up to the Blue house, the second down to the Green house. Nobody tells you how they drive or which buttons work the claw: it is all in the recording. Read it from top to bottom first.',
    goal: 'Make the program drive and work the claw the way this driver does, so the recording delivers both parcels.',
    scene: scene(
      [
        depot(200, 450),
        zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200),
        zone('green', 'Green house', 'goal', 'green', 550, 40, 200, 200),
      ],
      { parcels: [parcel('yellow', 'first parcel'), secondParcel()] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW_BLOCKS,
    blockScale: 0.7,
    program: [],
    controller: TWO_PARCELS_TANK,
    goals: [
      ...delivered('blue'),
      { kind: 'parcel-in', parcel: 'parcel-2', zone: 'green' },
      { kind: 'carried', parcel: 'parcel-2' },
    ],
    best: 3,
    hints: [
      'Look at the sticks in the recording: does the driver ever move only the left stick? Both sticks at once is one way of driving.',
      'Which buttons does the driver press when the claw closes and opens? Tap “A ↻ and B ↺” in the motor block to choose them.',
      'repeat forever: drive with the controller: two sticks: one for each side (tank), then X ↻ and Y ↺ runs motors E ↺.',
    ],
    solution: [forever([controllerDrive('TANK'), controllerMotor('X_Y', 'E-')])],
    // What 8-4 used: one stick, A and B.
    naive: [forever([controllerDrive(), controllerMotor('A_B', 'E-')])],
  },
  {
    id: 'controller-11',
    unit: 'controller',
    title: 'Bonus: Three things wrong',
    kind: 'fix',
    story:
      'This program was made for another driver, and it has three mistakes. Today’s driver drives racing style and works the claw with the D-pad, then comes home to the depot. Read the recording, then read the program: find all three before you run it.',
    goal: 'Fix the program so the recording delivers the parcel to the Green house and brings the robot home.',
    scene: scene(
      [depot(200, 450), zone('green', 'Green house', 'goal', 'green', 350, 50, 200, 200)],
      { parcels: [parcel('yellow', 'parcel')] },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: CLAW_BLOCKS,
    blockScale: 0.7,
    program: [controllerMotor('A_B', 'E-'), forever([controllerDrive('ONE_STICK')])],
    controller: RACING_DPAD,
    goals: [...delivered('green'), { kind: 'robot-in', zone: 'depot' }],
    best: 3,
    hints: [
      'Read the recording: what makes the robot go, and what works the claw? Then compare with the program’s two blocks.',
      'One mistake is not in a block’s words but in where the block is: a controller block outside “repeat forever” reads the controller only once.',
      'Move the motor block into “repeat forever”, under the drive block; choose “racing” in the drive block and “D-pad ▲ ↻ and ▼ ↺” in the motor block.',
    ],
    solution: [forever([controllerDrive('RACING'), controllerMotor('UP_DOWN', 'E-')])],
    // Two of the three fixed: the claw still on A and B.
    naive: [forever([controllerDrive('RACING'), controllerMotor('A_B', 'E-')])],
  },
];

export const CONTROLLER_UNIT: Unit = {
  id: 'controller',
  number: 8,
  title: 'The controller',
  about:
    'Drive with the Xbox controller: a program that reads it again and again, as the driver drives.',
  levels,
};
