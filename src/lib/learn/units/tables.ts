/**
 * Unit 13, Competition tables (ADR 0022, the special unit of 2026-12-05): jobs of the kinds past
 * WRO RoboMission Elementary and Junior seasons set, made for MatPilot's town. They are MatPilot's
 * own tables, not WRO's: a full-size table (2362 × 1143 mm, as WRO's mat) with walls round it,
 * two minutes a run, and a score sheet with points for each job, shown even when a run does not
 * pass. The kinds of job, as the seasons' game rules set them (wro-association.org, previous
 * challenges, 2014-2026):
 * - pieces that must stay where they are (nearly every season);
 * - a piece taken to the area of its colour, "completely in" for full points (most seasons);
 * - parking completely in an area at the end (2014-2023);
 * - a cue drawn at random before the run, read first and acted on later (2017, 2020, 2023);
 * - clearing pieces off a road or a square (2016, 2020, 2022, 2024);
 * - a piece the robot carries from the start (2016, 2021, 2022);
 * - parking in the other start area (2020, 2022);
 * - a surprise rule, given out on competition day (every season).
 */
import {
  call,
  closeClaw,
  colour,
  colourIs,
  colourSeen,
  compare,
  define,
  ifElse,
  move,
  offer,
  openClaw,
  repeat,
  repeatUntil,
  setNumber,
  setSpeed,
  setVariable,
  turn,
  variable,
} from '../blocks';
import type { Goal, Level, Unit } from '../level';
import { chain, type BlockState } from '../program';
import type { Parcel, Scene, Zone } from '../scene';
import { flag, zone } from './town';

/** A WRO table's mat, mm. */
export const TABLE_W = 2362;
export const TABLE_H = 1143;

/** A full-size table with walls round it. */
const table = (zones: Zone[], extra: Partial<Scene> = {}): Scene => ({
  widthMm: TABLE_W,
  heightMm: TABLE_H,
  walls: true,
  grid: false,
  zones,
  roads: [],
  parcels: [],
  obstacles: [],
  ...extra,
});

/** A piece for the claw (32 mm), as the mission's parcels. */
const piece = (id: string, label: string, colour: Parcel['colour'], xMm: number, yMm: number) =>
  ({ id, label, colour, xMm, yMm, sizeMm: 32, heightMm: 40, massG: 40 }) satisfies Parcel;

/** A piece that must stay where it is: a barrier, light enough to move if the robot hits it. */
const barrier = (id: string, label: string, xMm: number, yMm: number) =>
  ({ id, label, colour: 'orange', xMm, yMm, sizeMm: 40, heightMm: 60, massG: 60 }) satisfies Parcel;

/** A start area 300 mm square, the robot's middle at its middle. */
const startArea = (id: string, label: string, colour: Zone['colour'], x: number, y: number) =>
  zone(id, label, 'start', colour, x - 150, y - 150, 300, 300);

/** A card 100 × 80 mm under the colour sensors of a robot stopped with its middle at (x, y). */
const card = (id: string, label: string, colour: Zone['colour'], x: number, y: number) =>
  zone(id, label, 'plain', colour, x - 26, y - 40, 100, 80);

// --- 13-1 The score sheet ------------------------------------------------------------------

const FIRST: Scene = table(
  [
    startArea('start', 'start area', 'grey', 210, 570),
    zone('blue', 'Blue area', 'goal', 'blue', 1100, 450, 240, 240),
  ],
  {
    parcels: [
      piece('box', 'blue box', 'blue', 540, 570),
      barrier('gate-1', 'lower barrier', 900, 470),
      barrier('gate-2', 'upper barrier', 900, 670),
    ],
  },
);

const FIRST_GOALS: Goal[] = [
  { kind: 'parcel-in', parcel: 'box', zone: 'blue', points: 30 },
  { kind: 'parcel-inside', parcel: 'box', zone: 'blue', points: 20 },
  { kind: 'carried', parcel: 'box' },
  { kind: 'parcel-still', parcel: 'gate-1', points: 10, bonus: true },
  { kind: 'parcel-still', parcel: 'gate-2', points: 10, bonus: true },
  { kind: 'robot-inside', zone: 'start', points: 30, afterAJob: true },
];

// --- 13-2 Red ones out ---------------------------------------------------------------------

type Spot = 'red' | 'yellow';
const SPOT_X = [610, 1010, 1410] as const;
const SPOT_WORD: Record<Spot, string> = { red: 'Red', yellow: 'Yellow' };

/** Three pieces above the road, each with a card of its colour on the road below it. */
function redOnes(spots: readonly [Spot, Spot, Spot]): Scene {
  return table(
    [
      startArea('start', 'start area', 'grey', 210, 570),
      zone('recycling', 'recycling area', 'goal', 'purple', 450, 960, 1250, 183),
      ...spots.map((spot, i) =>
        card(`card-${i + 1}`, `${SPOT_WORD[spot]} card`, spot, SPOT_X[i]!, 570),
      ),
    ],
    {
      parcels: spots.map((spot, i) =>
        piece(`piece-${i + 1}`, `${spot} piece ${i + 1}`, spot, SPOT_X[i]!, 790),
      ),
    },
  );
}

const redGoals = (spots: readonly [Spot, Spot, Spot]): Goal[] => [
  ...spots.map((spot, i): Goal =>
    spot === 'red'
      ? { kind: 'parcel-in', parcel: `piece-${i + 1}`, zone: 'recycling', points: 30 }
      : { kind: 'parcel-still', parcel: `piece-${i + 1}`, points: 20, bonus: true },
  ),
  { kind: 'robot-inside', zone: 'start', points: 20, afterAJob: true },
];

/** Take the red piece above to recycling, and come back to the road. */
const TAKE_UP = [
  turn(-90),
  move(140),
  closeClaw(),
  move(250),
  openClaw(),
  move(390, 'BACKWARD'),
  turn(90),
];

// --- 13-3 Read the code first ---------------------------------------------------------------

type Code = 'blue' | 'green' | 'red';
const CODE_WORD: Record<Code, string> = { blue: 'Blue', green: 'Green', red: 'Red' };

/** The code card the robot reads first, the parcel further on, and an area of each colour. */
function codeScene(code: Code): Scene {
  return table(
    [
      startArea('start', 'start area', 'grey', 210, 570),
      card('code', `${CODE_WORD[code]} code card`, code, 460, 570),
      zone('blue', 'Blue area', 'goal', 'blue', 1190, 830, 240, 240),
      zone('green', 'Green area', 'goal', 'green', 1570, 450, 240, 240),
      zone('red', 'Red area', 'goal', 'red', 1190, 70, 240, 240),
    ],
    {
      parcels: [
        piece('parcel', 'parcel', 'yellow', 794, 570),
        barrier('gate-1', 'lower barrier', 1000, 440),
        barrier('gate-2', 'upper barrier', 1000, 700),
      ],
    },
  );
}

const codeGoals = (code: Code): Goal[] => [
  { kind: 'parcel-in', parcel: 'parcel', zone: code, points: 50 },
  { kind: 'parcel-inside', parcel: 'parcel', zone: code, points: 30 },
  { kind: 'carried', parcel: 'parcel' },
  { kind: 'parcel-still', parcel: 'gate-1', points: 10, bonus: true },
  { kind: 'parcel-still', parcel: 'gate-2', points: 10, bonus: true },
];

const isCode = (code: Code) => compare(variable('code'), colour(code.toUpperCase()));

// --- 13-4 Park in the other one -------------------------------------------------------------

const OTHER: Scene = table([
  startArea('green-start', 'green start area', 'green', 210, 250),
  startArea('blue-start', 'blue start area', 'blue', 210, 893),
  flag('checkpoint', 'checkpoint', 910, 570),
]);

const otherGoals = (park: 'green-start' | 'blue-start'): Goal[] => [
  { kind: 'visit', zone: 'checkpoint', points: 30 },
  { kind: 'robot-inside', zone: park, points: 50, afterAJob: true },
  { kind: 'no-bump', points: 20, bonus: true },
];

// --- 13-5 Clear the road --------------------------------------------------------------------

/** A fallen branch on the road: 60 mm, too big for the claw, light enough to push. */
const branch = (id: string, label: string, xMm: number) =>
  ({
    id,
    label,
    colour: 'green',
    xMm,
    yMm: 570,
    sizeMm: 60,
    heightMm: 40,
    massG: 50,
  }) satisfies Parcel;

const ROAD: Scene = table(
  [
    startArea('start', 'start area', 'grey', 400, 300),
    { ...zone('road', 'road', 'plain', 'grey', 275, 545, 1850, 50), hidden: true },
  ],
  {
    roads: [
      {
        points: [
          [300, 570],
          [2100, 570],
        ],
        widthMm: 50,
      },
    ],
    parcels: [
      branch('branch-1', 'first branch', 800),
      branch('branch-2', 'second branch', 1200),
      branch('branch-3', 'third branch', 1600),
      barrier('fence-1', 'left fence', 800, 820),
      barrier('fence-2', 'right fence', 1600, 820),
    ],
  },
);

const ROAD_GOALS: Goal[] = [
  { kind: 'parcel-off', parcel: 'branch-1', zone: 'road', points: 20 },
  { kind: 'parcel-off', parcel: 'branch-2', zone: 'road', points: 20 },
  { kind: 'parcel-off', parcel: 'branch-3', zone: 'road', points: 20 },
  { kind: 'parcel-still', parcel: 'fence-1', points: 10, bonus: true },
  { kind: 'parcel-still', parcel: 'fence-2', points: 10, bonus: true },
  { kind: 'robot-inside', zone: 'start', points: 20, afterAJob: true },
];

/** Push the branch above off the road, and come back. */
const CLEAR = [turn(-90), move(280), move(280, 'BACKWARD'), turn(90)];

// --- 13-6 Water where the fire is -----------------------------------------------------------

const ROOM_X = [700, 1100, 1500] as const;

/** Three rooms off the corridor; a fire alarm card in the corridor at the door of one. */
function fireScene(fire: 1 | 2 | 3): Scene {
  return table(
    [
      startArea('start', 'start area', 'grey', 300, 400),
      ...ROOM_X.map((x, i) =>
        zone(`room-${i + 1}`, `room ${i + 1}`, 'goal', 'blue', x - 130, 700, 260, 300),
      ),
      card('alarm', 'fire alarm', 'red', ROOM_X[fire - 1]!, 400),
    ],
    { parcels: [piece('water', 'water', 'blue', 380, 400)] },
  );
}

const fireGoals = (fire: 1 | 2 | 3): Goal[] => [
  { kind: 'parcel-in', parcel: 'water', zone: `room-${fire}`, points: 50 },
  { kind: 'parcel-inside', parcel: 'water', zone: `room-${fire}`, points: 30 },
  { kind: 'carried', parcel: 'water' },
  ...([1, 2, 3] as const)
    .filter((room) => room !== fire)
    .map((room): Goal => ({ kind: 'avoid', zone: `room-${room}`, points: 10, bonus: true })),
];

// --- 13-7 The surprise rule -----------------------------------------------------------------

export type Card = 'blue' | 'green';
const CARD_WORD: Record<Card, string> = { blue: 'Blue', green: 'Green' };
const STOP_X = [460, 860] as const;

/** Two parcels on cards, a Blue area above each and a Green area below. */
function surpriseScene(cards: readonly [Card, Card]): Scene {
  return table(
    [
      startArea('start', 'start area', 'grey', 210, 570),
      ...cards.map((each, i) =>
        card(`card-${i + 1}`, `${CARD_WORD[each]} card ${i + 1}`, each, STOP_X[i]!, 570),
      ),
      ...STOP_X.flatMap((x, i) => [
        zone(`blue-${i + 1}`, `Blue area ${i + 1}`, 'goal', 'blue', x - 120, 830, 240, 240),
        zone(`green-${i + 1}`, `Green area ${i + 1}`, 'goal', 'green', x - 120, 70, 240, 240),
      ]),
    ],
    {
      parcels: STOP_X.map((x, i) =>
        piece(`parcel-${i + 1}`, `parcel ${i + 1}`, 'yellow', x + 80, 570),
      ),
    },
  );
}

/** Today's surprise rule: a blue card sends its parcel to the Green area, a green one to the Blue. */
const surpriseGoals = (cards: readonly [Card, Card]): Goal[] => [
  ...cards.flatMap((each, i): Goal[] => [
    {
      kind: 'parcel-in',
      parcel: `parcel-${i + 1}`,
      zone: `${each === 'blue' ? 'green' : 'blue'}-${i + 1}`,
      points: 35,
    },
    { kind: 'carried', parcel: `parcel-${i + 1}` },
  ]),
  { kind: 'robot-inside', zone: 'start', points: 30, afterAJob: true },
];

export const upAndBack = (way: 'up' | 'down') =>
  way === 'up'
    ? [turn(-90), move(300), openClaw(), move(300, 'BACKWARD'), turn(90)]
    : [turn(90), move(300), openClaw(), move(300, 'BACKWARD'), turn(-90)];

/** The usual rule: blue up to the Blue area, green down to the Green area. */
export const USUAL_DELIVER = [
  closeClaw(),
  ifElse(colourIs('BLUE'), upAndBack('up'), upAndBack('down')),
];
const SURPRISE_DELIVER = [
  closeClaw(),
  ifElse(colourIs('GREEN'), upAndBack('up'), upAndBack('down')),
];
const SURPRISE_MAIN = [
  move(250),
  call('deliver'),
  move(400),
  call('deliver'),
  turn(180),
  move(650),
];

// --- Bonus: three stops --------------------------------------------------------------------

export type Three = readonly [Card, Card, Card];
const STOPS_3 = [460, 860, 1260] as const;

/** 13-7's road with a third stop: a card under each stop, a Blue area above, a Green one below. */
export function threeStops(cards: Three): Scene {
  return table(
    [
      startArea('start', 'start area', 'grey', 210, 570),
      ...cards.map((each, i) =>
        card(`card-${i + 1}`, `${CARD_WORD[each]} card ${i + 1}`, each, STOPS_3[i]!, 570),
      ),
      ...STOPS_3.flatMap((x, i) => [
        zone(`blue-${i + 1}`, `Blue area ${i + 1}`, 'goal', 'blue', x - 120, 830, 240, 240),
        zone(`green-${i + 1}`, `Green area ${i + 1}`, 'goal', 'green', x - 120, 70, 240, 240),
      ]),
    ],
    {
      parcels: STOPS_3.map((x, i) =>
        piece(`parcel-${i + 1}`, `parcel ${i + 1}`, 'yellow', x + 80, 570),
      ),
    },
  );
}

/** The usual rule: a blue card's parcel goes up to the Blue area, a green card's down. */
export const threeGoals = (cards: Three, ownDeliver = true): Goal[] => [
  ...cards.flatMap((each, i): Goal[] => [
    { kind: 'parcel-in', parcel: `parcel-${i + 1}`, zone: `${each}-${i + 1}`, points: 25 },
    { kind: 'carried', parcel: `parcel-${i + 1}` },
  ]),
  { kind: 'robot-inside', zone: 'start', points: 25, afterAJob: true },
  ...(ownDeliver ? [{ kind: 'uses', block: 'mp_func_call', name: 'deliver' } as const] : []),
];

/** Three stops' program: deliver at each stop, then park. */
export const THREE_MAIN = [
  move(250),
  call('deliver'),
  repeat(2, [move(400), call('deliver')]),
  turn(180),
  move(1050),
];

// --- 13-8 Full marks ----------------------------------------------------------------------

/** Everything at once: the code card, the parcel, the gate, a branch on a side road, parking. */
function finalScene(code: Card): Scene {
  return table(
    [
      startArea('start', 'start area', 'grey', 210, 570),
      card('code', `${CARD_WORD[code]} code card`, code, 460, 570),
      zone('blue', 'Blue area', 'goal', 'blue', 1190, 830, 240, 240),
      zone('green', 'Green area', 'goal', 'green', 1190, 70, 240, 240),
      { ...zone('side-road', 'side road', 'plain', 'grey', 1675, 275, 50, 590), hidden: true },
    ],
    {
      roads: [
        {
          points: [
            [1700, 300],
            [1700, 840],
          ],
          widthMm: 50,
        },
      ],
      parcels: [
        piece('parcel', 'parcel', 'yellow', 794, 570),
        barrier('gate-1', 'lower barrier', 1000, 440),
        barrier('gate-2', 'upper barrier', 1000, 700),
        branch('branch', 'branch', 1700),
      ],
    },
  );
}

const finalGoals = (code: Card): Goal[] => [
  { kind: 'parcel-in', parcel: 'parcel', zone: code, points: 30 },
  { kind: 'parcel-inside', parcel: 'parcel', zone: code, points: 10 },
  { kind: 'carried', parcel: 'parcel' },
  { kind: 'parcel-off', parcel: 'branch', zone: 'side-road', points: 20 },
  { kind: 'parcel-still', parcel: 'gate-1', points: 10, bonus: true },
  { kind: 'parcel-still', parcel: 'gate-2', points: 10, bonus: true },
  { kind: 'robot-inside', zone: 'start', points: 20, afterAJob: true },
];

const isCard = (each: Card) => compare(variable('code'), colour(each.toUpperCase()));

// --- 13-9 Bring the right tool --------------------------------------------------------------

type CardNumber = 1 | 2 | 3;
const NUMBER_CARD: Record<CardNumber, Code> = { 1: 'blue', 2: 'green', 3: 'red' };
/** The garages' doors on the road: 300, 600 and 900 mm from the start. */
const GARAGE_X = [510, 810, 1110] as const;

/** A card in the start area whose colour is a number, and a tool in each of three garages. */
function toolScene(n: CardNumber): Scene {
  return table(
    [
      startArea('start', 'start area', 'grey', 210, 570),
      card('card', `${CODE_WORD[NUMBER_CARD[n]]} card`, NUMBER_CARD[n], 210, 570),
      ...GARAGE_X.map((x, i) =>
        zone(`garage-${i + 1}`, `garage ${i + 1}`, 'plain', 'purple', x - 120, 760, 240, 240),
      ),
    ],
    {
      parcels: GARAGE_X.map((x, i) => piece(`tool-${i + 1}`, `tool ${i + 1}`, 'yellow', x, 870)),
    },
  );
}

const toolGoals = (n: CardNumber): Goal[] => [
  { kind: 'parcel-inside', parcel: `tool-${n}`, zone: 'start', points: 60 },
  { kind: 'carried', parcel: `tool-${n}` },
  ...([1, 2, 3] as const)
    .filter((each) => each !== n)
    .map((each): Goal => ({
      kind: 'parcel-still',
      parcel: `tool-${each}`,
      points: 10,
      bonus: true,
    })),
  { kind: 'robot-inside', zone: 'start', points: 20, afterAJob: true },
];

/** "repeat (a value) times", with blocks inside: a variable in the number's place. */
const repeatFor = (times: BlockState, body: readonly BlockState[] = []): BlockState => {
  const inside = chain(body);
  return {
    type: 'controls_repeat_ext',
    inputs: { TIMES: { block: times }, ...(inside ? { DO: { block: inside } } : {}) },
  };
};

/** Fetch the tool from the garage beside the robot, and face back along the road. */
const FETCH = [turn(-90), move(220), closeClaw(), move(220, 'BACKWARD'), turn(-90)];

const levels: Level[] = [
  {
    id: 'tables-1',
    unit: 'tables',
    title: 'The score sheet',
    kind: 'build',
    story:
      'A competition table: as big as WRO’s, with walls round it, and two minutes for a run. A judge scores the run from where everything ends, line by line on a score sheet: 50 points for the blue box in the Blue area (30 when only its middle is in), 10 for each barrier left where it is, and 30 for parking with the whole robot back in the start area.',
    goal: 'Carry the blue box into the Blue area, between the barriers without moving them, then park completely in the start area.',
    scene: FIRST,
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    blocks: [offer(move(100)), offer(closeClaw()), offer(openClaw())],
    program: [],
    goals: FIRST_GOALS,
    best: 5,
    seconds: 120,
    hints: [
      'Every line of the score sheet counts, even when the run does not pass: read your score after each run.',
      'Stop with the box between the open fingers, 80 mm ahead of the wheels: the box is 330 mm ahead of the robot’s middle.',
      'move 250 mm, close the claw, move 680 mm, open the claw, move backward 930 mm.',
    ],
    solution: [move(250), closeClaw(), move(680), openClaw(), move(930, 'BACKWARD')],
  },
  {
    id: 'tables-2',
    unit: 'tables',
    title: 'Red ones out',
    kind: 'challenge',
    story:
      'Three pieces stand above the road, and before each run a judge draws which are red. Red pieces go to the recycling area along the top wall; yellow ones must stay where they are. A card on the road below each piece has its colour.',
    goal: 'Take every red piece to the recycling area, leave the yellow one where it is, and park completely in the start area.',
    label: 'Red, yellow, red',
    scene: redOnes(['red', 'yellow', 'red']),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(repeat(3)),
      offer(ifElse()),
      offer(colourIs('RED')),
      offer(call('check')),
    ],
    blockScale: 0.7,
    program: [],
    defines: [define('check')],
    goals: redGoals(['red', 'yellow', 'red']),
    trials: [
      {
        label: 'Yellow, red, red',
        scene: redOnes(['yellow', 'red', 'red']),
        goals: redGoals(['yellow', 'red', 'red']),
      },
      {
        label: 'Red, red, yellow',
        scene: redOnes(['red', 'red', 'yellow']),
        goals: redGoals(['red', 'red', 'yellow']),
      },
    ],
    best: 15,
    seconds: 120,
    hints: [
      'The pieces are 400 mm apart, and the first card is 400 mm ahead. Fill in “check” to look at the card under the robot and take the piece up only if it is red.',
      'In “check”: if D sees red, turn left, move 140 mm, close the claw, move 250 mm, open the claw, move back 390 mm and turn right again.',
      'Program: repeat 3 times: move 400 mm, check. Then turn 180° and move 1200 mm back into the start area.',
    ],
    solution: [repeat(3, [move(400), call('check')]), turn(180), move(1200)],
    solutionDefines: [define('check', [ifElse(colourIs('RED'), TAKE_UP)])],
    // Takes the first version's pieces without looking at the cards.
    blind: [move(400), ...TAKE_UP, move(800), ...TAKE_UP, turn(180), move(1200)],
  },
  {
    id: 'tables-3',
    unit: 'tables',
    title: 'Read the code first',
    kind: 'challenge',
    story:
      'Before each run a judge puts down a code card: blue, green or red. It says which area the parcel goes to, but the robot passes the card long before it gets there. Read the card on the way, and remember it in the variable “code”.',
    goal: 'Read the code card, carry the parcel to the area of the code’s colour, and leave the barriers where they are.',
    label: 'Blue code',
    scene: codeScene('blue'),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    variables: ['code'],
    blocks: [
      offer(setVariable('code')),
      offer(colourSeen()),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(compare()),
      offer(variable('code')),
      offer(colour('BLUE')),
    ],
    blockScale: 0.65,
    program: [],
    goals: codeGoals('blue'),
    trials: [
      { label: 'Green code', scene: codeScene('green'), goals: codeGoals('green') },
      { label: 'Red code', scene: codeScene('red'), goals: codeGoals('red') },
    ],
    best: 22,
    par: true,
    seconds: 120,
    hints: [
      'The code card is 250 mm ahead, under the colour sensors. Stop on it and “set code to (colour sensor D colour)”.',
      'From the card, the parcel is 250 mm on; then 600 mm more brings it between the barriers to the crossing of the areas. Blue is up, red is down, green is straight on, each 300 mm.',
      'move 250 mm, set code to D’s colour, move 250 mm, close the claw, move 600 mm; if code = blue: turn left 90°, move 300 mm, open; else if code = green: move 300 mm, open; else: turn right 90°, move 300 mm, open.',
    ],
    solution: [
      move(250),
      setVariable('code', colourSeen()),
      move(250),
      closeClaw(),
      move(600),
      ifElse(
        isCode('blue'),
        [turn(-90), move(300), openClaw()],
        [ifElse(isCode('green'), [move(300), openClaw()], [turn(90), move(300), openClaw()])],
      ),
    ],
    blind: [move(250), move(250), closeClaw(), move(600), turn(-90), move(300), openClaw()],
  },
  {
    id: 'tables-4',
    unit: 'tables',
    title: 'Park in the other one',
    kind: 'build',
    story:
      'This table has two start areas, a green one and a blue one, and the judge draws which one the robot starts in. It must pass the checkpoint in the middle and park completely in the other start area. The colour sensors can see which area the robot is standing in.',
    goal: 'Pass the checkpoint, then park with the whole robot in the start area you did not start in.',
    label: 'Put down in the green area',
    scene: OTHER,
    start: { xMm: 210, yMm: 250, headingDeg: 0 },
    trials: [
      {
        label: 'Put down in the blue area',
        scene: OTHER,
        goals: otherGoals('green-start'),
        start: { xMm: 210, yMm: 893, headingDeg: 0 },
      },
    ],
    blocks: [offer(move(100)), offer(turn(90)), offer(ifElse()), offer(colourIs('GREEN'))],
    program: [],
    goals: otherGoals('blue-start'),
    best: 12,
    par: true,
    seconds: 120,
    hints: [
      'Look before moving: if D sees green, the robot is in the green area, down below; else it is in the blue one.',
      'The checkpoint is 700 mm on, halfway between the two areas; the areas’ middles are 643 mm apart.',
      'if D sees green: move 700 mm, turn left 90°, move 643 mm, turn left 90°, move 700 mm; else: the same with right turns.',
    ],
    solution: [
      ifElse(
        colourIs('GREEN'),
        [move(700), turn(-90), move(643), turn(-90), move(700)],
        [move(700), turn(90), move(643), turn(90), move(700)],
      ),
    ],
    blind: [move(700), turn(-90), move(643), turn(-90), move(700)],
  },
  {
    id: 'tables-5',
    unit: 'tables',
    title: 'Clear the road',
    kind: 'build',
    story:
      'A storm blew three branches onto the road. Push each one off, so that no part of it touches the road, but not so far that it moves a fence. Then park back in the start area. The branches are too big for the claw: the robot pushes them.',
    goal: 'Push the three branches off the road without moving the fences, then park completely in the start area.',
    scene: ROAD,
    start: { xMm: 400, yMm: 300, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(repeat(3)), offer(call('clear'))],
    program: [],
    defines: [define('clear')],
    goals: ROAD_GOALS,
    best: 10,
    seconds: 120,
    hints: [
      'The branches are 400 mm apart, and the first is 400 mm ahead. Fill in “clear” to push the branch above the robot off the road, then come back down.',
      'From the robot’s middle to the branch is 270 mm. Push 280 mm: the branch ends just above the road, well short of the fence.',
      'clear: turn left 90°, move 280 mm, move backward 280 mm, turn right 90°. Program: repeat 3 times: move 400 mm, clear; then turn 180° and move 1200 mm.',
    ],
    solution: [repeat(3, [move(400), call('clear')]), turn(180), move(1200)],
    solutionDefines: [define('clear', CLEAR)],
  },
  {
    id: 'tables-6',
    unit: 'tables',
    title: 'Water where the fire is',
    kind: 'challenge',
    story:
      'The robot starts with water in its claw, as WRO robots sometimes start with a piece on board. One of the three rooms has a fire, and the judge draws which: a red fire alarm card lies in the corridor at its door. Find it, and put the water inside that room. Keep out of the other rooms.',
    goal: 'Carry the water into the room whose door has the red card, and keep out of the other rooms.',
    label: 'Fire in room 2',
    scene: fireScene(2),
    start: { xMm: 300, yMm: 400, headingDeg: 0 },
    blocks: [
      offer(closeClaw()),
      offer(openClaw()),
      offer(move(100)),
      offer(turn(90)),
      offer(repeatUntil()),
      offer(colourIs('RED')),
    ],
    program: [],
    goals: fireGoals(2),
    trials: [
      { label: 'Fire in room 1', scene: fireScene(1), goals: fireGoals(1) },
      { label: 'Fire in room 3', scene: fireScene(3), goals: fireGoals(3) },
    ],
    best: 7,
    seconds: 120,
    hints: [
      'Close the claw on the water first. The doors are 400 mm apart, and the first is 400 mm ahead.',
      'Repeat until D sees red: move 400 mm. Then the robot is at the right door.',
      'close the claw; repeat until D sees red: move 400 mm; turn left 90°, move 400 mm, open the claw.',
    ],
    solution: [
      closeClaw(),
      repeatUntil(colourIs('RED'), [move(400)]),
      turn(-90),
      move(400),
      openClaw(),
    ],
    blind: [closeClaw(), move(800), turn(-90), move(400), openClaw()],
  },
  {
    id: 'tables-7',
    unit: 'tables',
    title: 'The surprise rule',
    kind: 'fix',
    story:
      'Competition morning! The judges hand out a surprise rule, as at every WRO competition: today, a blue card sends its parcel to the Green area, and a green card to the Blue area. This program was ready for the usual rule. You have a few minutes to change it.',
    goal: 'Change the program for the surprise rule: blue card to the Green area, green card to the Blue area. Then park in the start area.',
    label: 'Blue, then green',
    scene: surpriseScene(['blue', 'green']),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: SURPRISE_MAIN,
    defines: [define('deliver', USUAL_DELIVER)],
    goals: surpriseGoals(['blue', 'green']),
    trials: [
      {
        label: 'Green, then blue',
        scene: surpriseScene(['green', 'blue']),
        goals: surpriseGoals(['green', 'blue']),
      },
    ],
    best: 20,
    seconds: 120,
    hints: [
      'Only one thing has to change, inside “deliver”: which colour sends the parcel up.',
      'Up is the Blue area. Under today’s rule, which card’s parcel goes up?',
      'In deliver, change “D sees blue” to “D sees green”.',
    ],
    solution: SURPRISE_MAIN,
    solutionDefines: [define('deliver', SURPRISE_DELIVER)],
    blind: [
      move(250),
      closeClaw(),
      ...upAndBack('down'),
      move(400),
      closeClaw(),
      ...upAndBack('up'),
      turn(180),
      move(650),
    ],
  },
  {
    id: 'tables-8',
    unit: 'tables',
    title: 'Full marks',
    kind: 'challenge',
    story:
      'A whole table, as on competition day. Read the code card, carry the parcel through the gate to the area of the code’s colour, push the fallen branch off the side road, and park completely in the start area: 100 points, in two minutes. Every job left undone costs its points, so plan the whole run before you build it.',
    goal: 'Score 100: the parcel completely in the code’s area, the branch off the side road, both barriers where they are, and the whole robot back in the start area.',
    label: 'Blue code',
    scene: finalScene('blue'),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    variables: ['code'],
    blocks: [
      offer(setVariable('code')),
      offer(colourSeen()),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(compare()),
      offer(variable('code')),
      offer(colour('BLUE')),
    ],
    blockScale: 0.6,
    program: [],
    goals: finalGoals('blue'),
    trials: [{ label: 'Green code', scene: finalScene('green'), goals: finalGoals('green') }],
    best: 24,
    seconds: 120,
    hints: [
      'It is Read the code first (13-3) with a way home: deliver, come back to the crossing, and face the same way again before the next job.',
      'From the crossing, the branch is 390 mm ahead: push it 420 mm and it is off the side road. Then back up, turn round, and the start area is 1100 mm away.',
      'move 250 mm, set code to D’s colour, move 250 mm, close the claw, move 600 mm; if code = blue: turn left 90°, move 300 mm, open, move back 300 mm, turn right 90°; else: the same, turning right then left; move 420 mm, move back 420 mm, turn 180°, move 1100 mm.',
    ],
    solution: [
      move(250),
      setVariable('code', colourSeen()),
      move(250),
      closeClaw(),
      move(600),
      ifElse(isCard('blue'), upAndBack('up'), upAndBack('down')),
      move(420),
      move(420, 'BACKWARD'),
      turn(180),
      move(1100),
    ],
    blind: [
      move(250),
      move(250),
      closeClaw(),
      move(600),
      ...upAndBack('up'),
      move(420),
      move(420, 'BACKWARD'),
      turn(180),
      move(1100),
    ],
  },
  {
    id: 'tables-10',
    unit: 'tables',
    title: 'Bring the right tool',
    kind: 'challenge',
    story:
      'On this table a card’s colour is a number, as in WRO 2015, where each colour of cube meant how many balls to drop: blue is 1, green is 2, red is 3. The card in the start area says which garage the robot fetches its tool from. Turn the colour into a number in the variable “n”: then “n” can say how far to go there, and how far to come back.',
    goal: 'Bring the tool from the garage the card’s number says completely into the start area, and leave the other tools where they are.',
    label: 'Blue card: 1',
    scene: toolScene(1),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    variables: ['n'],
    blocks: [
      offer(setNumber('n', 1)),
      offer(variable('n')),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(repeat(3)),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
    ],
    blockScale: 0.65,
    program: [],
    goals: toolGoals(1),
    trials: [
      { label: 'Green card: 2', scene: toolScene(2), goals: toolGoals(2) },
      { label: 'Red card: 3', scene: toolScene(3), goals: toolGoals(3) },
    ],
    best: 19,
    seconds: 120,
    hints: [
      'First turn the card into a number: if D sees blue, set n to 1; else if D sees green, set n to 2; else set n to 3.',
      'The garages’ doors are 300 mm apart, the first 300 mm ahead: “repeat n times: move 300 mm” takes the robot to the right one, and the same again brings it back. Put the variable “n” into the repeat’s number.',
      'After the ifs: repeat n times: move 300 mm; turn left 90°, move 220 mm, close the claw, move back 220 mm, turn left 90°; repeat n times: move 300 mm; open the claw.',
    ],
    solution: [
      ifElse(
        colourIs('BLUE'),
        [setNumber('n', 1)],
        [ifElse(colourIs('GREEN'), [setNumber('n', 2)], [setNumber('n', 3)])],
      ),
      repeatFor(variable('n'), [move(300)]),
      ...FETCH,
      repeatFor(variable('n'), [move(300)]),
      openClaw(),
    ],
    // Fetches from garage 1 whatever the card says.
    blind: [move(300), ...FETCH, move(300), openClaw()],
  },
  {
    id: 'tables-9',
    unit: 'tables',
    title: 'A table for real',
    kind: 'guide',
    story:
      'A competition table at home: the size of WRO’s, walls round it, pieces drawn from a bag before each run, two minutes, and a score sheet. Do it with someone else as the judge.',
    goal: 'Run Read the code first (13-3) on a real table, scored and timed as at a competition.',
    scene: codeScene('blue'),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    blocks: [],
    program: [],
    goals: [],
    best: 0,
    hints: ['Tick each step when you have done it.', 'Ask a grown-up to be the judge.'],
    solution: [],
    steps: [
      {
        text: 'Pass level 13-3, Read the code first, on the screen.',
        link: { href: '/learn/tables-3', label: '13-3' },
      },
      {
        text: 'Mark out the table on a floor or a big table with masking tape: 2362 × 1143 mm, as WRO’s mat. Put walls round it, at least 50 mm high: planks, books or boxes.',
      },
      {
        text: 'On 13-3’s page, open Set it up for real and lay the areas out as the list says, with coloured paper. Make three code cards, 100 × 80 mm: blue, green and red, and the parcel and two barriers from LEGO bricks.',
      },
      {
        text: 'Before each run, the judge puts the three code cards in a bag and draws one, as WRO’s judges draw the random pieces. The robot starts completely inside the start area, and the judge times two minutes.',
      },
      {
        text: 'When the robot stops, the judge scores the run from where everything is, line by line: 50 for the parcel in the right area, 30 more when it is completely in, 10 for each barrier left where it is.',
      },
      {
        text: 'Do three runs and keep your best, as WRO ranks teams by their best run, and by time when scores are equal. Then let the judge write a surprise rule on a card, and change the program for it within a few minutes (13-7).',
        link: { href: '/learn/tables-7', label: '13-7' },
      },
    ],
  },
  {
    id: 'tables-11',
    unit: 'tables',
    title: 'Bonus: Three stops',
    kind: 'challenge',
    story:
      'A harder table for when the unit felt easy. Three parcels wait on the road, each on a card, and the cards are drawn before every run. A blue card’s parcel goes up to the Blue area above it, a green card’s down to the Green area below. Nothing is written for you this time: build the job once, inside “define deliver”, and let a loop take it to every stop. Then park.',
    goal: 'Take each parcel to the area of its card’s colour, using your own “deliver” block, and finish completely inside the start area.',
    label: 'Blue, green, blue',
    scene: threeStops(['blue', 'green', 'blue']),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(repeat(2)),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: [],
    defines: [define('deliver')],
    goals: threeGoals(['blue', 'green', 'blue']),
    trials: [
      {
        label: 'Green, blue, green',
        scene: threeStops(['green', 'blue', 'green']),
        goals: threeGoals(['green', 'blue', 'green']),
      },
      {
        label: 'Green, green, blue',
        scene: threeStops(['green', 'green', 'blue']),
        goals: threeGoals(['green', 'green', 'blue']),
      },
    ],
    best: 21,
    seconds: 120,
    hints: [
      'The stops are where 13-7’s were, with one more: the first 250 mm from the start, then every 400 mm. Each card is under the robot when its parcel is in the claw.',
      '“deliver” is 13-7’s, under the usual rule: close the claw, then if D sees blue: up and back, else: down and back. Up is turn left 90°, move 300 mm, open the claw, move back 300 mm, turn right 90°.',
      'Program: move 250 mm, deliver, then repeat 2 times: move 400 mm, deliver. Then turn 180° and move 1050 mm to park.',
    ],
    solution: THREE_MAIN,
    solutionDefines: [define('deliver', USUAL_DELIVER)],
    // The first version's ups and downs, without looking at the cards ("deliver", left empty,
    // is called only to count as used).
    blind: [
      call('deliver'),
      move(250),
      closeClaw(),
      ...upAndBack('up'),
      move(400),
      closeClaw(),
      ...upAndBack('down'),
      move(400),
      closeClaw(),
      ...upAndBack('up'),
      turn(180),
      move(1050),
    ],
  },
  {
    id: 'tables-12',
    unit: 'tables',
    title: 'Bonus: Against the clock',
    kind: 'fix',
    story:
      'WRO ranks teams with the same score by their time, so the fastest right run wins. This is Three stops, solved: it scores 100, but it takes about 30 seconds. Tonight’s judge allows 23. Make the robot quicker without losing a point.',
    goal: 'Score 100 on Three stops in 23 seconds or less.',
    label: 'Blue, green, blue',
    scene: threeStops(['blue', 'green', 'blue']),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    blocks: [
      offer(setSpeed(50)),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(repeat(2)),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: THREE_MAIN,
    defines: [define('deliver', USUAL_DELIVER)],
    goals: threeGoals(['blue', 'green', 'blue'], false),
    trials: [
      {
        label: 'Green, blue, green',
        scene: threeStops(['green', 'blue', 'green']),
        goals: threeGoals(['green', 'blue', 'green'], false),
      },
      {
        label: 'Green, green, blue',
        scene: threeStops(['green', 'green', 'blue']),
        goals: threeGoals(['green', 'green', 'blue'], false),
      },
    ],
    best: 22,
    seconds: 23,
    hints: [
      'The program is right: only its speed is the problem. Which block in Movement makes every move faster?',
      '“set movement speed to 50 %” at the very start changes every move after it. Try a bigger number, and watch the time on the score sheet.',
      'Put “set movement speed to 100 %” first. 70 % is not quite enough.',
    ],
    solution: [setSpeed(100), ...THREE_MAIN],
    solutionDefines: [define('deliver', USUAL_DELIVER)],
    // Fast, but the first version's ups and downs without looking at the cards.
    blind: [
      setSpeed(100),
      move(250),
      closeClaw(),
      ...upAndBack('up'),
      move(400),
      closeClaw(),
      ...upAndBack('down'),
      move(400),
      closeClaw(),
      ...upAndBack('up'),
      turn(180),
      move(1050),
    ],
  },
];

export const TABLES: Unit = {
  id: 'tables',
  number: 13,
  title: 'Competition tables',
  about:
    'Special: jobs like those of past WRO RoboMission seasons, on a full-size table with walls, a score sheet with points, random pieces drawn before each run, and two minutes for it all.',
  levels,
};
