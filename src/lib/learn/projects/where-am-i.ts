/**
 * Project 3, "Where am I?" (ADR 0033): episode 3 of MatPilot's tech clips. In a tunnel or an
 * underground car park a car's GPS cannot hear the satellites, so the car counts its way: how far
 * its wheels turned, and which way its gyro says it faces. The count's error grows the further it
 * goes, and a landmark whose place is known puts it right. The small version is unit 17's "Where
 * am I" blocks (ADR 0027): the navigator counts the robot's way; its robots drift, as real ones
 * do; and a black line whose place the program knows puts the count right.
 *
 * The robot is the course's claw robot as it is (D6 A): the navigator watches colour sensors D and
 * C, 24 mm ahead of the wheels and 16 mm to each side, for the lines. The claw is not used.
 *
 * The robots that drift (ADR 0027 D6, `Trial.drift`) are drawn from the course robot's drift,
 * never measured, so the typical 10 mm per metre and 2° per 90° (../../sim/drift.ts). With the
 * gyro, which the navigator turns on, what is left of a robot's error is almost all its distance:
 * it moves (1 + a) times as far as its wheels say. The seeds are chosen: robot 1 is nearly exact
 * (seed 26, a −0.05 %); robot 2's wheels count long (seed 183, a −2.53 %: it goes about 25 mm less
 * each metre than it counts); robot 3's count short (seed 220, a +2.78 %: about 28 mm more each
 * metre). That is two or three times the typical robot's: an unlucky robot, not an impossible one
 * (a 56 mm wheel 1.5 mm bigger than the program thinks).
 *
 * The numbers come from a trial in the simulation (2026-12-20; each program run on every version of
 * each level's mat; ADR 0033, "As built: project 3's levels"). The robot drives at the drive base's
 * own speed, about 195 mm/s; "wait until" looks every 10 ms, so it stops about 7 mm past its x:
 * - P3-1, counting to x > 1380 on an exact robot: it stops at x 1387, in the exit, at 6.5 s.
 * - P3-2, the given program counts to x > 2180: robot 1 stops at x 2188, robot 2 at x 2137, 51 mm
 *   short of where it thinks it is, and robot 3 runs into the barrier: it would have stopped about
 *   56 mm past its count. Counting to x > 2000 up to x > 2120 passes all three (robot 2 at x 1960
 *   to 2074, robot 3 at x 2059 to 2179); 2140 runs robot 3 into the barrier. 2080 (used): x 2088,
 *   2040 and 2143, robot 3's front 55 mm from the barrier, at 10.1 s.
 * - P3-3, counting alone to x > 2150: robot 2 stops at x 2103, 17 mm short of the charging spot,
 *   and robot 3 runs into the barrier. With "a line at x = 1800" the count is put right by −1, −42
 *   and +45 mm as the sensors cross the line, and the robots stop at x 2158, 2149 and 2167, in the
 *   spot (2120 to 2180), at 10.2 to 10.7 s; 2140 and 2160 pass as well. "drive to" is not offered:
 *   after a correction that puts the count forward it drives the distance it planned, so robot 3
 *   would run into the barrier before it turns back.
 * - P3-4, the car park: counting alone, robot 2 put down 45 mm low stops 35 mm from the bay (at
 *   x 2100, y 701) and robot 3 26 mm from it (x 2206); with only the line at x = 2050, robot 2 put
 *   down low stops 29 mm below it. With both lines the corrections are about −49 (x) and −46 (y)
 *   for robot 2 put down low, +51 (x) and +7 (y) for robot 3, and all three park, at 14.5 to
 *   16.3 s. Robot 3, put forward by its line, drives past the corner and turns back to it.
 */
import {
  compareTo,
  driveTo,
  faceTo,
  navLine,
  navStart,
  offer,
  startMoving,
  stopMoving,
  waitUntil,
  whereAmI,
} from '../blocks';
import type { Goal, Level } from '../level';
import type { BlockState } from '../program';
import type { Project } from '../projects';
import type { Obstacle, Road, Scene, Zone } from '../scene';
import { zone } from '../units/town';

const PROJECT = 'where-am-i';

/** The seeds of the three robots (ADR 0027 D6): nearly exact, counting long, counting short. */
const ROBOT_1 = 26;
const ROBOT_2 = 183;
const ROBOT_3 = 220;

const NO_BUMP: Goal = { kind: 'no-bump' };
const USES_WHERE: Goal = { kind: 'uses', block: 'mp_nav_where', name: 'where I am' };

// --- The tunnel ------------------------------------------------------------------------------

/** The lane's middle through a tunnel, y, on the one-lane mats. */
const LANE_Y = 300;
/** Half the tunnel's width inside its walls: the robot's half width, 63 mm, and 77 mm to spare. */
const TUNNEL_HALF_MM = 140;
const WALL_MM = 30;
const WALL_HEIGHT_MM = 120;

/** A tunnel from `fromX` to `toX` along the lane at `y`: its two walls. */
function tunnel(fromX: number, toX: number, y: number): Obstacle[] {
  const wall = (side: 'low' | 'high', at: number): Obstacle => ({
    id: `tunnel-${side}`,
    label: 'tunnel wall',
    xMm: (fromX + toX) / 2,
    yMm: at,
    lengthMm: toX - fromX,
    widthMm: WALL_MM,
    heightMm: WALL_HEIGHT_MM,
  });
  return [
    wall('low', y - TUNNEL_HALF_MM - WALL_MM / 2),
    wall('high', y + TUNNEL_HALF_MM + WALL_MM / 2),
  ];
}

/** Where the robot starts: at the tunnel's entrance, where it still knows where it is. */
const entrance = (x: number, y: number): Zone =>
  zone('entrance', 'entrance', 'start', 'grey', x - 120, y - 80, 240, 160);

/** A black line 20 mm wide from (x1, y1) to (x2, y2): a landmark. */
const line = (x1: number, y1: number, x2: number, y2: number): Road => ({
  points: [
    [x1, y1],
    [x2, y2],
  ],
  widthMm: 20,
});

const mat = (
  widthMm: number,
  heightMm: number,
  zones: Zone[],
  obstacles: Obstacle[],
  roads: Road[] = [],
): Scene => ({
  widthMm,
  heightMm,
  walls: false,
  grid: true,
  zones,
  roads,
  parcels: [],
  obstacles,
});

const START = { xMm: 150, yMm: LANE_Y, headingDeg: 0 } as const;
const KEEP_TRACK = navStart(START.xMm, START.yMm, START.headingDeg);

/** "start moving; wait until where I am: x > `x`; stop moving": counting the way to `x`. */
const countTo = (x: number): BlockState[] => [
  startMoving(),
  waitUntil(compareTo(whereAmI('X'), 'GT', x)),
  stopMoving(),
];

const COUNT_BLOCKS = [
  offer(startMoving()),
  offer(waitUntil()),
  offer(compareTo(undefined, 'GT', 1000)),
  offer(whereAmI('X')),
  offer(stopMoving()),
];

// --- P3-1: a short tunnel --------------------------------------------------------------------

/** The exit, from x 1300 to x 1480. */
const shortTunnel = () =>
  mat(
    1600,
    600,
    [entrance(150, LANE_Y), zone('exit', 'exit', 'goal', 'green', 1300, LANE_Y - 80, 180, 160)],
    tunnel(350, 1250, LANE_Y),
  );

// --- P3-2 and P3-3: a long tunnel, and a barrier after it ------------------------------------

/** The barrier's face, x: the robot's front, 92 mm ahead of its middle, must stop before it. */
const BARRIER_X = 2290;
const BARRIER: Obstacle = {
  id: 'barrier',
  label: 'barrier',
  xMm: BARRIER_X + 15,
  yMm: LANE_Y,
  lengthMm: 30,
  widthMm: 2 * TUNNEL_HALF_MM,
  heightMm: 100,
};
const longTunnel = (zones: Zone[], roads: Road[] = []) =>
  mat(2400, 600, [entrance(150, LANE_Y), ...zones], [...tunnel(350, 2050, LANE_Y), BARRIER], roads);

/** P3-2: the waiting area before the barrier, from x 1950 to x 2200, where the middle stops. */
const waitingScene = () =>
  longTunnel([zone('waiting', 'waiting area', 'goal', 'yellow', 1950, LANE_Y - 80, 250, 160)]);
const WAIT_GOALS: readonly Goal[] = [{ kind: 'robot-in', zone: 'waiting' }, NO_BUMP];
/** P3-2's program: it counts to 20 mm before the barrier, which only an exact robot can do. */
const RIGHT_UP_TO_IT = [KEEP_TRACK, ...countTo(2180)];

/** P3-3: the charging spot, 60 mm each way around x 2150, and the landmark across the tunnel. */
const LANDMARK_X = 1800;
const spotScene = () =>
  longTunnel(
    [zone('spot', 'charging spot', 'goal', 'blue', 2120, LANE_Y - 30, 60, 60)],
    [line(LANDMARK_X, LANE_Y - TUNNEL_HALF_MM, LANDMARK_X, LANE_Y + TUNNEL_HALF_MM)],
  );
const SPOT_GOALS: readonly Goal[] = [{ kind: 'robot-in', zone: 'spot' }, NO_BUMP];

// --- P3-4: out of the tunnel, into the car park ----------------------------------------------

const PARK_LANE_Y = 200;
const PARK_START = { xMm: 150, yMm: PARK_LANE_Y, headingDeg: 0 } as const;
const PARK_TRACK = navStart(PARK_START.xMm, PARK_START.yMm, PARK_START.headingDeg);
/**
 * The car park's lines: one up it at x 2050, and one across it at y 350, which the way up crosses
 * early, so that a robot that counts short is put forward only a little before it stops.
 */
const PARK_LINE_X = 2050;
const PARK_LINE_Y = 350;
const BAY_X = 2150;
const BAY_Y = 760;
const carPark = () =>
  mat(
    2400,
    900,
    [
      entrance(150, PARK_LANE_Y),
      zone('bay', 'parking space', 'goal', 'blue', BAY_X - 30, BAY_Y - 30, 60, 60),
    ],
    tunnel(350, 1950, PARK_LANE_Y),
    [line(PARK_LINE_X, 60, PARK_LINE_X, 860), line(2000, PARK_LINE_Y, 2300, PARK_LINE_Y)],
  );
const PARK_GOALS: readonly Goal[] = [{ kind: 'robot-in', zone: 'bay' }, NO_BUMP];
/** Along the tunnel to the corner, then up to the bay. */
const TO_THE_BAY = [driveTo(BAY_X, PARK_LANE_Y), driveTo(BAY_X, BAY_Y)];

const levels: Level[] = [
  {
    id: 'tunnel-1',
    unit: PROJECT,
    title: 'Count the way',
    kind: 'build',
    story:
      'In a tunnel, a car’s GPS cannot hear the satellites. So the car counts its way: how far its wheels have turned, and which way its gyro says it faces. Your robot counts the same way. At the tunnel’s entrance it still knows where it is: “keep track of where I am” says x 150, y 300. As it drives, “where I am: x (mm)” says how far across the mat it thinks it is. The green exit is from x 1300 to x 1480.',
    goal: 'Drive through the tunnel and stop in the exit, by where the robot thinks it is: when its x is more than 1380.',
    scene: shortTunnel(),
    start: START,
    blocks: COUNT_BLOCKS,
    program: [KEEP_TRACK],
    goals: [{ kind: 'robot-in', zone: 'exit' }, NO_BUMP, USES_WHERE],
    best: 6,
    par: true,
    hints: [
      '“start moving forward”, then “wait until …”, then “stop moving”.',
      'Put “where I am: x (mm)” into the comparison block, before the “>”, and type 1380 after it. Then put that into “wait until”.',
      'start moving forward; wait until where I am: x (mm) > 1380; stop moving.',
    ],
    solution: [KEEP_TRACK, ...countTo(1380)],
  },
  {
    id: 'tunnel-2',
    unit: PROJECT,
    title: 'The error grows',
    kind: 'fix',
    story:
      'A longer tunnel, with a barrier after it. Its face is at x 2290, and the robot’s front is about 90 mm ahead of its middle, so this program stops at x 2180, about 20 mm before the barrier. That is fine for robot 1. But no real robot is exact: robot 2 goes about 25 mm less each metre than its wheels count, and robot 3 about 28 mm more. The further a robot goes, the more its count is off. Watch the see-through robot: it is where the robot thinks it is.',
    goal: 'Stop all three robots in the yellow waiting area, without touching the barrier.',
    label: 'Robot 1',
    drift: ROBOT_1,
    scene: waitingScene(),
    trials: [
      { label: 'Robot 2', drift: ROBOT_2, scene: waitingScene(), goals: WAIT_GOALS },
      { label: 'Robot 3', drift: ROBOT_3, scene: waitingScene(), goals: WAIT_GOALS },
    ],
    start: START,
    blocks: COUNT_BLOCKS,
    program: RIGHT_UP_TO_IT,
    goals: WAIT_GOALS,
    best: 6,
    par: true,
    hints: [
      'Run it and watch robot 3: it thinks it is at x 2180, but it is further on, and hits the barrier.',
      'After 2 metres a robot can be 5 or 6 cm off, one way or the other. Leave room for that: stop sooner.',
      'Change 2180 to 2080: robot 3 then stops about 55 mm before the barrier, and robot 2 is still in the waiting area.',
    ],
    solution: [KEEP_TRACK, ...countTo(2080)],
    // Right up to the barrier, as only an exact robot can go.
    blind: RIGHT_UP_TO_IT,
  },
  {
    id: 'tunnel-3',
    unit: PROJECT,
    title: 'A landmark puts it right',
    kind: 'build',
    story:
      'The same tunnel, and now the charging spot is small: 60 mm long, before the barrier. Leaving room is not enough: after 2 metres robot 2 stops short of it, and robot 3 goes past it. Inside the tunnel, at x 1800, a black line crosses the road: a landmark whose place you know. Tell the robot with “a line at x = 1800”: when its colour sensors cross the line, it puts its count right.',
    goal: 'Stop all three robots on the blue charging spot, at x 2150, without touching the barrier.',
    label: 'Robot 1',
    drift: ROBOT_1,
    scene: spotScene(),
    trials: [
      { label: 'Robot 2', drift: ROBOT_2, scene: spotScene(), goals: SPOT_GOALS },
      { label: 'Robot 3', drift: ROBOT_3, scene: spotScene(), goals: SPOT_GOALS },
    ],
    start: START,
    blocks: [offer(navLine('X', 1000)), ...COUNT_BLOCKS],
    program: [KEEP_TRACK],
    goals: SPOT_GOALS,
    best: 7,
    par: true,
    hints: [
      'Put “a line at x = 1800 mm” under “keep track of where I am”. Then count the way, as in P3-1.',
      'Watch the see-through robot jump as the sensors cross the line: that is the count put right.',
      'keep track of where I am; a line at x = 1800 mm; start moving forward; wait until where I am: x (mm) > 2150; stop moving.',
    ],
    solution: [KEEP_TRACK, navLine('X', LANDMARK_X), ...countTo(2150)],
    // Counting alone: right for robot 1 only.
    blind: [KEEP_TRACK, ...countTo(2150)],
  },
  {
    id: 'tunnel-4',
    unit: PROJECT,
    title: 'Into the car park',
    kind: 'challenge',
    story:
      'Out of the tunnel, into an underground car park. This tunnel has no landmark, but the car park has two lines on its floor: one up it at x 2050, and one across it at y 350. The GPS at the entrance was a little off too, as GPS is: robot 2 starts 45 mm lower than it thinks. Park in the blue space, at x 2150, y 760.',
    goal: 'Park all three robots in the blue space, without touching the tunnel’s walls.',
    label: 'Robot 1',
    drift: ROBOT_1,
    scene: carPark(),
    trials: [
      {
        label: 'Robot 2, put down low',
        drift: ROBOT_2,
        start: { xMm: PARK_START.xMm, yMm: PARK_START.yMm - 45, headingDeg: 0 },
        scene: carPark(),
        goals: PARK_GOALS,
      },
      { label: 'Robot 3', drift: ROBOT_3, scene: carPark(), goals: PARK_GOALS },
    ],
    start: PARK_START,
    blocks: [
      offer(navLine('X', 1000)),
      offer(navLine('Y', 500)),
      offer(driveTo(1000, 200)),
      offer(faceTo(90)),
      ...COUNT_BLOCKS,
    ],
    program: [PARK_TRACK],
    goals: PARK_GOALS,
    best: 5,
    hints: [
      '“drive to” takes the robot to a place: first along the tunnel to x 2150, y 200, then up to the space.',
      'A line at x puts only x right, and a line at y only y. Robot 2 is off in both.',
      'Under “keep track of where I am”: a line at x = 2050 and a line at y = 350; then “drive to” x 2150 y 200, and “drive to” x 2150 y 760.',
    ],
    solution: [PARK_TRACK, navLine('X', PARK_LINE_X), navLine('Y', PARK_LINE_Y), ...TO_THE_BAY],
    // P3-3's lesson, half used: the line at x alone leaves robot 2 as low as it was put down.
    naive: [PARK_TRACK, navLine('X', PARK_LINE_X), ...TO_THE_BAY],
    // Counting alone: right for robot 1 only.
    blind: [PARK_TRACK, ...TO_THE_BAY],
  },
  {
    id: 'tunnel-5',
    unit: PROJECT,
    title: 'Find your way for real',
    kind: 'guide',
    story:
      'On the screen the floor is perfect, and only the levels’ robots are off. Every real robot is off in its own way. Measure how far off yours is after 1 metre, then put it right with a line of tape. The screen’s tunnel is twice as long; 1 metre fits a room.',
    goal: 'Run P3-3’s program on the real robot, made for 1 metre, with its landmark and without it, and see how far off each run stops.',
    scene: spotScene(),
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
        text: 'Find a straight way about 1.5 metres long on a smooth, light floor or table, or lay sheets of white card. Put a sticky note beside its start, and stand the robot with its wheels level with the note, facing along the way.',
      },
      {
        text: 'Lay a strip of black tape about 20 mm wide across the way, 650 mm ahead of the wheels: the landmark at x 800. Put a small square of paper 1000 mm ahead of the wheels: the charging spot at x 1150.',
      },
      {
        text: 'Pass P3-3 on the screen. On its page, press On the real robot. On the Blocks page, press Open it.',
        link: { href: '/learn/tunnel-3', label: 'P3-3' },
      },
      {
        text: 'Your way is shorter than the screen’s, so change two numbers: 1800 to 800, where the line is, and 2150 to 1150, where to stop.',
      },
      {
        text: 'Connect the hub and press Run. How far from the paper square does the middle of the robot, between its wheels, stop?',
      },
      {
        text: 'Drag “a line at x = 800 mm” out of the program, put the robot back on its start, and run it again. How far off does it stop now? That is your robot’s own error after 1 metre.',
      },
      {
        text: 'Put the line back and open the Monitor: each “@nav fix” line is the tape putting the count right, by so many millimetres.',
      },
    ],
  },
];

export const WHERE_AM_I: Project = {
  id: PROJECT,
  number: 3,
  title: 'Where am I?',
  about:
    'Know where you are without GPS, as a car does in a tunnel: count the way, and put the count right at a landmark.',
  video: 'Where am I?',
  realThing:
    'In a tunnel or an underground car park, a phone or a car cannot hear the GPS satellites. A car’s navigation can keep counting instead: how far its wheels have turned, and which way a gyroscope says it has turned, so the map still moves. But every count is a little off, and the error grows the further the car goes. A landmark whose place is known, such as a beacon on a tunnel’s wall or a marker on a warehouse’s floor, puts the count right again.',
  program:
    'Your robot counts its way as a car does, with unit 17’s navigator: its wheels say how far, its gyro which way, and its x and y are where it thinks it is. On a long way the count is off more and more, so you leave room for the error, or put it right at a black line whose place you know.',
  need: 'No robot to start: every level runs in 3D on the screen. For real, one LEGO® SPIKE Prime robot is enough: the course’s claw robot as it is, its two colour sensors looking down. The second large motor and the second colour sensor are in the SPIKE Prime Expansion Set; one colour sensor, the left one, works too. You also need black tape, and a straight way about 1.5 metres long on a light floor or white card.',
  grownUps:
    'The project teaches dead reckoning, working out a position from distance and direction, and why its error grows with the distance; then putting it right at landmarks, as cars, ships and robots do. It takes about 45 minutes. Unit 17 (Know where you are) is best done first.',
  levels,
};
