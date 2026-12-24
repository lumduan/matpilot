/**
 * Project 7, "Two minutes" (ADR 0033): episode 6 of season 2 of MatPilot's tech clips. A robot has
 * several jobs and one clock, as in a robot contest: which job comes first? The nearest job first
 * sounds clever and is often too slow, because it leaves a far corner for the end; a delivery
 * driver with a hundred stops has the same trouble.
 *
 * Every job is a block of its own (unit 5), and starts by driving to its own place with unit 17's
 * "drive to", so the main program is a list and the jobs may come in any order. The clock is a
 * level's `seconds`: the run stops there, and a job not done by then is not done.
 *
 * One robot, the course's claw robot as it is (the maintainer's rule of 2026-12-20). The room is
 * the table of the episode, 2000 × 1100 mm in the MAT frame with a faint line every 100 mm and no
 * walls: three plants in a row at y 500, a lamp in the far corner, a box and a cup to carry home.
 * The robot starts at (200, 200), facing up. The episode's robot drops three boxes from a magazine
 * where the plants stand here; the claw robot has none, so it only passes them.
 *
 * The numbers come from runs in the simulation (2026-12-24), every order of the jobs, the robot at
 * its default speed:
 * - P7-2, three jobs (the box is not there), 26 s: plants, lamp, cup takes 24.9 s and is the only
 *   one of the six orders in time. The nearest job first (plants, cup, lamp) takes 27.3 s; the
 *   others 28.8 to 38.8 s.
 * - P7-4, four jobs, 38 s: three of the 24 orders are in time: box, cup, plants, lamp (36.5 s),
 *   plants, box, lamp, cup (37.0 s) and box, lamp, cup, plants (37.2 s). The nearest first
 *   (plants, box, cup, lamp) takes 39.7 s, the other orders that do everything 40.4 to 48.3 s. In
 *   the twelve orders with the cup before the box, the robot knocks the box away as it carries the
 *   cup home (the cup's way, y 812 to 801, passes the box at y 850), and then closes its claw on
 *   air. That is the level's obstacle: the box has to go first.
 *
 * - P7-3, 18 s: finding the card takes 1.6, 3.6 and 7.5 s (near, in the middle, far away), and the
 *   lamp and the way home 11 to 12 s from there. With the lamp the runs take 13.1, 14.2 and 19.4 s,
 *   the last too long; without it that one takes 16.4 s. The far card is as far as it can be:
 *   "move until" gives up after 1.5 metres.
 *
 * The box and the cup stand near the top edge and are fetched from below, facing up: a robot that
 * came to them from the side drove through them on its way to the far side of them.
 */
import {
  call,
  closeClaw,
  compareTo,
  define,
  driveTo,
  faceTo,
  ifDo,
  move,
  moveUntil,
  navStart,
  offer,
  openClaw,
  timer,
} from '../blocks';
import type { Goal, Level } from '../level';
import type { BlockState } from '../program';
import type { Project } from '../projects';
import type { Parcel, Scene, Zone } from '../scene';
import { zone } from '../units/town';

const PROJECT = 'two-minutes';

const ROOM_W = 2000;
const ROOM_H = 1100;
const START = { xMm: 200, yMm: 200, headingDeg: 90 } as const;
const KEEP_TRACK = navStart(START.xMm, START.yMm, START.headingDeg);
const START_AREA = zone('start', 'start area', 'start', 'grey', 100, 120, 200, 160);

/** A place to drive over: 100 × 100 mm around (x, y). */
const place = (id: string, label: string, colour: Zone['colour'], x: number, y: number) =>
  zone(id, label, 'plain', colour, x - 50, y - 50, 100, 100);
/** A place to bring something to: 160 × 160 mm around (x, y). */
const home = (id: string, label: string, colour: Zone['colour'], x: number, y: number) =>
  zone(id, label, 'goal', colour, x - 80, y - 80, 160, 160);

const PLANTS = [
  place('plant-1', 'plant 1', 'green', 400, 500),
  place('plant-2', 'plant 2', 'green', 700, 500),
  place('plant-3', 'plant 3', 'green', 1000, 500),
];
const LAMP = place('lamp', 'lamp', 'yellow', 1800, 800);
const BOX_HOME = home('box-home', 'box’s place', 'blue', 1300, 200);
const CUP_HOME = home('cup-home', 'cup’s place', 'orange', 300, 800);

/** Something the claw can hold, as unit 7's parcel. */
const thing = (id: string, colour: Parcel['colour'], x: number, y: number): Parcel => ({
  id,
  label: id,
  colour,
  xMm: x,
  yMm: y,
  sizeMm: 32,
  heightMm: 40,
  massG: 40,
});
const BOX = thing('box', 'blue', 600, 850);
const CUP = thing('cup', 'orange', 1400, 900);

const room = (zones: readonly Zone[], parcels: readonly Parcel[] = []): Scene => ({
  widthMm: ROOM_W,
  heightMm: ROOM_H,
  walls: false,
  grid: true,
  zones: [START_AREA, ...zones],
  roads: [],
  parcels,
  obstacles: [],
});

// --- The jobs, each a block of its own that starts by driving to its place ---------------------

const PLANTS_JOB = [driveTo(400, 500), driveTo(700, 500), driveTo(1000, 500)];
const LAMP_JOB = [driveTo(1800, 800)];
/** From below, to 88 mm before it, then carried until it is over the middle of its place. */
const BOX_JOB: BlockState[] = [
  driveTo(600, 650),
  driveTo(600, 762),
  closeClaw(),
  driveTo(1234, 253),
  openClaw(),
  move(100, 'BACKWARD'),
];
const CUP_JOB: BlockState[] = [
  driveTo(1400, 700),
  driveTo(1400, 812),
  closeClaw(),
  driveTo(385, 801),
  openClaw(),
  move(100, 'BACKWARD'),
];
const plants = define('plants', PLANTS_JOB);
const lamp = define('lamp', LAMP_JOB);
const box = define('box', BOX_JOB);
const cup = define('cup', CUP_JOB);

const PLANTS_DONE: readonly Goal[] = PLANTS.map(({ id }) => ({ kind: 'visit', zone: id }));
const LAMP_DONE: Goal = { kind: 'visit', zone: 'lamp' };
const CUP_DONE: Goal = { kind: 'parcel-in', parcel: 'cup', zone: 'cup-home' };

// --- P7-3: is there time left? -----------------------------------------------------------------

/** The street the robot looks along for the red card, from the start area. */
const STREET_Y = 200;
const LOOKING = { ...START, headingDeg: 0 } as const;
const LAMP_NEAR = place('lamp', 'lamp', 'yellow', 1000, 800);
/** The room with the lost card at `x`, under sensor D as the robot drives along the street. */
const lostCard = (x: number): Scene =>
  room([
    LAMP_NEAR,
    zone('card', 'red card', 'plain', 'red', x, STREET_Y - 60, 100, 160),
    // Where the robot is when it has found the card: "move until" stops it a little before the edge.
    {
      ...zone('found', 'red card', 'plain', 'red', x - 60, STREET_Y - 60, 160, 160),
      hidden: true,
    },
  ]);
const CARD_FOUND: Goal = { kind: 'visit', zone: 'found' };
const find = define('find', [faceTo(0), moveUntil('RED', 'D')]);
const goHome = define('home', [driveTo(START.xMm, START.yMm)]);
const lampNear = define('lamp', [driveTo(1000, 800)]);
const HOME_DONE: Goal = { kind: 'robot-in', zone: 'start' };
/** Nothing else to do before this much of the clock has gone, ms. */
const TIME_FOR_THE_LAMP_MS = 6000;

const levels: readonly Level[] = [
  {
    id: 'minutes-1',
    unit: PROJECT,
    title: 'One job, one block',
    kind: 'build',
    story:
      'Before you go out, the robot has two jobs: pass the three plants to water them, and switch on the lamp in the far corner. Each job gets a block of its own, so that later you can put the jobs in any order. The block plants is ready. Look inside: it starts by driving to its own place, wherever the robot is. The block lamp is still empty.',
    goal: 'Fill the block “lamp” with a drive to x 1800, y 800, and put it in the program after “plants”.',
    scene: room([...PLANTS, LAMP]),
    start: START,
    blocks: [offer(driveTo(1000, 500)), offer(call('plants')), offer(call('lamp'))],
    program: [KEEP_TRACK, call('plants')],
    defines: [plants, define('lamp')],
    solutionDefines: [plants, lamp],
    // The lamp's job in its own block: a drive to the lamp in the program itself would do otherwise.
    goals: [
      ...PLANTS_DONE,
      LAMP_DONE,
      { kind: 'uses', block: 'mp_func_call', fields: { FUNC: 'define-lamp' }, name: 'lamp' },
    ],
    best: 9,
    hints: [
      'A block of your own does nothing until the program uses it: “define lamp” says what the job is, and “lamp” in the program does it.',
      'Put “drive to” x 1800 y 800 inside “define lamp”, then add the block “lamp” under “plants”.',
    ],
    solution: [KEEP_TRACK, call('plants'), call('lamp')],
  },
  {
    id: 'minutes-2',
    unit: PROJECT,
    title: 'The nearest job first?',
    kind: 'fix',
    story:
      'Three jobs now: the plants, the lamp, and a cup to carry to its place. The bus comes in 26 seconds. This program always goes to the nearest job next. That sounds clever, but it leaves the far corner for the end, and the clock runs out. The work itself takes the same time in every order. What you can save is the driving in between, with nothing in the claw.',
    goal: 'Do all three jobs in 26 seconds.',
    scene: room([...PLANTS, LAMP, CUP_HOME], [CUP]),
    start: START,
    seconds: 26,
    blocks: [offer(call('plants')), offer(call('cup')), offer(call('lamp'))],
    program: [KEEP_TRACK, call('plants'), call('cup'), call('lamp')],
    defines: [plants, lamp, cup],
    goals: [...PLANTS_DONE, LAMP_DONE, CUP_DONE],
    best: 17,
    hints: [
      'Three jobs have six orders. Drag the blocks into another order, run it, and write down which jobs were not done when the 26 seconds were over.',
      'Look at where each job ends, not only where it starts. The plants lead to the right, the lamp is furthest right, and the cup’s place is back on the left. So cross the room once to the right, and come back once, with the cup.',
      'plants, lamp, cup.',
    ],
    solution: [KEEP_TRACK, call('plants'), call('lamp'), call('cup')],
  },
  {
    id: 'minutes-3',
    unit: PROJECT,
    title: 'Is there time left?',
    kind: 'build',
    story:
      'A red card is lost somewhere along the bottom of the room, near on one mat and far on another. The robot looks for it first. Then it could switch on the lamp, but it must be home when the clock stops, after 18 seconds. The lamp and the way home take about 12 seconds. If the search took long, the lamp has to wait: do not start a job you cannot finish.',
    goal: 'Find the card, switch on the lamp only if there is time, and be home in 18 seconds.',
    scene: lostCard(500),
    label: 'Card near',
    trials: [
      {
        label: 'Card in the middle',
        scene: lostCard(900),
        goals: [CARD_FOUND, LAMP_DONE, HOME_DONE],
      },
      { label: 'Card far away', scene: lostCard(1650), goals: [CARD_FOUND, HOME_DONE] },
    ],
    start: LOOKING,
    seconds: 18,
    blocks: [
      offer(ifDo()),
      offer(compareTo(undefined, 'LT', 1000)),
      offer(timer()),
      offer(call('find')),
      offer(call('lamp')),
      offer(call('home')),
    ],
    program: [navStart(LOOKING.xMm, LOOKING.yMm, LOOKING.headingDeg), call('find')],
    defines: [find, lampNear, goHome],
    goals: [CARD_FOUND, LAMP_DONE, HOME_DONE],
    best: 14,
    hints: [
      '“timer (ms)” says how long the program has run, in thousandths of a second: 1000 is 1 second.',
      'The clock gives 18 seconds, and the lamp and the way home need 12. So start the lamp only when less than 6 seconds have gone: 6000 on the timer.',
      'find; if timer (ms) < 6000 do lamp; home.',
    ],
    solution: [
      navStart(LOOKING.xMm, LOOKING.yMm, LOOKING.headingDeg),
      call('find'),
      ifDo(compareTo(timer(), 'LT', TIME_FOR_THE_LAMP_MS), [call('lamp')]),
      call('home'),
    ],
    // The lamp whatever the time is: too late when the card is far away.
    blind: [
      navStart(LOOKING.xMm, LOOKING.yMm, LOOKING.headingDeg),
      call('find'),
      call('lamp'),
      call('home'),
    ],
    // Never the lamp: too careful when the card is near.
    naive: [navStart(LOOKING.xMm, LOOKING.yMm, LOOKING.headingDeg), call('find'), call('home')],
  },
  {
    id: 'minutes-4',
    unit: PROJECT,
    title: 'Four jobs, one clock',
    kind: 'challenge',
    story:
      'The plants, the lamp, the cup, and a box to carry to its place: four jobs have 24 orders, and only three of them fit in 38 seconds. As in a robot contest, each job has points: 10 for each plant, 10 for the lamp, 20 for the box and 40 for the cup. The judge looks at the room when the clock stops: a box you placed and then knocked away counts for nothing. Before you run an order, guess which job the robot will still be doing at the end.',
    goal: 'Do all four jobs in 38 seconds, for 100 points.',
    scene: room([...PLANTS, LAMP, BOX_HOME, CUP_HOME], [BOX, CUP]),
    start: START,
    seconds: 38,
    blocks: [offer(call('plants')), offer(call('box')), offer(call('cup')), offer(call('lamp'))],
    program: [KEEP_TRACK],
    defines: [plants, lamp, box, cup],
    goals: [
      ...PLANTS_DONE.map((goal) => ({ ...goal, points: 10 })),
      { ...LAMP_DONE, points: 10 },
      { kind: 'parcel-in', parcel: 'box', zone: 'box-home', points: 20 },
      { ...CUP_DONE, points: 40 },
    ],
    best: 25,
    hints: [
      'Watch the robot carry the cup home: its way runs right past the box. So the box must be gone before the cup comes.',
      'The nearest job first is less than 2 seconds too slow: plants, box, cup, lamp. Change one thing in it.',
      'The cup takes the robot far to the left. If only the lamp is left after it, the robot crosses the whole room once more with nothing in its claw. Try plants, box, lamp, cup.',
    ],
    solution: [KEEP_TRACK, call('plants'), call('box'), call('lamp'), call('cup')],
    // The nearest job first.
    naive: [KEEP_TRACK, call('plants'), call('box'), call('cup'), call('lamp')],
  },
  {
    id: 'minutes-5',
    unit: PROJECT,
    title: 'Two minutes on your floor',
    kind: 'guide',
    story:
      'Set out P7-4’s room on the floor and run it with the real robot and a real clock. A real robot turns and stops a little differently from the one on the screen, and sometimes it misses. So this time there are two questions: which order is the fastest, and which one works most often?',
    goal: 'Time three orders on the real robot, then run the best one five times and count how often all four jobs are done.',
    scene: room([...PLANTS, LAMP, BOX_HOME, CUP_HOME], [BOX, CUP]),
    start: START,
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
        text: 'Clear a floor of about 2 × 1.1 metres and stand at one of its long sides: that is the bottom edge. Put a sticky note 20 cm from the left edge and 20 cm from the bottom edge: the middle between the robot’s wheels starts here, and the robot faces the top edge. Measure every other place from the left edge and the bottom edge too.',
      },
      {
        text: 'Put down a note for each plant, 40, 70 and 100 cm from the left edge and 50 cm from the bottom edge, and one for the lamp, 180 cm from the left edge and 80 cm from the bottom edge.',
      },
      {
        text: 'Cut two paper squares, 16 cm each side, and tape them down. The middle of the box’s square is 130 cm from the left edge and 20 cm from the bottom edge, the middle of the cup’s square 30 cm from the left edge and 80 cm from the bottom edge.',
      },
      {
        text: 'Make the box and the cup, each of two 2 × 4 LEGO bricks side by side, four layers high. Turn each layer a quarter turn from the one below, so that they hold together. The middle of the box stands 60 cm from the left edge and 85 cm from the bottom edge, the middle of the cup 140 cm from the left edge and 90 cm from the bottom edge.',
      },
      {
        text: 'Open the claw wide by hand. Pass P7-4 on the screen; on its page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run. Start a stopwatch at the same moment, and write down when the last job is done.',
        link: { href: '/learn/minutes-4', label: 'P7-4' },
      },
      {
        text: 'Put everything back, drag the job blocks into another order, and time that too. Do it for three orders. Which one is the fastest on your floor? Does that order pass P7-4 on the screen?',
      },
      {
        text: 'Run your best order five times. After each run, tick the jobs that are really done, as a judge would. If one job fails more often than the others, mend that job first: a job that works every time is worth more than two seconds.',
      },
    ],
  },
];

export const TWO_MINUTES: Project = {
  id: PROJECT,
  number: 7,
  title: 'Two minutes',
  about:
    'Several jobs and one clock, as in a robot contest: give each job a block of its own, then find the order that fits.',
  video: 'Two minutes',
  realThing:
    'A delivery driver can have more than a hundred stops in one day. With ten stops there are already more than three and a half million orders to choose from, so nobody tries them all: a computer searches for a good one. The nearest stop next sounds clever, but it often leaves a far corner for the end, and a long way back. A robot in a contest has the same trouble with only four or five jobs, and a clock that does not wait.',
  program:
    'Your robot has a few jobs in one room: water the plants, switch on the lamp, carry a box and a cup to their places. Each job is a block of your own that starts by driving to its own place, so the program is a list and you can change the order by dragging. You find out why the nearest job first is not always the quickest, let the robot look at the timer before its last job, and then choose from 24 orders.',
  need: 'No robot to start: every level runs in 3D on the screen. For real, one LEGO® SPIKE Prime robot is enough: the course’s claw robot as it is; its colour sensors are not used in P7-5. The second large motor and the second colour sensor are in the SPIKE Prime Expansion Set. The rest are everyday things: a floor of about 2 × 1.1 metres, sticky notes, two paper squares, tape, sixteen 2 × 4 LEGO bricks, and a stopwatch.',
  grownUps:
    'The project teaches planning: splitting a big task into jobs, seeing which job must come before another, comparing orders by a number instead of by feeling, and deciding from the time that is left. The children meet the travelling salesman problem without its name. The levels on the screen take about 45 minutes. Units 5 (Your own blocks), 7 (The claw) and 17 (Know where you are) are best done first.',
  levels,
};
