/**
 * Today's level (ADR 0055): a new Learn level every day, the same for every child, made in the
 * browser from the date alone. Nothing is asked of a server and nothing is chosen at random: the
 * weekday says which idea the level is about, and the week says which of that idea's mats, houses
 * and errands it has. So every level that can ever come is known now, and ./today.test.ts runs
 * them all through the simulation, as ./levels.test.ts runs the course's.
 *
 * The levels are the course's kind (./level.ts), on Parcel Town's mats, with the course's claw
 * robot: units 1 to 3 and 7 again, a little every day. Its words are phrases, said in the language
 * shown (`todayText`); the level itself carries the English, as every level does.
 */
import { english, phrase, sayPhrase, type Phrase } from '../i18n/phrase';
import type { WordKey, Words } from '../i18n/words';
import {
  closeClaw,
  colourIs,
  ifElse,
  move,
  moveUntil,
  offer,
  openClaw,
  repeat,
  turn,
} from './blocks';
import type { Goal, Level, Trial } from './level';
import type { BlockState } from './program';
import type { Parcel, Zone } from './scene';
import type { LevelText } from './texts';
import { depot, flag, town as scene, TOWN_H, TOWN_W, zone } from './units/town';

/** The first day there is a level for: a Monday. */
export const FIRST_DAY = '2026-12-28';

/** How many days the page offers, today's the last. */
export const DAYS_OFFERED = 7;

/** How many mats each weekday has before its first comes again. */
export const MATS = 26;

/** What each weekday's level is about, from Monday on. */
export const IDEAS = ['go', 'around', 'loop', 'line', 'mistake', 'claw', 'card'] as const;
export type Idea = (typeof IDEAS)[number];

/** The course's level that teaches a weekday's idea, for a child who has not met it yet. */
export const TAUGHT_BY: Readonly<Record<Idea, string>> = {
  go: 'moves-3',
  around: 'moves-5',
  loop: 'loops-1',
  line: 'sensors-1',
  mistake: 'moves-6',
  claw: 'claw-1',
  card: 'sensors-2',
};

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');

/** The date where the child is, as "2026-12-31". */
export const isoDay = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** How many days after the first one a date is; `null` for what is no date. */
export function dayNumber(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const at = Date.parse(`${iso}T00:00:00Z`);
  // "2027-02-31" is read as a day in March by some browsers, and not at all by others.
  if (Number.isNaN(at) || new Date(at).toISOString().slice(0, 10) !== iso) return null;
  return Math.round((at - Date.parse(`${FIRST_DAY}T00:00:00Z`)) / DAY_MS);
}

/** The day `number` days after the first one. */
export const dayAt = (number: number): string =>
  new Date(Date.parse(`${FIRST_DAY}T00:00:00Z`) + number * DAY_MS).toISOString().slice(0, 10);

/** The days the page offers on `today`, today's the last: seven, or fewer in the first week. */
export function daysOffered(today: string): string[] {
  const number = dayNumber(today);
  if (number === null || number < 0) return [];
  const first = Math.max(0, number - DAYS_OFFERED + 1);
  return Array.from({ length: number - first + 1 }, (_, k) => dayAt(first + k));
}

/** The day an address names, when it has come by `today`: a level never comes early. */
export function dayFrom(named: string | null, today: string): string {
  const number = named === null ? null : dayNumber(named);
  const last = dayNumber(today);
  return named !== null && number !== null && last !== null && number >= 0 && number <= last
    ? named
    : today;
}

/** A day's level's id, under which a learner's progress is kept (./progress.ts knows it). */
export const todayId = (iso: string): string => `today-${iso}`;
export const todayHref = (iso: string, today: string): string =>
  iso === today ? '/learn/today' : `/learn/today?day=${iso}`;

type Hue = 'green' | 'blue' | 'yellow' | 'red';
const HUES: readonly Hue[] = ['green', 'blue', 'yellow', 'red'];
/** What is brought to the house: as many as share no factor with the mats and the colours. */
const THINGS = ['letter', 'cake', 'book', 'toy', 'medicine', 'milk', 'bread'] as const;

const capital = (word: string) => `${word[0]!.toUpperCase()}${word.slice(1)}`;
/** A house's name on the mat, which the page says in its language (./texts/th-labels.json). */
const houseLabel = (hue: Hue) => `${capital(hue)} house`;
const houseWord = (hue: Hue) => phrase(`today.house.${hue}` as WordKey);
const hueWord = (hue: Hue) => phrase(`today.colour.${hue}` as WordKey);
/** The way a turn goes: positive is to the right, as Pybricks turns. */
const sideWord = (degrees: number) => phrase(degrees > 0 ? 'today.right' : 'today.left');

/** Where a robot stands and which way it looks (degrees, the MAT frame). */
type Pose = Level['start'];

/**
 * A mat laid out from where the robot starts: `along` is ahead of it and `left` to its left, in
 * millimetres. The same plan turned four ways and seen in a mirror is eight mats.
 */
function plan(start: Pose, mirror: boolean) {
  const angle = (start.headingDeg * Math.PI) / 180;
  const [ux, uy] = [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))];
  const side = mirror ? -1 : 1;
  const at = (along: number, left: number): readonly [number, number] => [
    start.xMm + along * ux - side * left * uy,
    start.yMm + along * uy + side * left * ux,
  ];
  return {
    at,
    /** Turning towards `left` (or its mirror image) by this much, as a turn block says it. */
    turnTo: (degrees: number) => -side * degrees,
    /** The rectangle between two corners given along and to the left. */
    box: (
      id: string,
      label: string,
      kind: Zone['kind'],
      colour: Zone['colour'],
      from: readonly [number, number],
      to: readonly [number, number],
    ): Zone => {
      const [ax, ay] = at(...from);
      const [bx, by] = at(...to);
      return zone(
        id,
        label,
        kind,
        colour,
        Math.min(ax, bx),
        Math.min(ay, by),
        Math.abs(ax - bx),
        Math.abs(ay - by),
      );
    },
  };
}

/** A house's yard, 200 × 200 mm, around a point: where the robot or the parcel must end. */
const house = (id: string, hue: Hue, [x, y]: readonly [number, number]): Zone =>
  zone(
    id,
    houseLabel(hue),
    'goal',
    hue,
    Math.round(x / 10) * 10 - 100,
    Math.round(y / 10) * 10 - 100,
    200,
    200,
  );

/** The robot's start area, with the robot along it. */
const startArea = (start: Pose): Zone =>
  start.headingDeg % 180 === 0
    ? depot(start.xMm, start.yMm)
    : zone('depot', 'Depot', 'start', 'grey', start.xMm - 80, start.yMm - 120, 160, 240);

/** What a day's idea gives of its level; the rest is the same for every day. */
type Made = Pick<
  Level,
  'kind' | 'scene' | 'start' | 'blocks' | 'program' | 'goals' | 'best' | 'solution'
> &
  Partial<Pick<Level, 'blockScale' | 'blind'>> & {
    readonly values: Readonly<Record<string, string | number | Phrase>>;
    /** The story, goal and hints, when they are not the idea's own (`today.<idea>.…`). */
    readonly words?: string;
    readonly label?: Phrase;
    readonly trials?: readonly (Omit<Trial, 'label'> & { readonly label: Phrase })[];
  };

interface Pick4 {
  /** Which of the idea's mats, 0 to 25. */
  readonly mat: number;
  /** The colours, the first one the house to go to. */
  readonly hues: readonly [Hue, Hue, Hue, Hue];
}

const MOVE_TURN = [offer(move(100)), offer(turn(90))];

/** Monday: turn to face the house and drive to it, past houses of other colours. */
function go({ mat, hues }: Pick4): Made {
  const angle = [45, 30, 60, 90, 120, 135, 150][mat % 7]! * (mat % 2 === 0 ? 1 : -1);
  const mm = 400 + 50 * ((mat * 3) % 8);
  const headingDeg = [0, 90, 180, -90][(mat >> 1) % 4]!;
  // Turning right by `angle` takes that much off the heading.
  const way = ((headingDeg - angle) * Math.PI) / 180;
  const [dx, dy] = [mm * Math.cos(way), mm * Math.sin(way)];
  // Where both the robot and the house are on the mat with room round them: the start as near
  // the middle of that room as the grid allows.
  const room = (size: number, d: number) =>
    Math.round((Math.max(150, 130 - d) + Math.min(size - 150, size - 130 - d)) / 200) * 100;
  const start: Pose = { xMm: room(TOWN_W, dx), yMm: room(TOWN_H, dy), headingDeg };
  const target = [start.xMm + dx, start.yMm + dy] as const;
  /** How far a point is from the way the robot drives. */
  const fromWay = (x: number, y: number) => {
    const t = Math.max(0, Math.min(1, ((x - start.xMm) * dx + (y - start.yMm) * dy) / mm ** 2));
    return Math.hypot(x - start.xMm - t * dx, y - start.yMm - t * dy);
  };
  const others: Zone[] = [];
  for (const [x, y] of [
    [150, 150],
    [1050, 750],
    [1050, 150],
    [150, 750],
    [600, 150],
    [600, 750],
  ] as const) {
    if (others.length === 1 + (mat % 2)) break;
    if (Math.hypot(x - target[0], y - target[1]) > 320 && fromWay(x, y) > 240) {
      others.push(house(`other-${others.length + 1}`, hues[others.length + 1]!, [x, y]));
    }
  }
  return {
    kind: 'build',
    scene: scene([startArea(start), house('house', hues[0], target), ...others]),
    start,
    blocks: MOVE_TURN,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'house' }],
    best: 2,
    solution: [turn(angle), move(mm)],
    values: { side: sideWord(angle), deg: Math.abs(angle), mm },
  };
}

/** The flower bed between the start and the house: along, round the corner, and there. */
function flowers(mat: number, hue: Hue) {
  const upright = mat % 2 === 1;
  const mirror = (mat >> 1) % 2 === 1;
  const back = (mat >> 2) % 2 === 1;
  // The mat is longer than it is wide, so its long way is along it.
  const long = [500, 700, 600, 800][mat >> 3]!;
  const short = [400, 450, 500][mat % 3]!;
  const [first, second] = upright ? [short, long] : [long, short];
  const headingDeg = upright ? (back ? -90 : 90) : back ? 180 : 0;
  // The corner the robot starts in: the way ahead and the way to its left are both free from it.
  const ahead = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], [-90]: [0, -1] }[headingDeg]!;
  const left = [-ahead[1]! * (mirror ? -1 : 1), ahead[0]! * (mirror ? -1 : 1)];
  const start: Pose = {
    xMm: ahead[0]! + left[0]! > 0 ? 200 : TOWN_W - 200,
    yMm: ahead[1]! + left[1]! > 0 ? 200 : TOWN_H - 200,
    headingDeg,
  };
  const { at, turnTo, box } = plan(start, mirror);
  return {
    first,
    second,
    corner: turnTo(90),
    start,
    scene: scene([
      startArea(start),
      box('flowers', 'flower bed', 'keep-out', 'red', [-60, 170], [first - 170, second + 60]),
      house('house', hue, at(first, second)),
    ]),
    goals: [
      { kind: 'robot-in', zone: 'house' },
      { kind: 'avoid', zone: 'flowers' },
    ] satisfies Goal[],
  };
}

/** The flower bed is red: the house behind it is not. */
const notRed = (hues: Pick4['hues']): Hue => (hues[0] === 'red' ? hues[1] : hues[0]);

/** Tuesday: the straight way to the house goes over the flowers. */
function around({ mat, hues }: Pick4): Made {
  const hue = notRed(hues);
  const { first, second, corner, ...made } = flowers(mat, hue);
  return {
    kind: 'build',
    ...made,
    blocks: MOVE_TURN,
    program: [],
    best: 3,
    solution: [move(first), turn(corner), move(second)],
    values: { house: houseWord(hue), a: first, side: sideWord(corner), b: second },
  };
}

const LOOP = { kind: 'uses', block: 'controls_repeat_ext', name: 'repeat' } as const satisfies Goal;
const LOOP_BLOCKS = [offer(move(100)), offer(turn(90)), offer(repeat(4))];

/** Wednesday's shapes (how many sides, and how long, mm) and stairs (steps, along, up). */
const SHAPES = [
  [4, 350],
  [3, 400],
  [6, 200],
  [4, 450],
  [3, 350],
  [4, 300],
  [6, 250],
  [3, 450],
  [4, 400],
] as const;
const STAIRS = [
  [3, 250, 200],
  [4, 200, 150],
  [3, 200, 200],
  [3, 250, 150],
] as const;

/** Wednesday: the same side again and again round a shape, or the same step up the stairs. */
function loop({ mat, hues }: Pick4): Made {
  if (mat >= 2 * SHAPES.length) {
    const nth = mat - 2 * SHAPES.length;
    const mirror = nth >= STAIRS.length;
    const back = nth % 2 === 1;
    const [times, a, b] = STAIRS[nth % STAIRS.length]!;
    const start: Pose = {
      xMm: back ? TOWN_W - 200 : 200,
      yMm: mirror !== back ? TOWN_H - 150 : 150,
      headingDeg: back ? 180 : 0,
    };
    const { at, turnTo } = plan(start, mirror);
    const flags = Array.from({ length: times - 1 }, (_, k) => at((k + 1) * a, (k + 1) * b));
    return {
      kind: 'build',
      words: 'stairs',
      scene: scene([
        startArea(start),
        ...flags.map(([x, y], k) => flag(`flag-${k + 1}`, `flag ${k + 1}`, x, y)),
        house('house', hues[0], at(times * a, times * b)),
      ]),
      start,
      blocks: LOOP_BLOCKS,
      program: [],
      goals: [
        ...flags.map((_, k): Goal => ({ kind: 'visit', zone: `flag-${k + 1}` })),
        { kind: 'robot-in', zone: 'house' },
        LOOP,
      ],
      best: 5,
      solution: [repeat(times, [move(a), turn(turnTo(90)), move(b), turn(turnTo(-90))])],
      values: {
        times,
        a,
        b,
        side: sideWord(turnTo(90)),
        other: sideWord(turnTo(-90)),
      },
    };
  }
  const mirror = mat % 2 === 1;
  const [sides, mm] = SHAPES[mat % SHAPES.length]!;
  // The shape's corners, from the start round to the left, and its middle on the mat's.
  const corners = [[0, 0]];
  for (let k = 0; k < sides - 1; k += 1) {
    const way = (k * 2 * Math.PI) / sides;
    const [x, y] = corners[k]!;
    corners.push([x! + mm * Math.cos(way), y! + mm * Math.sin(way)]);
  }
  const middle = (k: 0 | 1) => {
    const all = corners.map((corner) => corner[k]!);
    return (Math.min(...all) + Math.max(...all)) / 2;
  };
  const start: Pose = {
    xMm: Math.round((TOWN_W / 2 - middle(0)) / 50) * 50,
    yMm: Math.round((TOWN_H / 2 - (mirror ? -1 : 1) * middle(1)) / 50) * 50,
    headingDeg: 0,
  };
  const { at, turnTo } = plan(start, mirror);
  const flags = corners.slice(1).map(([along, left]) => at(along!, left!));
  return {
    kind: 'build',
    scene: scene([
      startArea(start),
      ...flags.map(([x, y], k) =>
        flag(`flag-${k + 1}`, `flag ${k + 1}`, Math.round(x / 10) * 10, Math.round(y / 10) * 10),
      ),
    ]),
    start,
    blocks: LOOP_BLOCKS,
    program: [],
    goals: [
      ...flags.map((_, k): Goal => ({ kind: 'visit', zone: `flag-${k + 1}` })),
      { kind: 'robot-in', zone: 'depot' },
      LOOP,
    ],
    best: 3,
    solution: [repeat(sides, [move(mm), turn(turnTo(360 / sides))])],
    values: {
      n: sides - 1,
      times: sides,
      a: mm,
      side: sideWord(turnTo(360 / sides)),
      deg: 360 / sides,
    },
  };
}

/** How far ahead of the robot's middle its colour sensors are, mm (./course-robot.ts). */
const SENSOR_AHEAD = 24;

/** Thursday: a line that is somewhere else each time, and the house beside it. */
function line({ mat, hues }: Pick4): Made {
  const [hue, colour] = hues;
  const mirror = mat % 2 === 1;
  const headingDeg = [0, 180][(mat >> 2) % 2]!;
  const near = 300 + 50 * (mat % 4);
  const far = near + 250 + 50 * ((mat >> 2) % 3);
  const mm = [250, 300, 350][Math.floor(mat / 3) % 3]!;
  const start: Pose = {
    xMm: headingDeg === 0 ? 150 : TOWN_W - 150,
    yMm: TOWN_H / 2,
    headingDeg,
  };
  const { at, turnTo, box } = plan(start, mirror);
  const version = (stop: number) => {
    const edge = stop + SENSOR_AHEAD;
    return {
      scene: scene([
        startArea(start),
        box('line', `${colour} line`, 'plain', colour, [edge, -120], [edge + 30, 120]),
        house('house', hue, at(stop, mm)),
      ]),
      goals: [{ kind: 'robot-in', zone: 'house' }] satisfies Goal[],
    };
  };
  const both = [
    { label: phrase('today.line.near'), stop: near },
    { label: phrase('today.line.far'), stop: far },
  ];
  if (mat % 5 === 0) both.reverse();
  const [first, second] = both as [(typeof both)[0], (typeof both)[0]];
  return {
    kind: 'build',
    ...version(first.stop),
    label: first.label,
    trials: [{ label: second.label, ...version(second.stop) }],
    start,
    blocks: [offer(moveUntil(colour.toUpperCase() as 'RED')), offer(move(100)), offer(turn(90))],
    program: [],
    best: 3,
    solution: [moveUntil(colour.toUpperCase() as 'RED'), turn(turnTo(90)), move(mm)],
    blind: [move(first.stop), turn(turnTo(90)), move(mm)],
    values: { colour: hueWord(colour), side: sideWord(turnTo(90)), b: mm },
  };
}

/** Friday: Tuesday's kind of way, in a program with one block wrong. */
function mistake({ mat, hues }: Pick4): Made {
  const hue = notRed(hues);
  // Other flowers than this week's Tuesday had.
  const { first, second, corner, ...made } = flowers((mat + 11) % MATS, hue);
  const wrong = (['first', 'turn', 'last'] as const)[mat % 3]!;
  const program: Readonly<Record<typeof wrong, readonly BlockState[]>> = {
    // Too short: the robot turns into the flowers.
    first: [move(first - 200), turn(corner), move(second)],
    // The other way.
    turn: [move(first), turn(-corner), move(second)],
    // Too short: it stops on the way.
    last: [move(first), turn(corner), move(second - 200)],
  };
  return {
    kind: 'fix',
    ...made,
    blocks: MOVE_TURN,
    program: program[wrong],
    best: 3,
    solution: [move(first), turn(corner), move(second)],
    values: {
      house: houseWord(hue),
      which: phrase(`today.mistake.${wrong}`),
      a: first,
      side: sideWord(corner),
      b: second,
    },
  };
}

/** How far ahead of the robot's middle a parcel is between the claw's fingers (unit 7), mm. */
const CLAW_AHEAD = 80;

/** Saturday: grab the parcel, carry it round the corner, let it go. */
function claw({ mat, hues }: Pick4): Made {
  const mirror = mat % 2 === 1;
  const headingDeg = [0, 180][(mat >> 1) % 2]!;
  const mm = [250, 300, 200, 350][mat % 4]!;
  const angle = [90, 60, 120, 45, 135][mat % 5]!;
  const carry = [250, 300, 200][mat % 3]!;
  const start: Pose = {
    xMm: headingDeg === 0 ? 200 : TOWN_W - 200,
    // Low (or high) on the mat: the way after the corner is long.
    yMm: mirror ? TOWN_H - 250 : 250,
    headingDeg,
  };
  // From the bottom left the free side is the left; from the bottom right, the right.
  const { at, turnTo } = plan(start, mirror !== (headingDeg === 180));
  const way = (angle * Math.PI) / 180;
  const end = carry + CLAW_AHEAD;
  const [px, py] = at(mm + CLAW_AHEAD, 0);
  const parcel: Parcel = {
    id: 'parcel',
    label: 'parcel',
    colour: hues[1],
    xMm: px,
    yMm: py,
    sizeMm: 32,
    heightMm: 40,
    massG: 40,
  };
  return {
    kind: 'build',
    scene: scene(
      [
        startArea(start),
        house('house', hues[0], at(mm + end * Math.cos(way), end * Math.sin(way))),
      ],
      { parcels: [parcel] },
    ),
    start,
    blocks: [offer(move(100)), offer(turn(90)), offer(closeClaw()), offer(openClaw())],
    blockScale: 0.7,
    program: [],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel', zone: 'house' },
      { kind: 'carried', parcel: 'parcel' },
    ],
    best: 5,
    solution: [move(mm), closeClaw(), turn(turnTo(angle)), move(carry), openClaw()],
    values: { a: mm, side: sideWord(turnTo(angle)), deg: angle, b: carry },
  };
}

/** Sunday: a card at the crossroads says which of two houses. */
function card({ mat, hues }: Pick4): Made {
  const [one, two] = hues;
  const mirror = mat % 2 === 1;
  const headingDeg = [0, 180, 90, -90][(mat >> 1) % 4]!;
  const flat = headingDeg % 180 === 0;
  const mm = (flat ? [250, 300, 350, 400, 450] : [200, 250, 300, 350])[mat % (flat ? 5 : 4)]!;
  const aside = (flat ? [250, 300] : [300, 350, 400])[mat % (flat ? 2 : 3)]!;
  const start: Pose = {
    xMm: flat ? (headingDeg === 0 ? 200 : TOWN_W - 200) : TOWN_W / 2,
    yMm: flat ? TOWN_H / 2 : headingDeg === 90 ? 170 : TOWN_H - 170,
    headingDeg,
  };
  const { at, turnTo, box } = plan(start, mirror);
  const version = (hue: Hue) => ({
    label: phrase('today.card.of', { colour: hueWord(hue) }),
    scene: scene([
      startArea(start),
      box(
        'card',
        `${capital(hue)} card`,
        'plain',
        hue,
        [mm + SENSOR_AHEAD - 50, -50],
        [mm + SENSOR_AHEAD + 50, 50],
      ),
      house('one', one, at(mm, aside)),
      house('two', two, at(mm, -aside)),
    ]),
    goals: [{ kind: 'robot-in', zone: hue === one ? 'one' : 'two' }] satisfies Goal[],
  });
  const first = version(one);
  const sees = colourIs(one.toUpperCase());
  return {
    kind: 'build',
    scene: first.scene,
    goals: first.goals,
    label: first.label,
    trials: [version(two)],
    start,
    blocks: [offer(move(100)), offer(turn(90)), offer(ifElse()), offer(sees)],
    blockScale: 0.7,
    program: [],
    best: 6,
    solution: [move(mm), ifElse(sees, [turn(turnTo(90))], [turn(turnTo(-90))]), move(aside)],
    blind: [move(mm), turn(turnTo(90)), move(aside)],
    values: {
      a: mm,
      colour: hueWord(one),
      side: sideWord(turnTo(90)),
      other: sideWord(turnTo(-90)),
      b: aside,
    },
  };
}

const MAKERS: Readonly<Record<Idea, (pick: Pick4) => Made>> = {
  go,
  around,
  loop,
  line,
  mistake,
  claw,
  card,
};

/** A day's level, and its words to say in any language. */
export interface TodayLevel {
  readonly iso: string;
  readonly idea: Idea;
  readonly level: Level;
  readonly said: {
    readonly title: Phrase;
    readonly story: Phrase;
    readonly goal: Phrase;
    readonly hints: readonly Phrase[];
    readonly label?: Phrase;
    readonly trials?: readonly Phrase[];
  };
}

/** The level of a day on or after the first one. */
export function todayLevel(iso: string): TodayLevel {
  const number = dayNumber(iso);
  if (number === null || number < 0) throw new Error(`There is no level for ${iso}.`);
  const weekday = number % 7;
  const week = Math.floor(number / 7);
  const idea = IDEAS[weekday]!;
  // 5 shares no factor with 26, so 26 weeks bring every mat once, and not in the order made.
  const mat = (week * 5 + weekday * 3) % MATS;
  const hue = (k: number) => HUES[(week + weekday + k) % HUES.length]!;
  const {
    values,
    words = idea,
    label,
    trials,
    ...made
  } = MAKERS[idea]({ mat, hues: [hue(0), hue(1), hue(2), hue(3)] });
  const all = {
    house: houseWord(hue(0)),
    thing: phrase(`today.thing.${THINGS[(week + weekday) % THINGS.length]!}`),
    ...values,
  };
  const key = (part: string) => phrase(`today.${words}.${part}` as WordKey, all);
  const said: TodayLevel['said'] = {
    title: key('title'),
    story: key('story'),
    goal: key('goal'),
    hints: [key('hint1'), key('hint2'), key('hint3')],
    ...(label ? { label } : {}),
    ...(trials ? { trials: trials.map((trial) => trial.label) } : {}),
  };
  return {
    iso,
    idea,
    said,
    level: {
      id: todayId(iso),
      unit: 'today',
      title: english(said.title),
      story: english(said.story),
      goal: english(said.goal),
      hints: said.hints.map(english),
      ...made,
      ...(label ? { label: english(label) } : {}),
      ...(trials
        ? { trials: trials.map((trial) => ({ ...trial, label: english(trial.label) })) }
        : {}),
    },
  };
}

/** Its words in the language of `words`, as the levels' tables hold them (./texts/index.ts). */
export function todayText({ said }: TodayLevel, words: Words): LevelText {
  const say = (each: Phrase) => sayPhrase(words, each);
  return {
    // Made from the same phrases as the English, so it never falls behind it.
    from: '',
    title: say(said.title),
    story: say(said.story),
    goal: say(said.goal),
    hints: said.hints.map(say),
    ...(said.label ? { label: say(said.label) } : {}),
    ...(said.trials ? { trials: said.trials.map(say) } : {}),
  };
}
