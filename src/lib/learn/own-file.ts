/**
 * A made level's file, `<name>.matpilot-level.json` (ADR 0023 D6): the level's data and when it
 * was saved. A shared file is someone else's data, so everything in it is checked as it is read:
 * the lengths of its words, the number of its pieces, the mat's size, every piece on the mat,
 * every goal's zone and parcel, and its programs' blocks. A file that fails is refused, with the
 * reason in words. The same check, more forgiving, reads the levels kept in this browser.
 */
import { tapeProblems, type ControllerMoment, type ControllerTape } from '../controller/tape';
import { MAX_RECORDING_MS } from '../controller/recorder';
import { XBOX_BUTTONS, type XboxButtonName } from '../controller/xbox';
import { LIST_BLOCKS } from '../blocks/names';
import { LEVEL_FILES } from '../github/files';
import { videoAt } from '../videos';
import type { Goal } from './level';
import { OWN_BLOCKS, allowedTypes, cleanProgram, notOffered, ownBlock } from './own-blocks';
import { guidePage, type OwnStep } from './own-guide';
import { EARLIER_NAME, isFunctionName, isVariableName, sameName } from './own-names';
import { fromBefore, keptProgram, namesColourPorts, swapColourPorts } from './old-ports';
import { say, type Said } from './said';
import {
  OWN_ID,
  OWN_LIMITS,
  SCENE_COLOURS,
  definedNames,
  fingerprint,
  fitScene,
  withoutProof,
  type OwnKind,
  type OwnLevel,
  type OwnPrediction,
  type OwnStart,
  type OwnVersion,
} from './own-level';
import { blocksIn, type WorkspaceState } from './program';
import type { Obstacle, Parcel, Road, Scene, SceneColour, Zone, ZoneKind } from './scene';

export const LEVEL_FILE_FORMAT = 'matpilot-level';
/**
 * The newest version this page reads and writes. Version 2 (ADR 0023, amended) adds versions of
 * the mat and predict levels; version 3, recordings, blocks of your own and guides (D14-D16);
 * version 4, the competition tables' goals and points (D17); version 5, unit 14's: "at the same
 * time", the hub's light, and the goals "ends by itself" and "the light changes" (D18); version 6,
 * unit 16's blocks: "when …", "stop the program", start and stop moving, "wait until" (D19);
 * version 7, a guide's step that links to one of MatPilot's own videos (ADR 0034 D5), and the
 * "Where am I" blocks (ADR 0023, decided 2026-12-21); version 8, a program that names a colour
 * sensor, since the course robot's left one moved to port D (ADR 0022 D5, amended 2026-12-23);
 * version 9, the list blocks (ADR 0041 D8); version 10, names in any language for its blocks of
 * your own and its variables (ADR 0046). A level is written in the lowest version that holds it,
 * so a page loaded before opens it.
 */
export const LEVEL_FILE_VERSION = 10;
export const LEVEL_FILE_EXTENSION = LEVEL_FILES.extension;
/** Larger than any made level (two programs of the most blocks, and the words). */
export const MAX_LEVEL_FILE_BYTES = 1_000_000;

export type ReadLevel =
  | { readonly ok: true; readonly level: OwnLevel }
  /** Why not, in English, and to say in the language shown (ADR 0029 step 2d). */
  | { readonly ok: false; readonly message: string; readonly said: Said };

/** A file that cannot be read, for this reason. */
const cannot = (said: Said): ReadLevel => ({ ok: false, message: say(said), said });

/** The blocks a version 3 file brings (D14, D15): a page from before does not know them. */
const VERSION_3_BLOCKS: readonly string[] = [
  'functions',
  'forever',
  'controller-drive',
  'controller-motor',
];

/** The goals a version 4 file brings (D17): a page from before does not know them. */
const VERSION_4_GOALS: readonly Goal['kind'][] = ['parcel-inside', 'parcel-off', 'parcel-still'];

/** The blocks and goals a version 5 file brings (D18): a page from before does not know them. */
const VERSION_5_BLOCKS: readonly string[] = ['at-once', 'light'];
const VERSION_5_GOALS: readonly Goal['kind'][] = ['ends', 'light-blinks'];

/** The blocks a version 6 file brings (D19): a page from before does not know them. */
const VERSION_6_BLOCKS: readonly string[] = ['start-stop', 'wait-until', 'when', 'stop-program'];

/**
 * The "Where am I" blocks (ADR 0027, Learn unit 17), offered by made levels since 2026-12-09 while
 * files stayed version 6: a page that reads version 6 may predate them, and every page that reads
 * version 7 (since 2026-12-16) knows them (ADR 0023, decided 2026-12-21).
 */
const VERSION_7_BLOCKS: readonly string[] = [
  'nav-start',
  'nav-line',
  'nav-drive-to',
  'nav-face',
  'nav-where',
];

/** The blocks a version 9 file brings (ADR 0041 D8): a page from before does not know them. */
const VERSION_9_BLOCKS: readonly string[] = ['lists'];
const LIST_TYPES: ReadonlySet<string> = new Set(Object.values(LIST_BLOCKS));

/** Whether a program has a list block, also one its level does not offer. */
const usesLists = (state: WorkspaceState | null): boolean =>
  (state?.blocks?.blocks ?? []).flatMap(blocksIn).some((block) => LIST_TYPES.has(block.type));

/**
 * The version a level's file needs: 10 with a name a page from before does not take; 9 with the list blocks, offered or in a program; 8 with a
 * program that names a colour sensor on C or D, which a page from before would run on the other
 * sensor; 7 with a step linking to a video or the "Where am I" blocks; 6 with unit 16's blocks; 5
 * with unit 14's blocks or goals; 4 with a competition table's goals or points; 3 with a recording,
 * blocks of your own, their blocks or the controller's, or a guide's steps; 2 with versions of the
 * mat or a question; else 1.
 */
export function levelFileVersion(level: OwnLevel): 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 {
  if ([...level.functions, ...level.variables].some((name) => !EARLIER_NAME.test(name))) return 10;
  if (
    level.blocks.some((id) => VERSION_9_BLOCKS.includes(id)) ||
    [level.program, level.solution].some(usesLists)
  ) {
    return 9;
  }
  if ([level.program, level.solution].some(namesColourPorts)) return 8;
  const goals = [...level.goals, ...level.trials.flatMap((trial) => trial.goals)];
  if (level.steps.some((step) => step.link !== null && videoAt(step.link) !== null)) return 7;
  if (level.blocks.some((id) => VERSION_7_BLOCKS.includes(id))) return 7;
  if (level.blocks.some((id) => VERSION_6_BLOCKS.includes(id))) return 6;
  if (
    goals.some((goal) => VERSION_5_GOALS.includes(goal.kind)) ||
    level.blocks.some((id) => VERSION_5_BLOCKS.includes(id))
  ) {
    return 5;
  }
  if (goals.some((goal) => VERSION_4_GOALS.includes(goal.kind) || goal.points !== undefined)) {
    return 4;
  }
  if (
    level.controller !== null ||
    level.functions.length > 0 ||
    level.blocks.some((id) => VERSION_3_BLOCKS.includes(id)) ||
    level.kind === 'guide' ||
    level.steps.length > 0
  ) {
    return 3;
  }
  return level.trials.length > 0 || level.kind === 'predict' || level.prediction !== null ? 2 : 1;
}

/** The level as it is kept: its programs say which of the course robot's ports they are for. */
export const keptLevel = (level: OwnLevel): OwnLevel => ({
  ...level,
  program: level.program && keptProgram(level.program),
  solution: level.solution && keptProgram(level.solution),
});

/** The file's text: the format, its version, when it was saved, and the level. */
export function levelFileText(level: OwnLevel, savedAt: string): string {
  return `${JSON.stringify(
    {
      format: LEVEL_FILE_FORMAT,
      version: levelFileVersion(level),
      savedAt,
      level: keptLevel(level),
    },
    null,
    2,
  )}\n`;
}

/** A level's name made safe for a file name, like a mat's. */
export function cleanLevelName(name: string): string {
  return Array.from(
    name
      .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+/, '')
      .trim(),
  )
    .slice(0, OWN_LIMITS.title)
    .join('')
    .trim();
}

export const levelFileName = (name: string) =>
  `${cleanLevelName(name) || 'My level'}${LEVEL_FILE_EXTENSION}`;

export function parseLevelFile(text: string): ReadLevel {
  if (text.length > MAX_LEVEL_FILE_BYTES) {
    return cannot({ key: 'own.file.tooLarge' });
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return cannot({ key: 'own.file.notJson' });
  }
  if (!isObject(data) || data.format !== LEVEL_FILE_FORMAT) {
    return cannot({ key: 'own.file.notLevel' });
  }
  if (typeof data.version !== 'number' || data.version > LEVEL_FILE_VERSION) {
    return cannot({ key: 'own.file.newer' });
  }
  return readOwnLevel(data.level);
}

class Bad extends Error {}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function text(value: unknown, max: number, what: string, required = false): string {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string') throw new Bad(`${what} is missing.`);
  if (value.length > max) throw new Bad(`${what} is longer than ${max} letters.`);
  return value;
}

function count(value: unknown, min: number, max: number, what: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Bad(`${what} is not a number.`);
  if (value < min || value > max) throw new Bad(`${what} must be from ${min} to ${max}.`);
  return value;
}

function list(value: unknown, max: number, what: string): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Bad(`${what} is not a list.`);
  if (value.length > max) throw new Bad(`The level has more ${what} than ${max}.`);
  return value;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], what: string): T {
  if (typeof value !== 'string' || !options.includes(value as T)) {
    throw new Bad(`${what} is not one MatPilot knows.`);
  }
  return value as T;
}

const PIECE_ID = /^[a-z][a-z0-9-]{0,23}$/;

function pieceId(value: unknown, taken: Set<string>, what: string): string {
  if (typeof value !== 'string' || !PIECE_ID.test(value))
    throw new Bad(`${what} has no proper id.`);
  if (taken.has(value)) throw new Bad(`Two pieces of the mat are both called “${value}”.`);
  taken.add(value);
  return value;
}

const ZONE_KINDS: readonly ZoneKind[] = ['goal', 'keep-out', 'start', 'plain'];

function readScene(value: unknown): Scene {
  if (!isObject(value)) throw new Bad('The level has no mat.');
  const widthMm = count(
    value.widthMm,
    OWN_LIMITS.matMinMm,
    OWN_LIMITS.matMaxWidthMm,
    'The mat’s width',
  );
  const heightMm = count(
    value.heightMm,
    OWN_LIMITS.matMinMm,
    OWN_LIMITS.matMaxHeightMm,
    'The mat’s height',
  );
  const across = (x: unknown, what: string) => count(x, 0, widthMm, what);
  const up = (y: unknown, what: string) => count(y, 0, heightMm, what);
  const ids = new Set<string>();
  const zones = list(value.zones, OWN_LIMITS.zones, 'zones').map((each, index): Zone => {
    const what = `Zone ${index + 1}`;
    if (!isObject(each)) throw new Bad(`${what} is not a zone.`);
    const xMm = across(each.xMm, `${what}’s place`);
    const yMm = up(each.yMm, `${what}’s place`);
    const widthMm = count(
      each.widthMm,
      OWN_LIMITS.pieceMinMm,
      OWN_LIMITS.matMaxWidthMm,
      `${what}’s width`,
    );
    const heightMm = count(
      each.heightMm,
      OWN_LIMITS.pieceMinMm,
      OWN_LIMITS.matMaxHeightMm,
      `${what}’s height`,
    );
    across(xMm + widthMm, `${what}’s right edge`);
    up(yMm + heightMm, `${what}’s top edge`);
    return {
      id: pieceId(each.id, ids, what),
      label: text(each.label, OWN_LIMITS.label, `${what}’s name`, true),
      kind: oneOf(each.kind, ZONE_KINDS, `${what}’s kind`),
      colour: oneOf<SceneColour>(each.colour, SCENE_COLOURS, `${what}’s colour`),
      xMm,
      yMm,
      widthMm,
      heightMm,
      ...(each.hidden === true ? { hidden: true } : {}),
    };
  });
  const roads = list(value.roads, OWN_LIMITS.roads, 'lines').map((each, index): Road => {
    const what = `Line ${index + 1}`;
    if (!isObject(each)) throw new Bad(`${what} is not a line.`);
    const points = list(each.points, OWN_LIMITS.roadPoints, `points in ${what.toLowerCase()}`);
    if (points.length < 2) throw new Bad(`${what} needs two points or more.`);
    return {
      widthMm: count(
        each.widthMm,
        OWN_LIMITS.roadMinWidthMm,
        OWN_LIMITS.roadMaxWidthMm,
        `${what}’s width`,
      ),
      points: points.map((point) => {
        if (!Array.isArray(point) || point.length !== 2) throw new Bad(`${what} has a bad point.`);
        return [across(point[0], `${what}’s point`), up(point[1], `${what}’s point`)] as const;
      }),
    };
  });
  const parcels = list(value.parcels, OWN_LIMITS.parcels, 'parcels').map((each, index): Parcel => {
    const what = `Parcel ${index + 1}`;
    if (!isObject(each)) throw new Bad(`${what} is not a parcel.`);
    return {
      id: pieceId(each.id, ids, what),
      label: text(each.label, OWN_LIMITS.label, `${what}’s name`, true),
      colour: oneOf<SceneColour>(each.colour, SCENE_COLOURS, `${what}’s colour`),
      xMm: across(each.xMm, `${what}’s place`),
      yMm: up(each.yMm, `${what}’s place`),
      sizeMm: count(each.sizeMm, OWN_LIMITS.pieceMinMm, 200, `${what}’s size`),
      heightMm: count(each.heightMm, 10, 200, `${what}’s height`),
      massG: count(each.massG, 5, 1000, `${what}’s weight`),
    };
  });
  const obstacles = list(value.obstacles, OWN_LIMITS.obstacles, 'blocks').map(
    (each, index): Obstacle => {
      const what = `Block ${index + 1}`;
      if (!isObject(each)) throw new Bad(`${what} is not a block.`);
      return {
        id: pieceId(each.id, ids, what),
        label: text(each.label, OWN_LIMITS.label, `${what}’s name`, true),
        xMm: across(each.xMm, `${what}’s place`),
        yMm: up(each.yMm, `${what}’s place`),
        lengthMm: count(each.lengthMm, OWN_LIMITS.pieceMinMm, widthMm, `${what}’s length`),
        widthMm: count(each.widthMm, OWN_LIMITS.pieceMinMm, heightMm, `${what}’s width`),
        heightMm: count(each.heightMm, 10, OWN_LIMITS.obstacleMaxHeightMm, `${what}’s height`),
      };
    },
  );
  return {
    widthMm,
    heightMm,
    walls: value.walls === true,
    grid: value.grid === true,
    zones,
    roads,
    parcels,
    obstacles,
  };
}

/** The goals' kinds, all of the course's (ADR 0023 D2). */
const GOAL_KINDS: readonly Goal['kind'][] = [
  'robot-in',
  'robot-inside',
  'avoid',
  'visit',
  'parcel-in',
  'parcel-inside',
  'parcel-off',
  'parcel-still',
  'carried',
  'no-bump',
  'facing',
  'uses',
  'ends',
  'light-blinks',
];

/**
 * A goal. The zone or parcel it names must be a proper id, but need not be on the mat: a level
 * whose goal names a missing one is not finished, and is played only when mended in the maker
 * (`levelProblems`), as the maker shows it while a goal's zone is still to choose.
 */
function readGoal(value: unknown, index: number): Goal {
  const goal = readGoalKind(value, index);
  const what = `Goal ${index + 1}`;
  const v = value as Record<string, unknown>;
  if (v.points === undefined) return goal;
  const points = count(v.points, 0, OWN_LIMITS.pointsMax, `${what}’s points`);
  return {
    ...goal,
    points: Math.round(points),
    ...(v.bonus === true ? { bonus: true as const } : {}),
    ...(v.afterAJob === true && v.bonus !== true ? { afterAJob: true as const } : {}),
  };
}

/** A goal's kind and what it names. */
function readGoalKind(value: unknown, index: number): Goal {
  const what = `Goal ${index + 1}`;
  if (!isObject(value)) throw new Bad(`${what} is not a goal.`);
  const kind = oneOf(value.kind, GOAL_KINDS, `${what}’s kind`);
  const piece = (id: unknown, noun: string) => {
    if (id === '' || (typeof id === 'string' && PIECE_ID.test(id))) return id;
    throw new Bad(`${what} does not name a ${noun} properly.`);
  };
  switch (kind) {
    case 'robot-in':
    case 'robot-inside':
    case 'avoid':
    case 'visit':
      return { kind, zone: piece(value.zone, 'zone') };
    case 'parcel-in':
    case 'parcel-inside':
    case 'parcel-off':
      return { kind, parcel: piece(value.parcel, 'parcel'), zone: piece(value.zone, 'zone') };
    case 'carried':
    case 'parcel-still':
      return { kind, parcel: piece(value.parcel, 'parcel') };
    case 'no-bump':
    case 'ends':
      return { kind };
    case 'never-touch':
    case 'keep-gap':
      // Not in GOAL_KINDS: a made level has one robot (two robots are the course's, ADR 0026).
      throw new Bad(`${what} is about two robots, which a made level does not have.`);
    case 'stop-gently':
    case 'clean':
    case 'stays':
      // Not in GOAL_KINDS: projects 2's, 6's and 10's (ADR 0033), not offered to a level's maker.
      throw new Bad(`${what} is not a goal a made level can have.`);
    case 'light-blinks':
      return { kind, times: Math.round(count(value.times, 1, 100, `${what}’s number of times`)) };
    case 'facing':
      return {
        kind,
        headingDeg: count(value.headingDeg, -360, 360, `${what}’s way`),
        withinDeg: count(value.withinDeg, 1, 90, `${what}’s margin`),
      };
    case 'uses': {
      const block = OWN_BLOCKS.find((each) => each.uses?.type === value.block)?.uses;
      if (!block) throw new Bad(`${what} asks for a block MatPilot does not know.`);
      return { kind, block: block.type, name: block.name };
    }
  }
}

/** Where a level is read from: a file is someone else's data; this browser's are the maker's own. */
export type ReadFrom = 'file' | 'browser';

/**
 * A program, rebuilt by `cleanProgram`, and changed over to the course robot's ports of now when it
 * is from before 2026-12-23 (./old-ports.ts). From a file, a program MatPilot cannot read is refused;
 * in this browser it is left out, so the level stays.
 */
function readProgram(value: unknown, from: ReadFrom, what: string): WorkspaceState | null {
  if (value === null || value === undefined) return null;
  const cleaned = cleanProgram(value);
  if (!cleaned.ok || cleaned.unknown.length > 0) {
    if (from === 'browser') return null;
    if (!cleaned.ok) {
      throw new Bad(
        cleaned.reason === 'too-big' ? `${what} is too big.` : `${what} is not a program.`,
      );
    }
    throw new Bad(`${what} has a block MatPilot does not know (${cleaned.unknown[0]}).`);
  }
  return fromBefore(value as WorkspaceState) ? swapColourPorts(cleaned.state) : cleaned.state;
}

const KINDS: readonly OwnKind[] = ['build', 'fix', 'challenge', 'predict', 'guide'];

const BUTTONS: readonly XboxButtonName[] = XBOX_BUTTONS.map((button) => button.python);

/** A stick's or the triggers' two values, each from `min` to 100. */
function pair(value: unknown, min: number, what: string): readonly [number, number] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length !== 2) throw new Bad(`${what} is not two numbers.`);
  return [count(value[0], min, 100, what), count(value[1], min, 100, what)] as const;
}

/**
 * A recording of the controller (D14): each moment's time, sticks, triggers, buttons and words,
 * and the moments in order from 0, within the recorder's two minutes.
 */
function readTape(value: unknown): ControllerTape | null {
  if (value === null || value === undefined) return null;
  const moments = list(value, OWN_LIMITS.moments, 'moments in the recording');
  if (moments.length === 0) throw new Bad('The recording has no moments.');
  const tape = moments.map((each, index): ControllerMoment => {
    const what = `The recording’s moment ${index + 1}`;
    if (!isObject(each)) throw new Bad(`${what} is not a moment.`);
    const left = pair(each.left, -100, `${what}’s left stick`);
    const right = pair(each.right, -100, `${what}’s right stick`);
    const triggers = pair(each.triggers, 0, `${what}’s triggers`);
    const buttons = list(each.buttons, BUTTONS.length, `buttons in ${what.toLowerCase()}`).map(
      (button) => oneOf(button, BUTTONS, `A button in ${what.toLowerCase()}`),
    );
    return {
      atMs: count(each.atMs, 0, MAX_RECORDING_MS + 1000, `${what}’s time`),
      ...(left ? { left } : {}),
      ...(right ? { right } : {}),
      ...(triggers ? { triggers } : {}),
      ...(buttons.length > 0 ? { buttons: [...new Set(buttons)] } : {}),
      words: text(each.words, OWN_LIMITS.momentWords, `${what}’s words`, true),
    };
  });
  if (tapeProblems(tape).length > 0) throw new Bad('The recording’s moments are not in order.');
  return tape;
}

/**
 * A recording from a file is checked whole; in this browser, one that fails the check (made by a
 * recorder before its limits) is left out, and the level kept, as an unreadable program is.
 */
function readTapeFrom(value: unknown, from: ReadFrom): ControllerTape | null {
  if (from === 'file') return readTape(value);
  try {
    return readTape(value);
  } catch {
    return null;
  }
}

/** The names of the level's blocks of your own (D15). */
function readFunctions(value: unknown): string[] {
  const names = list(value, OWN_LIMITS.functions, 'blocks of your own').map((name) => {
    if (typeof name !== 'string' || !isFunctionName(name)) {
      throw new Bad('A block of your own’s name is not one MatPilot can use.');
    }
    return name;
  });
  return eachOnce(names);
}

/** Each name once: Blockly's variables take “Go” and “go” for one name. */
const eachOnce = (names: readonly string[]): string[] =>
  names.filter((name, index) => names.findIndex((each) => sameName(each, name)) === index);

/**
 * A guide's steps (D16): its words, and a link only to one of MatPilot's own pages, or to one of
 * its own videos on the list (ADR 0034 D5); a link to any other video is refused as any other is.
 * In this browser, a link to a page MatPilot no longer has (a level renamed since) is left out,
 * and the step kept.
 */
function readSteps(value: unknown, from: ReadFrom): OwnStep[] {
  return list(value, OWN_LIMITS.steps, 'steps').map((each, index) => {
    const what = `Step ${index + 1}`;
    if (!isObject(each)) throw new Bad(`${what} is not a step.`);
    const link = each.link ?? null;
    const known = typeof link === 'string' && guidePage(link) !== null;
    if (link !== null && !known && from === 'file') {
      throw new Bad(`${what} links to a page that is not one of MatPilot’s.`);
    }
    return {
      text: text(each.text, OWN_LIMITS.step, `${what}’s words`, true),
      // A page that moved keeps its link, at its new address.
      link: known ? guidePage(link as string)!.href : null,
    };
  });
}

/** Whether a program's "define" blocks are each one of the level's names, once. */
const ownDefines = (state: WorkspaceState | null, functions: readonly string[]) => {
  const names = definedNames(state);
  return names.every((name) => functions.includes(name)) && new Set(names).size === names.length;
};

function readStart(value: unknown, scene: Scene, what: string): OwnStart {
  if (!isObject(value)) throw new Bad(`${what} does not say where the robot starts.`);
  return {
    xMm: count(value.xMm, 0, scene.widthMm, 'The robot’s start'),
    yMm: count(value.yMm, 0, scene.heightMm, 'The robot’s start'),
    headingDeg: count(value.headingDeg, -360, 360, 'The robot’s heading'),
  };
}

const readGoals = (value: unknown): Goal[] =>
  list(value, OWN_LIMITS.goals, 'goals').map((goal, index) => readGoal(goal, index));

/**
 * Another version of the mat (D12), checked as the first is. Its mat is the first's size, and has
 * the first's grid and walls.
 */
function readVersion(value: unknown, number: number, first: Scene): OwnVersion {
  const what = `Version ${number} of the mat`;
  if (!isObject(value)) throw new Bad(`${what} is not a version of the mat.`);
  try {
    const mat = value.scene;
    if (isObject(mat) && (mat.widthMm !== first.widthMm || mat.heightMm !== first.heightMm)) {
      throw new Bad('its mat is not the same size as the first.');
    }
    const scene = readScene(mat);
    return {
      label: text(value.label, OWN_LIMITS.label, 'Its name'),
      scene: { ...scene, walls: first.walls, grid: first.grid },
      start: readStart(value.start, scene, 'It'),
      goals: readGoals(value.goals),
    };
  } catch (error) {
    if (error instanceof Bad) {
      const message = error.message.charAt(0).toLowerCase() + error.message.slice(1);
      throw new Bad(`${what}: ${message}`);
    }
    throw error;
  }
}

/**
 * A predict level's question (D13). Its zones need not be on the mat: a level whose question
 * offers a missing zone is not finished (`levelProblems`), as a goal's is.
 */
function readPrediction(value: unknown): OwnPrediction | null {
  if (value === null || value === undefined) return null;
  if (!isObject(value)) throw new Bad('The question is not a question.');
  const zone = (id: unknown) => {
    if (id === '' || (typeof id === 'string' && PIECE_ID.test(id))) return id;
    throw new Bad('The question does not name a zone properly.');
  };
  const choices = list(value.choices, OWN_LIMITS.choicesMax, 'choices in the question').map(zone);
  return {
    question: text(value.question, OWN_LIMITS.question, 'The question'),
    choices: [...new Set(choices.filter((id) => id !== ''))],
    answer: zone(value.answer ?? ''),
  };
}

/**
 * A made level from a file or from this browser, checked (D6). What could break the page or the
 * simulation is refused (or, in this browser, a program left out); what the maker itself can
 * leave half-done, such as a goal whose zone is still to choose, is kept, and stops the level
 * being played until it is mended. A piece hanging off the mat is moved on.
 */
export function readOwnLevel(value: unknown, from: ReadFrom = 'file'): ReadLevel {
  try {
    if (!isObject(value)) throw new Bad('The file has no level in it.');
    if (typeof value.id !== 'string' || !OWN_ID.test(value.id)) {
      throw new Bad('The level has no proper id.');
    }
    const scene = readScene(value.scene);
    const blocks = list(value.blocks, OWN_BLOCKS.length, 'blocks offered').map((id) => {
      if (typeof id !== 'string' || !ownBlock(id)) {
        throw new Bad('The level offers a block MatPilot does not know.');
      }
      return id;
    });
    const variables = eachOnce(
      list(value.variables, OWN_LIMITS.variables, 'variables').map((name) => {
        if (typeof name !== 'string' || !isVariableName(name)) {
          throw new Bad('A variable’s name is not one MatPilot can use.');
        }
        return name;
      }),
    );
    const functions = readFunctions(value.functions);
    const allowed = allowedTypes(blocks, variables, functions);
    const hints = list(value.hints, OWN_LIMITS.hints, 'hints').map((hint, index) =>
      text(hint, OWN_LIMITS.hint, `Hint ${index + 1}`, true),
    );
    const kept = readProgram(value.solution, from, 'The maker’s solution');
    // A proof holds only with the level's own blocks, and its own blocks of your own (D4, D15).
    const solution =
      kept && notOffered(kept, allowed).length === 0 && ownDefines(kept, functions) ? kept : null;
    const program = readProgram(value.program, from, 'The starting program');
    if (from === 'file' && !ownDefines(program, functions)) {
      throw new Bad(
        'The starting program has a block of your own that the level does not name, or two of one name.',
      );
    }
    const level: OwnLevel = {
      id: value.id,
      title: text(value.title, OWN_LIMITS.title, 'The title', true),
      kind: oneOf(value.kind, KINDS, 'The level’s kind'),
      story: text(value.story, OWN_LIMITS.story, 'The story'),
      goal: text(value.goal, OWN_LIMITS.goal, 'The goal'),
      hints,
      madeBy: text(value.madeBy, OWN_LIMITS.madeBy, 'Made by'),
      scene,
      start: readStart(value.start, scene, 'The level'),
      blocks: [...new Set(blocks)],
      variables: [...new Set(variables)],
      goals: readGoals(value.goals),
      seconds: count(value.seconds, OWN_LIMITS.secondsMin, OWN_LIMITS.secondsMax, 'The time limit'),
      program,
      solution,
      // A proof holds only with a solution made of the level's own blocks (D4).
      provedFor:
        solution && typeof value.provedFor === 'string' && value.provedFor.length <= 40
          ? value.provedFor
          : null,
      updatedAt:
        typeof value.updatedAt === 'string' && value.updatedAt.length <= 40
          ? value.updatedAt
          : new Date(0).toISOString(),
      label: text(value.label, OWN_LIMITS.label, 'The mat’s name'),
      trials: list(value.trials, OWN_LIMITS.versions - 1, 'other versions of the mat').map(
        (version, index) => readVersion(version, index + 2, scene),
      ),
      prediction: readPrediction(value.prediction),
      functions,
      controller: readTapeFrom(value.controller, from),
      steps: readSteps(value.steps, from),
    };
    const read = fitScene(level);
    // A predict level's proof covers its program: one from before 2026-12-23, changed over to the
    // ports of now, does what it did, so a proof of it still holds.
    const changed = read.program && fromBefore(value.program as WorkspaceState);
    const fitted =
      changed && read.provedFor === fingerprint({ ...read, program: swapColourPorts(read.program) })
        ? { ...read, provedFor: fingerprint(read) }
        : read;
    // A file's proof is for the level in it, or none: a proof for another state of the level
    // would come back, never run (D11), if the level were changed to that state.
    if (from === 'file' && fitted.provedFor !== null && fitted.provedFor !== fingerprint(fitted)) {
      return { ok: true, level: withoutProof(fitted) };
    }
    return { ok: true, level: fitted };
  } catch (error) {
    // What is wrong in it stays in English: a damaged or hand-edited file's details.
    return cannot({
      key: 'own.file.cannotOpen',
      values: { why: error instanceof Bad ? error.message : { said: { key: 'own.file.damaged' } } },
    });
  }
}
