/**
 * Project 5, "Robots that talk" (ADR 0033): episode 5 of MatPilot's tech clips. Cars and robots
 * that share where they are can agree who goes first at a crossing, even where buildings hide them
 * from each other. The small version is unit 15's Messages blocks (ADR 0026, Pybricks' BLERadio):
 * two robots at a crossing, each saying "crossing" before it goes in and "clear" when it is out,
 * and one rule that both obey.
 *
 * One robot only (the maintainer's rule of 2026-12-20; the episode 4 proposal's Q7, option (a),
 * accepted 2026-12-21): robot B exists only on the screen, a partner with its program done (ADR
 * 0026, as project 2's car ahead). For real, a person plays robot B with a red and a green paper
 * card slid under the one robot's colour sensor D (P5-5): a scene cannot change during a run, so
 * "wait until D sees green" is a step of the guide, not a level. The robot is the course's claw
 * robot as it is (D6 A); its claw is not used.
 *
 * The mat, 1600 × 1200 mm with a faint line every 100 mm and no walls: robot A's road across it at
 * y 600, robot B's up it at x 800, crossing at x 700 to 900, y 500 to 700. A building stands on
 * each corner, so neither robot could see the other. Robot A's stop line is a red stripe at x 620:
 * "move forward until D sees red" stops it with its middle at x 596, its front 47 mm from robot B's
 * path. Robot B, the bus, starts at its own stop line, its middle at (800, 380), facing up. Robot
 * A starts there too ("Both at once"), or further back at x 350. Neither robot can turn (no turn
 * block is offered), so each keeps to its road; the buildings are solid all the same.
 *
 * Robot B's program is the same in every level: at a bus stop (a yellow card under its sensor D) it
 * waits 2.5 s; then it obeys the rule (if robot A is saying "crossing", it waits until robot A says
 * "clear"); then it says "crossing", drives 420 mm, which takes it out of robot A's way, says
 * "clear" and drives 150 mm on to the Blue house. Robot A's house is further on, 450 mm past its own
 * "clear", so a robot A that waits for the bus when it need not reaches home late (P5-3, P5-4).
 *
 * A message reaches the other robot 30 ms after it is sent (../../sim/team.ts, RADIO_DELAY_MS, from
 * the firmware's advertising interval). So two robots that both look at 0 s both hear nothing: the
 * tie of P5-4.
 *
 * The numbers come from runs in the simulation (2026-12-21; each program on every version of each
 * level's mat; ADR 0033, "As built: project 5's levels"). Both robots drive at the drive base's own
 * speed, about 195 mm/s:
 * - Robot B with no bus stop says "crossing" at 0 s; its front reaches robot A's path at 0.48 s, its
 *   back leaves it at 2.08 s, and it says "clear" at 2.42 s. At its bus stop it does all this 2.5 s
 *   later. Robot A from x 350 is at its stop line at 1.39 s.
 * - P5-1: waiting for "clear" passes both versions, robot A home at 6.9 s and 9.4 s. A guess of
 *   2.5 s passes the first and runs into the bus at 3.0 s on the second.
 * - P5-2: the bus at its stop; silent, robot A is still in the crossing when the bus pulls out, and
 *   they touch at 3.0 s. Saying "crossing" first and "clear" at the house passes, robot B home at
 *   9.0 s.
 * - P5-3, within 8 s: the rule passes at 7.0 s (bus first) and 7.0 s (robot A first); P5-2's
 *   program runs into the bus at 1.6 s on the first; always waiting for "clear" (P5-1's program)
 *   passes the first and is home at 9.4 s on the second; "clear" at the house, 9.0 s.
 * - P5-4, within 8 s: the tie: robots that follow P5-3's rule both say "crossing" at 0 s and touch
 *   at 0.5 s. Saying "crossing", waiting 0.2 s and listening again passes all three versions (7.0,
 *   7.0 and 7.2 s); so does waiting 0.2 s before listening. Always waiting for "clear" passes the
 *   tie and is late on the bus stop.
 */
import {
  colourIs,
  compare,
  ifElse,
  lastMessage,
  move,
  moveUntil,
  offer,
  sendMessage,
  wait,
  waitMessage,
  word,
} from '../blocks';
import type { Goal, Level, Partner, Trial } from '../level';
import type { BlockState } from '../program';
import type { Project } from '../projects';
import type { Obstacle, Scene, Zone } from '../scene';
import { MESSAGE_BLOCKS } from '../../blocks/names';
import { zone } from '../units/town';

const PROJECT = 'robots-that-talk';

const MAT_W = 1600;
const MAT_H = 1200;
/** Robot A's road, across the mat, and robot B's, up it: they cross at (800, 600). */
const ROAD_A_Y = 600;
const ROAD_B_X = 800;

/** Robot A's stop line: a red stripe across its road, from x 620 (sensor D is 24 mm ahead). */
const A_LINE_X = 620;
/** Where robot A starts: further back, or at its stop line with sensor D on the stripe. */
const A_BACK = { xMm: 350, yMm: ROAD_A_Y, headingDeg: 0 };
const A_AT_LINE = { xMm: A_LINE_X - 24, yMm: ROAD_A_Y, headingDeg: 0 };
/** Robot B, the bus, starts at its stop line, facing up the mat. */
const B_START = { xMm: ROAD_B_X, yMm: 380, headingDeg: 90 };

/** How long the bus waits at its stop, s. */
const BUS_STOP_S = 2.5;
/** From a stop line, out of the other robot's way: then a robot says "clear". */
const ACROSS_MM = 420;
/** On from there to the house: robot A's is further than robot B's. */
const A_ON_MM = 450;
const B_ON_MM = 150;

/** A building on a corner of the crossing, 150 mm tall: neither robot can see round it. */
const building = (id: string, x0: number, x1: number, y0: number, y1: number): Obstacle => ({
  id,
  label: 'building',
  xMm: (x0 + x1) / 2,
  yMm: (y0 + y1) / 2,
  lengthMm: x1 - x0,
  widthMm: y1 - y0,
  heightMm: 150,
});

const BUILDINGS = [
  building('building-1', 420, 670, 300, 470),
  building('building-2', 420, 670, 730, 900),
  building('building-3', 930, 1180, 300, 470),
  building('building-4', 930, 1180, 730, 900),
];

/** The crossing; with the bus stop, a yellow card under robot B's sensor D at its start. */
function crossing(busStop: boolean, aStart: Level['start']): Scene {
  const zones: Zone[] = [
    zone('start-a', 'Robot A', 'start', 'grey', aStart.xMm - 120, ROAD_A_Y - 80, 240, 160),
    zone('start-b', 'Robot B', 'start', 'grey', ROAD_B_X - 80, B_START.yMm - 120, 160, 240),
    zone('crossing', 'crossing', 'plain', 'grey', 700, 500, 200, 200),
    zone('line-a', 'robot A’s stop line', 'plain', 'red', A_LINE_X, 520, 20, 160),
    zone('line-b', 'robot B’s stop line', 'plain', 'red', 720, 478, 160, 20),
    ...(busStop ? [zone('bus-stop', 'bus stop', 'plain', 'yellow', 730, 345, 140, 100)] : []),
    zone('green', 'Green house', 'goal', 'green', 1370, 520, 200, 160),
    zone('blue', 'Blue house', 'goal', 'blue', 720, 850, 160, 200),
  ];
  return {
    widthMm: MAT_W,
    heightMm: MAT_H,
    walls: false,
    grid: true,
    zones,
    roads: [],
    parcels: [],
    obstacles: BUILDINGS,
  };
}

const busGoesNow = (aStart = A_BACK) => crossing(false, aStart);
const busAtItsStop = () => crossing(true, A_BACK);

// --- Blocks --------------------------------------------------------------------------------

/** "if last message = “crossing”: wait until message clear": the rule, at a stop line. */
const ifCrossingWait = (): BlockState =>
  ifElse(compare(lastMessage(), word('crossing')), [waitMessage('clear')], []);

/** Robot B's program in every level: its bus stop, the rule, then across and home. */
const BUS: BlockState[] = [
  ifElse(colourIs('YELLOW'), [sendMessage('bus stop'), wait(BUS_STOP_S)], []),
  ifCrossingWait(),
  sendMessage('crossing'),
  move(ACROSS_MM),
  sendMessage('clear'),
  move(B_ON_MM),
];

const partner = (): Partner => ({
  start: B_START,
  program: BUS,
  solution: BUS,
  blind: BUS,
  naive: BUS,
});

/** Robot A from its stop line to its house. */
const A_HOME_FROM_LINE = ACROSS_MM + A_ON_MM;
/** Robot A from x 350 to its house. */
const A_HOME_FROM_BACK = A_AT_LINE.xMm - A_BACK.xMm + A_HOME_FROM_LINE;

/** Waits for "clear" every time, then drives home: P5-1's way. */
const waitForClear = (): BlockState[] => [
  moveUntil('RED'),
  waitMessage('clear'),
  move(A_HOME_FROM_LINE),
];
/** Says "crossing" at once, drives home, says "clear": P5-2's way. */
const sayIt = (): BlockState[] => [
  sendMessage('crossing'),
  move(A_HOME_FROM_BACK),
  sendMessage('clear'),
];
/** The rule at the stop line: P5-3's way. */
const theRule = (): BlockState[] => [
  moveUntil('RED'),
  ifCrossingWait(),
  sendMessage('crossing'),
  move(ACROSS_MM),
  sendMessage('clear'),
  move(A_ON_MM),
];
/** The rule with a tie settled: say it, wait a moment, listen again. */
const tieSettled = (): BlockState[] => [
  moveUntil('RED'),
  sendMessage('crossing'),
  wait(0.2),
  ifCrossingWait(),
  move(ACROSS_MM),
  sendMessage('clear'),
  move(A_ON_MM),
];

// --- Goals ---------------------------------------------------------------------------------

const HOMES: readonly Goal[] = [
  { kind: 'robot-in', zone: 'green' },
  { kind: 'robot-in', zone: 'blue', robot: 'B' },
  { kind: 'never-touch' },
];
const USES_WAIT: Goal = { kind: 'uses', block: MESSAGE_BLOCKS.wait, name: 'wait until message' };
const USES_SEND: Goal = { kind: 'uses', block: MESSAGE_BLOCKS.send, name: 'send message' };
const LISTEN_GOALS: readonly Goal[] = [...HOMES, USES_WAIT];
const SAY_GOALS: readonly Goal[] = [...HOMES, USES_SEND];

const busTrial = (goals: readonly Goal[], scene: Scene = busAtItsStop()): Trial => ({
  label: 'Bus at its stop',
  scene,
  goals,
});

/** The blocks of the rule, for a toolbox. */
const RULE_BLOCKS = [
  offer(moveUntil('RED')),
  offer(ifElse()),
  offer(compare(lastMessage(), word('crossing'))),
  offer(lastMessage()),
  offer(word('crossing')),
  offer(waitMessage('clear')),
  offer(sendMessage('crossing')),
  offer(sendMessage('clear')),
  offer(move(100)),
];

/** The rule's seconds: waiting for the bus when robot A was there first is too slow. */
const RULE_SECONDS = 8;

const levels: Level[] = [
  {
    id: 'crossing-1',
    unit: PROJECT,
    title: 'Wait for “clear”',
    kind: 'build',
    story:
      'Robot A, yours, waits at the stop line of a crossing. Robot B is a bus on the other road, and its program is done: at a bus stop, a yellow card, it says “bus stop” and waits 2.5 seconds for passengers; then it says “crossing”, drives across and says “clear” when it is out. Buildings hide each robot from the other, so listen instead of looking. A guess such as “wait 2.5 seconds” works on one version of the mat and not on the other.',
    goal: 'Wait until robot B says “clear”, then drive to the Green house, never touching robot B.',
    label: 'Bus goes now',
    scene: busGoesNow(A_AT_LINE),
    trials: [busTrial(LISTEN_GOALS, crossing(true, A_AT_LINE))],
    start: A_AT_LINE,
    blocks: [offer(waitMessage('clear')), offer(move(100)), offer(wait(1))],
    program: [],
    goals: LISTEN_GOALS,
    best: 15,
    hints: [
      'Robot B’s program is done: press Robot B above the blocks to read it. Build robot A’s.',
      'First “wait until message clear”: robot A stays at its stop line until the bus says it is out of the crossing. Then drive across to the Green house.',
      'wait until message clear; move 870 mm.',
    ],
    solution: [waitMessage('clear'), move(A_HOME_FROM_LINE)],
    // A guess: right when the bus goes at once, too soon when it stops first. Its "wait until
    // message" comes too late to matter (the level asks for the block).
    blind: [wait(BUS_STOP_S), move(A_HOME_FROM_LINE), waitMessage('clear')],
    partner: partner(),
  },
  {
    id: 'crossing-2',
    unit: PROJECT,
    title: 'Say where you are',
    kind: 'build',
    story:
      'Now the bus is at its stop and robot A comes first. In 2.5 seconds the bus pulls out, and it cannot see robot A behind the building. Robot B obeys a rule: if the other robot is saying “crossing”, it waits until that robot says “clear”. So tell it where you are. A robot keeps sending its message until it sends another one.',
    goal: 'Send “crossing” before you go and “clear” when you are past, so the bus waits: both robots home, never touching.',
    scene: busAtItsStop(),
    start: A_BACK,
    blocks: [offer(sendMessage('crossing')), offer(sendMessage('clear')), offer(move(100))],
    program: [],
    goals: SAY_GOALS,
    best: 16,
    hints: [
      'Without a word, robot A is still in the crossing when the bus pulls out.',
      'Send “crossing” first. Then drive all the way to the Green house, and send “clear” there, so the bus can go.',
      'send message crossing; move 1116 mm; send message clear.',
    ],
    solution: sayIt(),
    // Silent: the bus pulls out while robot A is in the crossing.
    naive: [move(A_HOME_FROM_BACK)],
    partner: partner(),
  },
  {
    id: 'crossing-3',
    unit: PROJECT,
    title: 'Whoever says it first',
    kind: 'build',
    story:
      'Both robots now obey the same rule, as drivers at a crossing do. At its stop line a robot listens: if the other robot is saying “crossing”, it waits until it says “clear”. Then it says “crossing” itself, crosses, and says “clear” as soon as it is out. On one version of the mat the bus is already going; on the other it stops at its bus stop first, and robot A is there before it. Waiting for the bus every time is safe, but slow: both robots must be home within 8 seconds.',
    goal: 'Obey the rule at your stop line, and say “clear” as soon as you are out: both robots home within 8 seconds, never touching.',
    label: 'Bus goes now',
    scene: busGoesNow(),
    trials: [busTrial(HOMES)],
    start: A_BACK,
    blocks: RULE_BLOCKS,
    blockScale: 0.7,
    program: [],
    goals: HOMES,
    seconds: RULE_SECONDS,
    best: 23,
    hints: [
      'Drive to your stop line first, “move forward until D sees red”: that is where robot A decides.',
      'If last message = “crossing”, wait until message clear. Then send “crossing”, move 420 mm, which takes robot A out of the bus’s way, send “clear”, and drive on 450 mm to the Green house.',
      'move forward until D sees red; if last message = “crossing”: wait until message clear; send message crossing; move 420 mm; send message clear; move 450 mm.',
    ],
    solution: theRule(),
    // P5-2's way: it says "crossing" at the start and goes, into the bus that is already going.
    naive: sayIt(),
    // P5-1's way: safe, but it waits for a bus that comes after it, and is home too late.
    blind: waitForClear(),
    partner: partner(),
  },
  {
    id: 'crossing-4',
    unit: PROJECT,
    title: 'Both at once',
    kind: 'challenge',
    story:
      'Now both robots can reach their stop lines at the same moment. Each one listens, hears nothing, says “crossing” and goes: a message takes a moment to arrive, so neither hears the other in time. The robots agree a rule for a tie: the bus, robot B, goes first. Its program is the same as in P5-3. Change robot A’s so it lets the bus go in a tie, and still passes the other two versions within 8 seconds.',
    goal: 'Settle the tie: both robots home within 8 seconds on all three versions, never touching.',
    label: 'Both at once',
    scene: busGoesNow(A_AT_LINE),
    trials: [
      { label: 'Bus goes now', scene: busGoesNow(), goals: HOMES, start: A_BACK },
      { ...busTrial(HOMES), start: A_BACK },
    ],
    start: A_AT_LINE,
    blocks: [...RULE_BLOCKS, offer(wait(1))],
    blockScale: 0.7,
    program: [],
    goals: HOMES,
    seconds: RULE_SECONDS,
    best: 24,
    hints: [
      'Run P5-3’s program on “Both at once”: each robot listened at 0 s, heard nothing, said “crossing” and went. Each heard the other a moment later, when it was already going.',
      'Say “crossing” at your stop line, then wait 0.2 seconds, longer than a message takes to arrive, and listen again: if robot B is saying “crossing” too, wait until it says “clear”.',
      'move forward until D sees red; send message crossing; wait 0.2 seconds; if last message = “crossing”: wait until message clear; move 420 mm; send message clear; move 450 mm.',
    ],
    solution: tieSettled(),
    // P5-3's rule: in a tie both robots say "crossing" at 0 s, and both go.
    naive: theRule(),
    // Waiting for the bus every time: fine in a tie, too slow when robot A is there first.
    blind: waitForClear(),
    partner: partner(),
  },
  {
    id: 'crossing-5',
    unit: PROJECT,
    title: 'A crossing for real',
    kind: 'guide',
    story:
      'On the screen, robot B talks by radio. With one robot, you play robot B: a red card under the robot’s colour sensor D says “robot B is crossing”, and a green card slid on top of it says “clear”. Your robot watches for the cards, as P5-1’s robot listened for “clear”.',
    goal: 'Make a crossing on the floor, and run a program that stops at the red card and waits until you slide the green one under its sensor.',
    scene: busGoesNow(A_AT_LINE),
    start: A_AT_LINE,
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
        text: 'Cut a red card and a green card from paper, each about 10 × 15 cm. On a light floor, choose a crossing: two strips of tape or two rows of books for the roads help, but are not needed.',
      },
      {
        text: 'Lay the red card flat across the robot’s road, just before the crossing: it is the stop line, and it means “robot B is crossing”. Stand the robot 30 cm before it, facing it, with a metre of floor past the card.',
      },
      {
        // The handover keeps the claw robot as the program's robot, so its wheels drive the right
        // way (a program with no robot drives on A and B the other way round).
        text: 'On P5-1’s page, pick robot A and press On the real robot. On the Blocks page, press Open it. Put “move forward until D sees red” at the top, and in place of “wait until message clear” put “wait until” with “colour sensor D sees green” in it. Connect the hub and press Run. Does the robot stop with sensor D over the red card, and wait?',
        link: { href: '/learn/crossing-1', label: 'P5-1' },
      },
      {
        text: 'Count to three, then slide the green card on top of the red one, under sensor D, from the side: robot B has said “clear”. Does the robot go? Keep your fingers away from its wheels.',
      },
      {
        text: 'Run it again, and slide the green card in sooner or later. However long you wait, the robot waits too: that is listening, not guessing a time.',
      },
    ],
  },
];

export const ROBOTS_THAT_TALK: Project = {
  id: PROJECT,
  number: 5,
  title: 'Robots that talk',
  about:
    'Agree who goes first at a crossing, as cars and robots that share where they are do: wait for a message, say where you are, and obey one rule.',
  video: 'Robots that talk',
  realThing:
    'Cars and robots are beginning to talk to each other by radio. A car can send where it is, how fast it goes and which way, many times a second, so another car can hear it coming round a corner before anyone can see it. Robots that share a floor can take turns at a crossing in the same way: one says it is going through, the others wait until it says it has left, and all of them obey the same rule about who goes first.',
  program:
    'Two robots meet at a crossing with a building on every corner, so neither can see the other. Robot B, on the screen, is a bus with its program done; robot A is yours. Your robot waits for the bus’s “clear”, says “crossing” and “clear” itself, obeys the rule that whoever says “crossing” first goes first, and settles a tie, when both say it at the same moment.',
  need: 'No robot to start: every level runs in 3D on the screen. For real, one LEGO® SPIKE Prime robot is enough: the course’s claw robot as it is, its colour sensors looking down. The second large motor and the second colour sensor are in the SPIKE Prime Expansion Set; one colour sensor, the left one, works too. Robot B is only on the screen; for real, you play it with two paper cards, a red one and a green one, slid under the robot’s colour sensor. Tape or books for the roads help, but are not needed.',
  grownUps:
    'The project teaches messages between two programs that run at the same time: waiting for a message instead of guessing a time, saying where you are so that the other robot can wait, one rule that both robots obey to decide who goes first, and what happens when both decide at the same moment, because a message takes time to arrive. It takes about 45 minutes. Unit 15 (Two robots, one team) is best done first.',
  levels,
};
