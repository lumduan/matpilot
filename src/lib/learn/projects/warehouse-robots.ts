/**
 * Project 4, "Warehouse robots" (ADR 0033): episode 4 of MatPilot's tech clips. In some big
 * warehouses nobody walks to fetch an order: a small robot drives under a whole shelf, lifts it and
 * brings it to a packer who stays in one place. It knows where it is by counting its way, as a car
 * in a tunnel does (project 3), and a camera underneath reads codes on the floor that put the count
 * right. The small version is unit 17's "Where am I" blocks (ADR 0027): "drive to" from place to
 * place in the aisles, a black line across an aisle as a shelf's floor code, robots that drift, and
 * a card at a junction for a traffic rule.
 *
 * One robot only (the maintainer's rule of 2026-12-20): the course's claw robot as it is (D6 A),
 * the claw (E) holding the shelf and colour sensor D, 24 mm ahead of the wheels and 16 mm to the
 * left, reading the codes and the card. Our robot cannot slide under a shelf, so the shelf is made
 * small: unit 7's parcel, a box the claw holds, called "shelf B" (the maintainer's Q2, 2026-12-21).
 * The other robot of P4-4 is only an object on the mat, "a parked robot".
 *
 * The mat, 2000 × 1200 mm in the MAT frame, with a faint line every 100 mm and no walls: three
 * racks (x 800 to 1700, at y 300-400, 700-800 and 1100-1200) make aisles A, B and C (y 0-300,
 * 400-700, 800-1100), with a cross-aisle at x 400-800 and an end aisle at x 1700-2000. Shelves A,
 * B and C stand at x 900 in their aisles. The robot starts on charger 1, (1850, 350), facing up,
 * where its count is right; the packer's tray is at aisle B's far left, in front of the people's
 * area (x 0-100, y 400-700). A count off by a share of the distance is off by that share of the
 * way since it was last right, so the charger is on the far side from the tray: a robot that came
 * back near its start would arrive almost right, whatever its drift (the proposal's trial, run 1).
 * The racks (`no-bump`), the other shelves (`parcel-still`) and the people's area (`avoid`) force
 * the one-way route, in at the end aisle and out along aisle B (the maintainer's rule of
 * 2026-12-13: with nothing in the way, any route passes).
 *
 * The robots that drift are project 3's (ADR 0027 D6, `Trial.drift`): robot 1 nearly exact (seed
 * 26, a −0.05 %), robot 2's wheels count long (seed 183, a −2.53 %: it goes about 25 mm less each
 * metre than it counts), robot 3's count short (seed 220, a +2.78 %: about 28 mm more each metre).
 *
 * The numbers come from runs in the simulation (2026-12-21; each program on every version of each
 * level's mat; ADR 0033, "As built: project 4's levels"):
 * - P4-1, by the count on an exact robot: the robot stops at x 988 and grips the shelf, and the
 *   shelf lands at x 213 in the big tray (x 110 to 280) at 11.3 s.
 * - P4-2, the same program on the three robots: robot 2 stops at x 1010, 22 mm short of where it
 *   thinks it is, with the middle of its wheels 110 mm from the shelf at its closest, and the claw
 *   closes on air until the 30 s are up; robots 1 and 3 pass. Stopping at the code passes all
 *   three at 11.1 to 11.2 s, the shelf landing at x 214, 249 and 162 (robots 1, 2, 3).
 * - P4-3, the small tray (x 170 to 240): stopping at the code alone, robot 2 drops the shelf at
 *   x 249, 9 mm short of the tray, and robot 3 at x 162, 8 mm past it (the robot drives towards
 *   −x into the tray: 2026-12-21, the two words had been swapped). With "a line at x = 960"
 *   the count is put right by 0, +20 and −28 mm as sensor D stops on the code, and the shelf lands
 *   at x 214, 229 and 185, at 11.0 to 11.3 s. The proposal's tray, x 175 to 245, is 5 mm further
 *   right; P4-4 needs the 5 mm (its red robot 3 lands at x 178), so both levels have this one.
 * - P4-4, the small tray on six versions: the solution passes all six, at 15.2 to 15.5 s (green)
 *   and 24.8 to 25.1 s (red), the shelf landing at x 178 to 229 and the robot ending on charger 2.
 *   Both codes are needed: without lines, the green robots 2 and 3 land at x 249 and 162 and the
 *   red robot 3 at x 150; with the line at x = 960 alone the red robot 3 lands at x 150; with the
 *   line at x = 840 alone the green robot 3 is put back 26 mm in the middle of its leg to the tray
 *   and turns back over the people's area (R1 below). In the green versions the robot crosses the
 *   code at x 840 with the shelf after its correction at x 960, and is put right by only −4 to
 *   +6 mm, too little to turn back. Each guess fails three versions: always aisle B bumps into the
 *   parked robot on every red card (at 4.3 to 4.5 s), and always the long way on every green card
 *   (at 6.4 to 6.5 s). Without "move backward" the open fingers drag the shelf out of the tray as
 *   the robot turns to the charger, on five versions of six.
 *
 * Limits found by the trial (the episode's proposal, 2026-12-21, section 5), which the levels keep
 * clear of:
 * 1. "drive to" turns back after a correction found in the middle of a leg (R1): it drives the
 *    distance it planned, then turns round to cover the error, and with the shelf in the claw near
 *    the tray that turn swings the shelf. A line at y = 650 in the cross-aisle made robot 2 push
 *    the shelf away in P4-4. So the only codes are the shelf's own, where the robot stops to pick
 *    it up, before the leg to the tray is planned (no navigator change, Q4).
 * 2. The claw grips with about ±10 mm sideways: robot 3 failed to grip with a 12 mm sideways
 *    offset after a 400 mm leg up the end aisle. So the robot starts at y 350, and the leg up to
 *    aisle B is 200 mm.
 * 3. "move until the line" stops at the first black line, so a landmark between the robot and the
 *    shelf's code would stop it early: no code or landmark sits on the way in.
 * 4. "drive to" places the robot's middle, and the claw holds the shelf about 85 mm ahead (as
 *    17-6 says): the shelf's code is 60 mm from it on the side the robot comes from, so the robot
 *    stops with the shelf about 90 mm ahead of its wheels, between the open fingers.
 */
import {
  closeClaw,
  colourIs,
  driveTo,
  faceTo,
  ifElse,
  move,
  moveUntil,
  navLine,
  navStart,
  offer,
  openClaw,
} from '../blocks';
import type { Goal, Level, Trial } from '../level';
import type { BlockState } from '../program';
import type { Project } from '../projects';
import type { Obstacle, Parcel, Road, Scene, Zone } from '../scene';
import { zone } from '../units/town';

const PROJECT = 'warehouse-robots';

/** The seeds of the three robots (ADR 0027 D6), project 3's: nearly exact, long, short. */
const ROBOT_1 = 26;
const ROBOT_2 = 183;
const ROBOT_3 = 220;

const MAT_W = 2000;
const MAT_H = 1200;
/** The middle of each aisle, y. */
const AISLE_Y = { A: 150, B: 550, C: 950 } as const;
/** Where the shelves stand in their aisles, x. */
const SHELF_X = 900;
/**
 * Shelf B's floor codes: a black line 20 mm wide across aisle B, 60 mm from the shelf on each side
 * the robot comes from (60 mm was best in the trial, run 3; 55 and 65 pass too).
 */
const CODE_RIGHT_X = 960;
const CODE_LEFT_X = 840;

/** A rack along an aisle: 900 mm long, from x 800 to 1700, 100 mm deep, 120 mm tall. */
const rack = (id: string, yLow: number): Obstacle => ({
  id,
  label: 'rack',
  xMm: 1250,
  yMm: yLow + 50,
  lengthMm: 900,
  widthMm: 100,
  heightMm: 120,
});
const RACKS = [rack('rack-1', 300), rack('rack-2', 700), rack('rack-3', 1100)];

/** A shelf, made small: unit 7's parcel, 32 mm and 40 g, which the claw holds. */
const shelf = (letter: 'A' | 'B' | 'C', colour: Parcel['colour'], y: number): Parcel => ({
  id: `shelf-${letter}`,
  label: `shelf ${letter}`,
  colour,
  xMm: SHELF_X,
  yMm: y,
  sizeMm: 32,
  heightMm: 40,
  massG: 40,
});
const SHELF_A = shelf('A', 'yellow', AISLE_Y.A);
const SHELF_B = shelf('B', 'blue', AISLE_Y.B);
const SHELF_C = shelf('C', 'yellow', AISLE_Y.C);

/** A floor code across aisle B at `x`: 260 mm long, inside the aisle. */
const code = (x: number): Road => ({
  points: [
    [x, AISLE_Y.B - 130],
    [x, AISLE_Y.B + 130],
  ],
  widthMm: 20,
});

/** Where the robot starts, on charger 1, facing up the end aisle; its count is right here. */
const START = { xMm: 1850, yMm: 350, headingDeg: 90 } as const;
const KEEP_TRACK = navStart(START.xMm, START.yMm, START.headingDeg);

const CHARGER_1 = zone('charger-1', 'charger 1', 'start', 'grey', 1760, 270, 180, 160);
/** Charger 2, by the packer: where the robot goes after its job in P4-4. */
const CHARGER_2 = zone('charger-2', 'charger 2', 'goal', 'grey', 150, 70, 200, 160);
const PEOPLE = zone('people', 'people’s area', 'keep-out', 'orange', 0, 400, 100, 300);
/** The packer's tray, on aisle B's line at its far left: big in P4-1 and P4-2. */
const BIG_TRAY = zone('tray', 'packer’s tray', 'goal', 'green', 110, 470, 170, 160);
/** P4-3's and P4-4's tray, 70 × 60 mm: the shelf's middle must end at x 170 to 240. */
const SMALL_TRAY = zone('tray', 'packer’s tray', 'goal', 'green', 170, 520, 70, 60);

/**
 * The card, y: under sensor D when the robot is at (1850, 450) facing up (D at y 474, robots 2 and
 * 3 at 472 and 477), off it at the start (D at y 374) and once the robot faces aisle B at y 550 (D
 * at y 529 to 540).
 */
const CARD_Y = 400;
const CARD_H = 100;

interface Warehouse {
  readonly tray: Zone;
  /** P4-4's card at the end aisle, under sensor D at (1850, 450), and the parked robot. */
  readonly booked?: 'B' | 'C';
}

/** The warehouse: P4-1 to P4-3 with all three shelves; P4-4 with shelf B only and a booked aisle. */
function warehouse({ tray, booked }: Warehouse): Scene {
  const parked: Obstacle[] = booked
    ? [
        {
          id: 'parked',
          label: 'parked robot',
          xMm: 1300,
          yMm: AISLE_Y[booked],
          lengthMm: 180,
          widthMm: 130,
          heightMm: 100,
        },
      ]
    : [];
  // Red: aisle B is booked. Green: aisle C is.
  const card: Zone[] = booked
    ? [
        booked === 'B'
          ? zone('card', 'red card', 'plain', 'red', 1780, CARD_Y, 140, CARD_H)
          : zone('card', 'green card', 'plain', 'green', 1780, CARD_Y, 140, CARD_H),
      ]
    : [];
  return {
    widthMm: MAT_W,
    heightMm: MAT_H,
    walls: false,
    grid: true,
    zones: [CHARGER_1, CHARGER_2, tray, PEOPLE, ...card],
    roads: booked ? [code(CODE_RIGHT_X), code(CODE_LEFT_X)] : [code(CODE_RIGHT_X)],
    parcels: booked ? [SHELF_B] : [SHELF_A, SHELF_B, SHELF_C],
    obstacles: [...RACKS, ...parked],
  };
}

const NO_BUMP: Goal = { kind: 'no-bump' };
const USES_DRIVE_TO: Goal = { kind: 'uses', block: 'mp_nav_drive_to', name: 'drive to' };
const DELIVERED: readonly Goal[] = [
  { kind: 'parcel-in', parcel: 'shelf-B', zone: 'tray' },
  { kind: 'carried', parcel: 'shelf-B' },
  { kind: 'parcel-still', parcel: 'shelf-A' },
  { kind: 'parcel-still', parcel: 'shelf-C' },
  { kind: 'avoid', zone: 'people' },
  NO_BUMP,
];

/** The three robots on the same mat: robot 1 is the level's own version. */
const robots = (scene: () => Scene, goals: readonly Goal[]): Trial[] => [
  { label: 'Robot 2', drift: ROBOT_2, scene: scene(), goals },
  { label: 'Robot 3', drift: ROBOT_3, scene: scene(), goals },
];

// --- P4-1 and P4-2: fetch shelf B -------------------------------------------------------------

/** Where the robot's middle stops to grip shelf B by its count: 88 mm right of the shelf. */
const PICK_X = SHELF_X + 88;
/** Where the robot's middle goes to put the shelf in the tray: the shelf ends about 85 mm ahead. */
const DROP_X = 300;

/** Up the end aisle to aisle B: 200 mm, so the robot is still straight when it turns in. */
const INTO_AISLE_B = driveTo(START.xMm, AISLE_Y.B);
/** P4-1's way: by the count alone. */
const BY_THE_COUNT: BlockState[] = [
  KEEP_TRACK,
  INTO_AISLE_B,
  driveTo(PICK_X, AISLE_Y.B),
  closeClaw(),
  driveTo(DROP_X, AISLE_Y.B),
  openClaw(),
];
/** P4-2's way: stop at the shelf's floor code. */
const BY_THE_CODE: BlockState[] = [
  KEEP_TRACK,
  INTO_AISLE_B,
  faceTo(180),
  moveUntil('LINE', 'D'),
  closeClaw(),
  driveTo(DROP_X, AISLE_Y.B),
  openClaw(),
];

const bigScene = () => warehouse({ tray: BIG_TRAY });
const smallScene = () => warehouse({ tray: SMALL_TRAY });

const FETCH_BLOCKS = [offer(driveTo(1000, 550)), offer(closeClaw()), offer(openClaw())];
const CODE_BLOCKS = [offer(faceTo(180)), offer(moveUntil('LINE', 'D')), ...FETCH_BLOCKS];

// --- P4-4: the booked aisle -------------------------------------------------------------------

/** Aisle B is free (green): in along it, as in P4-2. */
const FREE_WAY: BlockState[] = [INTO_AISLE_B, faceTo(180)];
/** Aisle B is booked (red): up to aisle C, along it to the cross-aisle, down to aisle B. */
const LONG_WAY: BlockState[] = [
  driveTo(START.xMm, AISLE_Y.C),
  driveTo(600, AISLE_Y.C),
  driveTo(600, AISLE_Y.B),
  faceTo(0),
];
/** Where sensor D is over the card. */
const OVER_THE_CARD = driveTo(START.xMm, 450);
/** Both of shelf B's codes, so the count is put right whichever side the robot comes from. */
const BOTH_CODES = [navLine('X', CODE_RIGHT_X), navLine('X', CODE_LEFT_X)];
/** The pick-up, the tray, then let go, back away so the fingers clear the shelf, and charge. */
const PICK_AND_CHARGE: BlockState[] = [
  moveUntil('LINE', 'D'),
  closeClaw(),
  driveTo(DROP_X, AISLE_Y.B),
  openClaw(),
  move(100, 'BACKWARD'),
  driveTo(250, 150),
];
/** P4-4's program with `way` in the middle: the card read, or one way whatever the card. */
const bookedProgram = (way: readonly BlockState[]): BlockState[] => [
  KEEP_TRACK,
  ...BOTH_CODES,
  OVER_THE_CARD,
  ...way,
  ...PICK_AND_CHARGE,
];

const BOOKED_GOALS: readonly Goal[] = [
  { kind: 'parcel-in', parcel: 'shelf-B', zone: 'tray' },
  { kind: 'carried', parcel: 'shelf-B' },
  { kind: 'avoid', zone: 'people' },
  NO_BUMP,
  { kind: 'robot-in', zone: 'charger-2' },
];
const green = () => warehouse({ tray: SMALL_TRAY, booked: 'C' });
const red = () => warehouse({ tray: SMALL_TRAY, booked: 'B' });

const levels: Level[] = [
  {
    id: 'shelf-1',
    unit: PROJECT,
    title: 'Bring me shelf B',
    kind: 'build',
    story:
      'An order has come in for something on shelf B. In a robot warehouse the shelf comes to the packer, not the packer to the shelf. A real warehouse robot slides under the shelf and lifts it; ours cannot, so shelf B is a shelf made small: a box the claw can hold. The robot starts on charger 1, at x 1850, y 350, facing up. Shelf B stands in aisle B, at x 900, y 550, and the packer’s tray is at the far end of the aisle. Never drive into the people’s area.',
    goal: 'Bring shelf B to the packer’s tray with “drive to”, without touching the racks or the other shelves.',
    scene: bigScene(),
    start: START,
    blocks: FETCH_BLOCKS,
    program: [KEEP_TRACK],
    goals: [...DELIVERED, USES_DRIVE_TO],
    best: 6,
    hints: [
      'A slant from the charger runs into a rack: first drive up the end aisle to x 1850, y 550, then along aisle B.',
      '“drive to” takes the middle of the robot, between its wheels, to a place, and the claw holds the shelf about 88 mm ahead of it. The shelf is at x 900, so drive to x 988 in its aisle, then close the claw.',
      '“drive to” x 1850 y 550, then x 988 y 550; close the claw; “drive to” x 300 y 550; open the claw.',
    ],
    solution: BY_THE_COUNT,
  },
  {
    id: 'shelf-2',
    unit: PROJECT,
    title: 'Every robot is a little off',
    kind: 'fix',
    story:
      'This program fetches shelf B by the robot’s count. That is fine for robot 1. But no real robot is exact, as project 3 showed: robot 2 goes about 25 mm less each metre than its wheels count, so it stops short of the shelf and closes the claw on air. Real warehouse robots read codes on the floor. There is one in front of shelf B: a black line across aisle B, 60 mm before the shelf. Let the code, not the count, say where to stop.',
    goal: 'Bring shelf B to the packer’s tray with all three robots.',
    label: 'Robot 1',
    drift: ROBOT_1,
    scene: bigScene(),
    trials: robots(bigScene, DELIVERED),
    start: START,
    blocks: CODE_BLOCKS,
    program: BY_THE_COUNT,
    goals: DELIVERED,
    best: 7,
    hints: [
      'Run it and watch robot 2: it thinks it has reached x 988, but it is about 2 cm short, and the claw closes on air.',
      'In aisle B, turn to face the shelf (180°), then “move forward until D sees the line”: the robot stops at the code, with the shelf between its fingers, whatever its count says.',
      '“drive to” x 1850 y 550; “turn to face” 180°; “move forward until D sees the line”; close the claw; “drive to” x 300 y 550; open the claw.',
    ],
    solution: BY_THE_CODE,
    // By the count, as given: right for robots 1 and 3 only.
    blind: BY_THE_COUNT,
  },
  {
    id: 'shelf-3',
    unit: PROJECT,
    title: 'The code puts the count right',
    kind: 'build',
    story:
      'The packer’s tray is small now, 7 cm, right in front of the people’s area. Stopping at the code gets every robot to the shelf, but their counts are still off, and robots 2 and 3 drop the shelf beside the tray. The shelf’s floor code is at a place the program knows, x 960. Say so with “a line at x = 960”, and as sensor D stops on it, each robot’s count is put right before it carries the shelf to the tray.',
    goal: 'Bring shelf B into the small tray with all three robots.',
    label: 'Robot 1',
    drift: ROBOT_1,
    scene: smallScene(),
    trials: robots(smallScene, DELIVERED),
    start: START,
    blocks: [offer(navLine('X', 1000)), ...CODE_BLOCKS],
    program: [KEEP_TRACK],
    goals: DELIVERED,
    best: 8,
    hints: [
      'Put “a line at x = 960 mm” under “keep track of where I am”. Then fetch the shelf as in P4-2.',
      'Watch the see-through robot jump as sensor D stops on the code: that is the count put right, before the robot carries the shelf to the tray.',
      '“keep track of where I am”; “a line at x = 960 mm”; “drive to” x 1850 y 550; “turn to face” 180°; “move forward until D sees the line”; close the claw; “drive to” x 300 y 550; open the claw.',
    ],
    solution: [KEEP_TRACK, navLine('X', CODE_RIGHT_X), ...BY_THE_CODE.slice(1)],
    // P4-2's answer: the code says where to stop, but nothing puts the count right.
    blind: BY_THE_CODE,
  },
  {
    id: 'shelf-4',
    unit: PROJECT,
    title: 'The booked aisle',
    kind: 'challenge',
    story:
      'In a real warehouse a computer books stretches of the floor for each robot, so two never meet. Another robot has booked part of an aisle, and is parked there. The planner’s card at the end aisle, under sensor D when the robot is at x 1850, y 450, says which: red means aisle B is booked, so go round by aisle C and the cross-aisle, and come at shelf B from the other side; green means aisle C is booked, and aisle B is free. Shelf B has a floor code on each side: x 960 from the right, x 840 from the left, and the tray is as small as in P4-3. Deliver the shelf, back away from it, and go and charge on charger 2, by the packer.',
    goal: 'Read the card, take the free way, bring shelf B to the tray, then park on charger 2.',
    label: 'Green card',
    scene: green(),
    trials: [
      { label: 'Red card', scene: red(), goals: BOOKED_GOALS },
      { label: 'Green card, robot 2', drift: ROBOT_2, scene: green(), goals: BOOKED_GOALS },
      { label: 'Red card, robot 2', drift: ROBOT_2, scene: red(), goals: BOOKED_GOALS },
      { label: 'Green card, robot 3', drift: ROBOT_3, scene: green(), goals: BOOKED_GOALS },
      { label: 'Red card, robot 3', drift: ROBOT_3, scene: red(), goals: BOOKED_GOALS },
    ],
    start: START,
    blocks: [
      offer(ifElse()),
      offer(colourIs('RED', 'D')),
      offer(navLine('X', 1000)),
      ...CODE_BLOCKS,
      offer(move(100, 'BACKWARD')),
    ],
    program: [KEEP_TRACK],
    goals: BOOKED_GOALS,
    best: 18,
    seconds: 60,
    hints: [
      '“drive to” x 1850 y 450 puts sensor D over the card. Then “if D sees red …, else …”.',
      'Red: up to aisle C (y 950), along it to the cross-aisle at x 600, down to aisle B, and turn to face 0°: the code at x 840 is then ahead. Green: as in P4-3. Tell the robot where both codes are, x 960 and x 840.',
      'After the tray: open the claw, move backward 100 mm so the fingers let go of the shelf, then “drive to” x 250 y 150, charger 2.',
    ],
    solution: bookedProgram([ifElse(colourIs('RED', 'D'), LONG_WAY, FREE_WAY)]),
    // A guess: always aisle B, which runs into the parked robot when the card is red.
    blind: bookedProgram(FREE_WAY),
    // The other guess: always the long way, which runs into it when the card is green.
    naive: bookedProgram(LONG_WAY),
  },
  {
    id: 'shelf-5',
    unit: PROJECT,
    title: 'A warehouse for real',
    kind: 'guide',
    story:
      'On the screen the floor is perfect, and only the levels’ robots are off. Every real robot is off in its own way. Set out aisle B on the floor with tape and boxes, fetch a real shelf B with P4-3’s program, and see how much the floor code puts right.',
    goal: 'Run P4-3’s program on the real robot, with “a line at x = 960” and without it, and see where the shelf lands each time.',
    scene: smallScene(),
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
        text: 'On a light floor, or white card about 2 × 1.2 metres, set out aisle B: two rows of boxes, the racks, 30 cm apart and about 90 cm long, with a book in each so it cannot slide. Put a sticky note, charger 1, 15 cm to the right of the rows’ right end and 20 cm below the aisle’s middle. Stand the robot on it, straight, facing up.',
      },
      {
        text: 'Lay a strip of black tape about 20 mm wide across the aisle, 89 cm to the left of the robot’s middle: the floor code at x 960. Make shelf B, two 2 × 4 LEGO bricks side by side, four layers high, each layer turned a quarter turn from the one below, and stand it in the middle of the aisle, 6 cm past the tape.',
      },
      {
        text: 'Put a 7 cm square of paper, the packer’s tray, in the middle of the aisle, 165 cm to the left of the robot’s middle, and a coloured sheet, the people’s area, just past it.',
      },
      {
        text: 'Open the claw wide by hand. Pass P4-3 on the screen; on its page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run. Does the shelf land in the paper square? If the claw pushes it away, move the shelf so it sits between the open fingers when the robot stops.',
        link: { href: '/learn/shelf-3', label: 'P4-3' },
      },
      {
        text: 'Drag “a line at x = 960 mm” out of the program, put the robot and the shelf back, and run it again. How far off does the shelf land now? That is your robot’s own error.',
      },
      {
        text: 'Put the line back and open the Monitor: the “@nav fix x 960” line is the tape putting the count right, by so many millimetres.',
      },
    ],
  },
];

export const WAREHOUSE_ROBOTS: Project = {
  id: PROJECT,
  number: 4,
  title: 'Warehouse robots',
  about:
    'Bring a shelf to the packer, as warehouse robots do: places on a grid, a code on the floor that puts the count right, and a traffic rule.',
  video: 'Warehouse robots',
  realThing:
    'In some big warehouses nobody walks to fetch an order. A small robot drives under a whole shelf, lifts it a few centimetres and brings it to a packer who stays in one place. The robot knows where it is by counting its way, as a car does in a tunnel, and a camera underneath it reads codes on the floor, about a metre apart, that put the count right. A computer hands out stretches of the floor to each robot, so two never meet, and when a robot’s battery runs low it drives to a charger by itself.',
  program:
    'Your robot cannot slide under a shelf, so the shelf is made small: a box it holds in its claw. It drives from place to place with unit 17’s navigator. It stops at shelf B by the black line in front of it, the shelf’s floor code, rather than by its count, and lets the code put its count right, so robots that are each a little off all bring the shelf to the packer’s tray. Then a card at the end of the aisles says which aisle another robot has booked.',
  need: 'No robot to start: every level runs in 3D on the screen. For real, one LEGO® SPIKE Prime robot is enough: the course’s claw robot as it is, its colour sensors looking down. The second large motor and the second colour sensor are in the SPIKE Prime Expansion Set; one colour sensor, the left one, works too. The rest are everyday things: black tape, a few boxes as racks, eight 2 × 4 LEGO bricks as the shelf, a paper square as the tray, and a red and a green paper card. The other robot in P4-4 is only on the screen.',
  grownUps:
    'The project teaches places as coordinates and planning a route on a grid, a sensor that puts a count right (the floor codes warehouse robots read), an if for a traffic rule, and keeping out of the people’s area. It takes about 45 to 60 minutes. Units 7 (The claw) and 17 (Know where you are) are best done first, and project 3 helps.',
  levels,
};
