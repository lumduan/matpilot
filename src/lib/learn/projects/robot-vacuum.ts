/**
 * Project 6, "The robot vacuum" (ADR 0033): episode 6 of MatPilot's tech clips. A robot vacuum
 * can clean by chance (bump, turn somewhere new, go on) or by a plan (row by row), and does best
 * with both. The small version: the robot cleans a floor of 10 cm tiles by driving over them
 * (../tiles.ts, the `clean` goal), and finds the walls with a touch sensor.
 *
 * The robot is the course's bumper robot (../course-robot.ts): the claw robot with a touch sensor
 * on F at its front, its button 108 mm ahead of the wheels' axle, past the claw's fingertips.
 *
 * A level's random numbers start from the same place in every run (../run-input.ts,
 * `LEVEL_SEED`), so the same program cleans the same tiles each time, and the story says so.
 *
 * The numbers come from trials in the simulation (2026-12-23), in a room of 1100 × 1000 mm with
 * walls, 9 × 9 tiles, 81 in all; the robot at its default speed. ADR 0033 has them as a table.
 */
import {
  call,
  define,
  either,
  forever,
  move,
  offer,
  pressed,
  randomFrom,
  repeat,
  startMoving,
  stopMoving,
  stuck,
  turn,
  turnBy,
  waitUntil,
} from '../blocks';
import { BUMPER_ROBOT_URL, COURSE_PORTS } from '../course-robot';
import type { Goal, Level } from '../level';
import type { BlockState } from '../program';
import type { Project } from '../projects';
import type { Obstacle, Scene } from '../scene';
import { zone } from '../units/town';

const PROJECT = 'robot-vacuum';

// --- P6-1: a cupboard somewhere ahead --------------------------------------------------------

const ROAD_Y = 250;
const START = { xMm: 150, yMm: ROAD_Y, headingDeg: 0 };
/** Where the robot's middle is, mm before the cupboard, when its button is pressed. */
const AT_BUMP_MM = 113;
/** How far the robot backs off. */
const BACK_MM = 40;

/** The cupboard, its front at `x`, and the place to stop in, hidden: BACK_MM back from the bump. */
function towardsTheCupboard(x: number): Scene {
  return {
    widthMm: 1500,
    heightMm: 500,
    walls: false,
    grid: false,
    zones: [
      zone('start', 'start area', 'start', 'grey', 30, ROAD_Y - 80, 240, 160),
      {
        ...zone(
          'off',
          'space in front of the cupboard',
          'goal',
          'grey',
          x - AT_BUMP_MM - BACK_MM - 25,
          ROAD_Y - 60,
          50,
          120,
        ),
        hidden: true,
      },
    ],
    roads: [],
    parcels: [],
    obstacles: [
      {
        id: 'cupboard',
        label: 'cupboard',
        xMm: x + 75,
        yMm: ROAD_Y,
        lengthMm: 150,
        widthMm: 360,
        heightMm: 160,
      },
    ],
  };
}
const OFF_THE_CUPBOARD: readonly Goal[] = [{ kind: 'robot-in', zone: 'off' }];

// --- P6-2 to P6-4: a room to clean -----------------------------------------------------------

const TILE_MM = 100;
const room = (obstacles: readonly Obstacle[] = []): Scene => ({
  widthMm: 1100,
  heightMm: 1000,
  walls: true,
  grid: false,
  zones: [],
  roads: [],
  parcels: [],
  obstacles,
  tiles: { xMm: 100, yMm: 50, columns: 9, rows: 9, sizeMm: TILE_MM },
});

/** In the middle of the room, over six tiles. */
const SOFA: Obstacle = {
  id: 'sofa',
  label: 'sofa',
  xMm: 550,
  yMm: 450,
  lengthMm: 260,
  widthMm: 180,
  heightMm: 120,
};

/** Facing the corner at 45 degrees: the outline's front corners touch the walls, and the button nothing. */
const FACING_THE_CORNER = { xMm: 400, yMm: 400, headingDeg: 225 };
/** In the bottom-left corner, on the first column of tiles, looking up it. */
const IN_THE_CORNER = { xMm: 150, yMm: 130, headingDeg: 90 };

/** "wait until (touch sensor F is pressed or the robot is stuck)". */
const bumped = () => waitUntil(either(pressed(), stuck()));
/** Drive until something is in the way, and back off. */
const BUMP: readonly BlockState[] = [
  startMoving(),
  bumped(),
  stopMoving(),
  move(BACK_MM, 'BACKWARD'),
];
const bump = () => call('bump');
const DEFINES: readonly BlockState[] = [define('bump', BUMP)];

/** Somewhere new: anywhere behind it, half a turn give or take 90 degrees. */
const turnSomewhere = () => turnBy(randomFrom(90, 270));

/** Up a column and down the next, `pairs` times. */
const rows = (pairs: number) =>
  repeat(pairs, [
    bump(),
    turn(90),
    move(TILE_MM),
    turn(90),
    bump(),
    turn(-90),
    move(TILE_MM),
    turn(-90),
  ]);

const ROW_BLOCKS = [
  offer(bump()),
  offer(turn(90)),
  offer(turn(-90)),
  offer(move(TILE_MM)),
  offer(repeat(2)),
];

const levels: readonly Level[] = [
  {
    id: 'vacuum-1',
    unit: PROJECT,
    title: 'Bump and back off',
    kind: 'build',
    robot: 'bumper',
    story:
      'Your robot has a touch sensor on its front now, on port F: a button that is pressed when the robot bumps into something, like a robot vacuum’s bumper. Somewhere ahead is a cupboard, and it stands in a different place on each mat. Find it by touch.',
    goal: 'Drive until the touch sensor is pressed, stop, and back off 40 mm.',
    scene: towardsTheCupboard(900),
    label: 'Cupboard in the middle',
    trials: [
      { label: 'Cupboard near', scene: towardsTheCupboard(600), goals: OFF_THE_CUPBOARD },
      { label: 'Cupboard far away', scene: towardsTheCupboard(1200), goals: OFF_THE_CUPBOARD },
    ],
    start: START,
    blocks: [
      offer(startMoving()),
      offer(waitUntil()),
      offer(pressed()),
      offer(stopMoving()),
      offer(move(BACK_MM, 'BACKWARD')),
      offer(move(500)),
    ],
    program: [],
    goals: OFF_THE_CUPBOARD,
    best: 4,
    hints: [
      '“move forward for …” needs the distance, and you do not know it. “start moving forward” drives on until you stop it.',
      'Put “touch sensor F is pressed” into “wait until”.',
      'start moving forward, wait until touch sensor F is pressed, stop moving, move backward for 40 mm.',
      'One block can go: “move backward” takes over from “start moving forward”, so the robot stops by itself before it backs off.',
    ],
    solution: [startMoving(), waitUntil(pressed()), move(BACK_MM, 'BACKWARD')],
    // The distance to the first cupboard, counted: it does not look, so the others catch it.
    blind: [move(900 - AT_BUMP_MM - BACK_MM - START.xMm)],
  },
  {
    id: 'vacuum-2',
    unit: PROJECT,
    title: 'By chance',
    kind: 'build',
    robot: 'bumper',
    story:
      'A room with 81 dusty tiles. The robot cleans the tiles it drives over, but it does not know the room. So trust to luck: bump, back off, turn somewhere new, and go on. Watch out for the corner: driven straight into it, the two front corners of the robot’s outline touch the walls and the button touches nothing. Your dice are thrown the same way in every run here, so the same program always cleans the same tiles.',
    goal: 'Clean at least 60 of the 81 tiles in 2 minutes.',
    scene: room(),
    start: FACING_THE_CORNER,
    seconds: 120,
    blocks: [
      offer(forever()),
      offer(startMoving()),
      offer(waitUntil()),
      offer(either()),
      offer(pressed()),
      offer(stuck()),
      offer(stopMoving()),
      offer(move(BACK_MM, 'BACKWARD')),
      offer(turnSomewhere()),
      offer(turn(90)),
    ],
    program: [],
    goals: [{ kind: 'clean', tiles: 60 }],
    // Open: the turn first and the button alone passes too (71 tiles), and a fixed 135 degrees (69).
    best: 10,
    par: true,
    hints: [
      'Put P6-1’s program inside “repeat forever”, and add a turn at the end: a random one, from 90 to 270 degrees.',
      'Does it wait in the corner for ever? The button is not pressed there, but “the robot is stuck” is true. Use “… or …” to wait for either. A real robot’s wheels may spin in place of stopping, and then only the button knows: so keep both.',
      'repeat forever: start moving forward, wait until (touch sensor F is pressed or the robot is stuck), stop moving, move backward for 40 mm, turn (random integer from 90 to 270).',
    ],
    solution: [forever([...BUMP, turnSomewhere()])],
    // Waits for the button only: in the corner nothing presses it.
    naive: [
      forever([
        startMoving(),
        waitUntil(pressed()),
        stopMoving(),
        move(BACK_MM, 'BACKWARD'),
        turnSomewhere(),
      ]),
    ],
  },
  {
    id: 'vacuum-3',
    unit: PROJECT,
    title: 'Row by row',
    kind: 'build',
    robot: 'bumper',
    story:
      'Luck goes over some tiles five times and misses others. This time, plan: drive up one row of tiles, step over to the next, and drive back down, as a farmer ploughs a field. The bump from P6-2 is a block of your own now: it drives until something is in the way, stops, and backs off.',
    goal: 'Clean at least 75 of the 81 tiles in 75 seconds.',
    scene: room(),
    start: IN_THE_CORNER,
    seconds: 75,
    blocks: ROW_BLOCKS,
    program: [bump()],
    defines: DEFINES,
    goals: [{ kind: 'clean', tiles: 75 }],
    best: 17,
    hints: [
      'The next row is one tile to the right: turn 90 degrees, move forward for 100 mm, and turn 90 degrees again. Now the robot looks back down.',
      'At the bottom, step to the right again. The robot looks down now, so the room’s right is on the robot’s left: turn −90 degrees, move forward for 100 mm, turn −90 degrees.',
      'repeat 4 times: bump, turn 90, move forward for 100 mm, turn 90, bump, turn −90, move forward for 100 mm, turn −90. Then one more bump, for the ninth row.',
      'One block can go: repeat 5 times needs no last bump, because the fifth time starts with the ninth row. The floor is clean before the robot meets the wall on the right.',
    ],
    solution: [rows(5)],
    // P6-2's program, with the bump block: luck is not quick enough.
    naive: [forever([bump(), turnSomewhere()])],
  },
  {
    id: 'vacuum-4',
    unit: PROJECT,
    title: 'The sofa',
    kind: 'challenge',
    robot: 'bumper',
    story:
      'Now there is a sofa in the room. The rows still work, but where the sofa stops the robot it turns back, and the floor behind the sofa stays dusty. Luck gets behind the sofa sooner or later, but misses tiles elsewhere. You have two minutes and two good ideas.',
    goal: 'Clean at least 66 of the 75 tiles in 2 minutes.',
    scene: room([SOFA]),
    start: IN_THE_CORNER,
    seconds: 120,
    blocks: [...ROW_BLOCKS, offer(forever()), offer(turnSomewhere())],
    program: [rows(4), bump()],
    defines: DEFINES,
    goals: [{ kind: 'clean', tiles: 66 }],
    // Open: luck alone passes too with other numbers (60 to 300 cleans 74), and a fixed turn after the rows.
    best: 21,
    par: true,
    hints: [
      'The rows are done after about 50 of the 120 seconds, and then the robot stands still. What could it do with the rest of the time?',
      'After the rows, add “repeat forever” with P6-2’s idea in it: bump, then turn somewhere new.',
      'The rows, but in place of the last bump: repeat forever: bump, turn (random integer from 90 to 270).',
    ],
    solution: [rows(4), forever([bump(), turnSomewhere()])],
    // Luck alone.
    naive: [forever([bump(), turnSomewhere()])],
  },
  {
    id: 'vacuum-5',
    unit: PROJECT,
    title: 'Clean a real room',
    kind: 'guide',
    robot: 'bumper',
    story:
      'Build a small room on the floor from books or boxes, and let the real robot loose in it. A pen that trails behind the robot draws where it has been, so you can see which program leaves the bigger gaps.',
    goal: 'Build the touch sensor onto the front of the real robot, then run P6-2’s program and P6-3’s program in the same room and compare their lines.',
    scene: room(),
    start: IN_THE_CORNER,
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
        text: 'Build the claw robot, or check yours, with unit 0’s steps.',
        link: { href: '/learn/build-1', label: '0-1' },
      },
      {
        text: 'Find two black pins and the touch sensor.',
        link: { href: BUMPER_ROBOT_URL, label: 'claw-bot-bumper.ldr' },
      },
      {
        text: 'Push the two pins into the left side of the claw motor, at its front end, one above the other.',
      },
      {
        text: 'Put the touch sensor on those two pins by the two holes at its back, its button looking forward, past the tips of the claw.',
      },
      { text: `Plug its cable into port ${COURSE_PORTS.touch}.` },
      {
        text: 'On the floor, not on a table, make a room about 110 × 100 cm from books or boxes at least 10 cm tall, too heavy for the robot to push. Cover its floor with paper, taped down so that no edge catches a wheel.',
      },
      {
        text: 'Tape a washable felt pen to the back of the robot, its tip just touching the paper.',
      },
      {
        text: 'Stand the robot in the middle of the room, facing a wall. On P6-2’s page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run. Let it drive for two minutes, then press Stop.',
        link: { href: '/learn/vacuum-2', label: 'P6-2' },
      },
      {
        text: 'Put new paper down. Stand the robot in a corner, looking along the shorter side of the room, with a wall on its left, about 9 cm away: P6-3’s program steps to the right, so the room must be on that side. Then do the same with P6-3’s program. Which one leaves the bigger gaps?',
        link: { href: '/learn/vacuum-3', label: 'P6-3' },
      },
      {
        text: 'Do the rows lean after a while? Real wheels slip a little on every turn, so the rows go off bit by bit. And if the robot sits in a corner with its wheels spinning, it does not know it is stuck: press Stop, then lift it out.',
      },
    ],
  },
];

export const ROBOT_VACUUM: Project = {
  id: PROJECT,
  number: 6,
  title: 'The robot vacuum',
  about:
    'Clean a room as a robot vacuum does: by chance, by a plan, and then with both: bump, turn, and go row by row.',
  video: 'The robot vacuum',
  realThing:
    'A robot vacuum cannot see your room as you do. One way to clean it is by chance: drive until the bumper touches something, turn to a new direction, and go on. Another is to plan: some robots measure the room with a laser or a camera, make a map of it, and drive in rows. Even those keep their bumper, because a laser looks at one height only and can miss a low thing on the floor.',
  program:
    'Your robot has a touch sensor on its front for a bumper, and a floor of tiles to clean. First it finds a cupboard by touch, then it cleans a room by chance, then row by row. At last there is a sofa in the way: one round of rows leaves dust behind it, luck alone misses tiles elsewhere, and together they do it.',
  need: 'No robot to start: every level runs in 3D on the screen. For real, one LEGO® SPIKE Prime robot is enough: the course’s claw robot with the touch sensor on its front (one more step, in P6-5). The second large motor and the second colour sensor are in the SPIKE Prime Expansion Set; this project uses no colour sensor. For the room: books or boxes, paper for the floor, tape, and a washable felt pen.',
  grownUps:
    'The project teaches touch as a way to find things, random numbers, waiting for one of two things (“or”), and planning a way that covers a whole floor. It compares the two by a number, the tiles cleaned in a set time, and ends with a program that uses both. The levels on the screen take about 45 minutes. Units 2 (Loops), 3 (Sensors) and 5 (Your own blocks) are best done first.',
  levels,
};
