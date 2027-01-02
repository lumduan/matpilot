/**
 * A level made on the Learn pages (ADR 0023): the course's pieces (a mat drawn from shapes, the
 * robot's start, goals, blocks to offer, words), kept in this browser and shared as a file. It
 * becomes an ordinary `Level` (`ownToLevel`), so it is played by the course's page with the same
 * robot, simulation and stars.
 *
 * A level is proved when its maker has passed it (▶ Try it): the passing program is its solution
 * and sets its best. The proof holds for the level as it was tried: `fingerprint` covers everything
 * that decides whether a program passes, and a change to any of it undoes the proof.
 *
 * A level can have other versions of its mat (D12), each with its own pieces, robot start and
 * goals, and a program must pass them all. A predict level (D13) asks where its program will stop.
 */
import { MAX_MOMENT_WORDS, MAX_TAPE_MOMENTS } from '../controller/recorder';
import type { Locale } from '../i18n/locales';
import { translate, type WordKey } from '../i18n/words';
import type { ControllerTape } from '../controller/tape';
import { PALETTE } from '../palette';
import { define } from './blocks';
import { DEFAULT_LEVEL_SECONDS, type Goal, type Level } from './level';
import {
  CONTROLLER_BLOCKS,
  DEFAULT_OWN_BLOCKS,
  OWN_BLOCKS,
  allowedTypes,
  ownToolbox,
  notOffered,
} from './own-blocks';
import { guidePage, type OwnStep } from './own-guide';
import { functionNameProblemSaid } from './own-names';
import {
  DEFINE_BLOCK,
  PROGRAM_BLOCK,
  programShape,
  type BlockState,
  type WorkspaceState,
} from './program';
import { plainNamer, say, type Said, type SaidValue } from './said';
import type { Obstacle, Parcel, Road, Scene, SceneColour, Zone } from './scene';
import { blockText } from '../blocks/language';

export type OwnKind = 'build' | 'fix' | 'challenge' | 'predict' | 'guide';

export interface OwnStart {
  readonly xMm: number;
  readonly yMm: number;
  readonly headingDeg: number;
}

/** Another version of the mat (D12): its name, its pieces, the robot's start and the goals. */
export interface OwnVersion {
  readonly label: string;
  readonly scene: Scene;
  readonly start: OwnStart;
  readonly goals: readonly Goal[];
}

/** A predict level's question (D13): the zones to choose from, by id, and the right one. */
export interface OwnPrediction {
  readonly question: string;
  readonly choices: readonly string[];
  /** A zone id among the choices; '' before it is chosen. */
  readonly answer: string;
}

export interface OwnLevel {
  /** `own-` and eight letters or digits; the page's address and the progress's key. */
  readonly id: string;
  readonly title: string;
  readonly kind: OwnKind;
  readonly story: string;
  /** What to do, in one sentence. */
  readonly goal: string;
  readonly hints: readonly string[];
  /** Optional, and travels in the file (D9). */
  readonly madeBy: string;
  readonly scene: Scene;
  readonly start: OwnStart;
  /** The blocks offered, by their ids in ./own-blocks.ts. */
  readonly blocks: readonly string[];
  /** The level's variables, for the variable blocks. */
  readonly variables: readonly string[];
  readonly goals: readonly Goal[];
  /** A run stops after this long. */
  readonly seconds: number;
  /** The program the level starts with (a Fix the bug level's mistake); `null` for none. */
  readonly program: WorkspaceState | null;
  /** The maker's passing program, from ▶ Try it; `null` before. */
  readonly solution: WorkspaceState | null;
  /** The fingerprint of the level the solution passed; the proof holds while it is the same. */
  readonly provedFor: string | null;
  /** When it was last changed (ISO). */
  readonly updatedAt: string;
  /** The first version's name, when there are others ("Blue card"); '' for "The mat". */
  readonly label: string;
  /** The other versions of the mat (D12), after the first (the level's own scene and goals). */
  readonly trials: readonly OwnVersion[];
  /**
   * A predict level's question (D13). Kept when the kind changes, so it is there if it changes
   * back, and used only by a predict level.
   */
  readonly prediction: OwnPrediction | null;
  /** The names of its blocks of your own (D15), each filled in a "define" block. */
  readonly functions: readonly string[];
  /** The recording of the controller its programs drive with (D14); `null` for none. */
  readonly controller: ControllerTape | null;
  /** A guide's steps (D16), to do with the real robot. */
  readonly steps: readonly OwnStep[];
}

/** The limits of a made level (D6): what the maker allows, and a file must keep to. */
export const OWN_LIMITS = {
  title: 60,
  story: 500,
  goal: 200,
  hint: 200,
  hints: 3,
  madeBy: 40,
  label: 30,
  zones: 24,
  roads: 16,
  // The course's curved roads have up to 42 points (units/lines.ts arcs).
  roadPoints: 64,
  parcels: 8,
  obstacles: 12,
  goals: 10,
  variables: 3,
  matMinMm: 300,
  matMaxWidthMm: 2400,
  matMaxHeightMm: 1800,
  roadMinWidthMm: 10,
  roadMaxWidthMm: 50,
  pieceMinMm: 20,
  obstacleMaxHeightMm: 200,
  // 3 s: unit 14's Wait for the slower one stops its run then, and a made version of it must keep that.
  secondsMin: 3,
  secondsMax: 180,
  /** A goal's points, on a competition table's score sheet (D17). */
  pointsMax: 500,
  /** Versions of the mat, the first included (D12). */
  versions: 4,
  question: 100,
  choicesMin: 2,
  choicesMax: 4,
  functions: 3,
  steps: 12,
  step: 200,
  /** A recording's moments, and the words of each (D14): what the recorder keeps. */
  moments: MAX_TAPE_MOMENTS,
  momentWords: MAX_MOMENT_WORDS,
} as const;

/** A predict level's question when the maker writes none. */
export const DEFAULT_QUESTION = 'Where will the robot stop?';

/** The address of a made level's maker, and of playing it (`try`: its maker is trying it). */
export const makerHref = (id: string) => `/learn/make?level=${id}`;
export const playHref = (id: string, trying = false) =>
  `/learn/play?level=${id}${trying ? '&try=1' : ''}`;

/** The unit a made level is in, for the level page (it is not one of the course's units). */
export const OWN_UNIT = 'own';

/** Stars for an unproved level: any pass earns three (no best is known). */
export const UNPROVED_BEST = 1000;

export const SCENE_COLOURS: readonly SceneColour[] = PALETTE;

const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** A new level's id: `own-` and eight letters or digits. */
export function newOwnId(random: () => number = Math.random): string {
  let id = 'own-';
  for (let k = 0; k < 8; k += 1) id += LETTERS[Math.floor(random() * LETTERS.length)];
  return id;
}

export const OWN_ID = /^own-[a-z0-9]{8}$/;

/** Parcel Town's size, as the course's first units (1200 × 900 mm with a grid). */
export const NEW_MAT = { widthMm: 1200, heightMm: 900 } as const;

/**
 * A new level: the robot on an empty town mat, with move and turn. `title`: its name until the
 * maker gives it one, in the language the page shows.
 */
export function newOwnLevel(id: string, now: string, title = 'My level'): OwnLevel {
  return {
    id,
    title,
    kind: 'build',
    story: '',
    goal: '',
    hints: [],
    madeBy: '',
    scene: {
      widthMm: NEW_MAT.widthMm,
      heightMm: NEW_MAT.heightMm,
      walls: false,
      grid: true,
      zones: [],
      roads: [],
      parcels: [],
      obstacles: [],
    },
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: DEFAULT_OWN_BLOCKS,
    variables: [],
    goals: [],
    seconds: DEFAULT_LEVEL_SECONDS,
    program: null,
    solution: null,
    provedFor: null,
    updatedAt: now,
    label: '',
    trials: [],
    prediction: null,
    functions: [],
    controller: null,
    steps: [],
  };
}

/** Whether a level is still as `newOwnLevel` made it, with the name it has until its maker gives one. */
export function untouchedLevel(level: OwnLevel, title: string): boolean {
  const fresh = newOwnLevel(level.id, level.updatedAt, title);
  const same = (a: unknown, b: unknown): boolean => {
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((key) =>
      same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
    );
  };
  return same(level, fresh);
}

/** Every version of the level's mat, its own first (D12). */
export const versionsOf = (level: OwnLevel): OwnVersion[] => [
  { label: level.label, scene: level.scene, start: level.start, goals: level.goals },
  ...level.trials,
];

/**
 * A version's name: its own, or "The mat" and "Version 2" when it has none, in the language
 * `locale` (English by default, as the level's checks compare them).
 */
export function versionName(level: OwnLevel, index: number, locale: Locale = 'en'): string {
  const label = versionsOf(level)[index]?.label.trim() ?? '';
  if (label) return label;
  return index === 0
    ? translate(locale, 'own.versionFirst')
    : translate(locale, 'own.versionN', { n: index + 1 });
}

/**
 * The level as the maker edits version `index`: that version's mat, start and goals in the
 * level's own places, so the maker's tools work on any version alike.
 */
export function versionView(level: OwnLevel, index: number): OwnLevel {
  const version = level.trials[index - 1];
  if (index === 0 || !version) return level;
  return { ...level, scene: version.scene, start: version.start, goals: version.goals };
}

/**
 * The level after version `index` was edited as `view` (`versionView`): the view's mat, start
 * and goals back in that version, and its other changes (words, blocks) in the level. The mat's
 * size, grid and walls are the same on every version, so the view's go to all.
 */
export function fromVersionView(level: OwnLevel, index: number, view: OwnLevel): OwnLevel {
  const { widthMm, heightMm, walls, grid } = view.scene;
  const versions = versionsOf(level).map((version, k) => {
    const edited =
      k === index
        ? { ...version, scene: view.scene, start: view.start, goals: view.goals }
        : version;
    return { ...edited, scene: { ...edited.scene, widthMm, heightMm, walls, grid } };
  });
  const [first, ...trials] = versions;
  return {
    ...view,
    label: level.label,
    scene: first!.scene,
    start: first!.start,
    goals: first!.goals,
    trials,
  };
}

/**
 * Another version of the mat, a copy of version `from`, at the end (D12). `named`: the name of
 * version `n` in the language the maker's page shows.
 */
export function addVersion(
  level: OwnLevel,
  from: number,
  named: (n: number) => string = (n) => `Version ${n}`,
): { level: OwnLevel; index: number } {
  const versions = versionsOf(level);
  const copied = versions[from] ?? versions[0]!;
  const names = versions.map((_, k) => versionName(level, k));
  let n = versions.length + 1;
  while (names.includes(named(n))) n += 1;
  const version: OwnVersion = { ...copied, label: named(n) };
  return { level: { ...level, trials: [...level.trials, version] }, index: versions.length };
}

/** The level without version `index`; when it is the first, the next becomes the first. */
export function removeVersion(level: OwnLevel, index: number): OwnLevel {
  const versions = versionsOf(level).filter((_, k) => k !== index);
  if (versions.length === 0 || versions.length === level.trials.length + 1) return level;
  const [first, ...trials] = versions;
  return {
    ...level,
    label: first!.label,
    scene: first!.scene,
    start: first!.start,
    goals: first!.goals,
    trials,
  };
}

/** The level with version `index` named `label`. */
export function renameVersion(level: OwnLevel, index: number, label: string): OwnLevel {
  if (index === 0) return { ...level, label };
  return {
    ...level,
    trials: level.trials.map((version, k) => (k === index - 1 ? { ...version, label } : version)),
  };
}

/** The zones a predict level's question can offer: those drawn on the mat. */
export const choosableZones = (scene: Scene): Zone[] => scene.zones.filter((zone) => !zone.hidden);

/**
 * The question as the maker starts it: the first drawn zones, up to three, no answer yet.
 * `question`: the default question in the language the maker's page shows.
 */
export function newPrediction(level: OwnLevel, question = DEFAULT_QUESTION): OwnPrediction {
  return {
    question,
    choices: choosableZones(level.scene)
      .slice(0, 3)
      .map((zone) => zone.id),
    answer: '',
  };
}

/** The question that a predict level asks, or `null`: the prediction only counts for that kind. */
const askedPrediction = (level: OwnLevel): OwnPrediction | null =>
  level.kind === 'predict' ? level.prediction : null;

/** The first free id `prefix-N`. */
function freeId(prefix: string, taken: readonly string[]): string {
  for (let n = 1; ; n += 1) {
    const id = `${prefix}-${n}`;
    if (!taken.includes(id)) return id;
  }
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** A place near the mat's middle, moved along for each piece already there. */
function nearMiddle(scene: Scene, count: number, size: number) {
  const step = (count % 5) * 60;
  return {
    x: Math.round((scene.widthMm / 2 - size / 2 + step) / 10) * 10,
    y: Math.round((scene.heightMm / 2 - size / 2 - step) / 10) * 10,
  };
}

/** A new coloured zone, 200 × 200 mm, near the middle. */
export function newZone(scene: Scene, colour: SceneColour = 'green'): Zone {
  const at = nearMiddle(scene, scene.zones.length, 200);
  return {
    id: freeId(
      'zone',
      scene.zones.map((zone) => zone.id),
    ),
    label: `${capital(colour)} area`,
    kind: 'goal',
    colour,
    xMm: at.x,
    yMm: at.y,
    widthMm: 200,
    heightMm: 200,
  };
}

/** A new black line, 20 mm wide as on a WRO mat, across the middle. */
export function newRoad(scene: Scene): Road {
  const y = Math.round(scene.heightMm / 2 / 10) * 10 - (scene.roads.length % 4) * 100;
  return {
    points: [
      [100, Math.max(50, y)],
      [scene.widthMm - 100, Math.max(50, y)],
    ],
    widthMm: 20,
  };
}

/**
 * A parcel's two sizes: small, which the claw carries (two 2 × 4 bricks side by side, four
 * layers high, as in unit 7), and big, which the robot pushes (as in level 1-4).
 */
export const PARCEL_SIZES = {
  small: { sizeMm: 32, heightMm: 40, massG: 40 },
  big: { sizeMm: 60, heightMm: 60, massG: 50 },
} as const;

export function newParcel(scene: Scene, colour: SceneColour = 'blue'): Parcel {
  const at = nearMiddle(scene, scene.parcels.length, 0);
  return {
    id: freeId(
      'parcel',
      scene.parcels.map((parcel) => parcel.id),
    ),
    label: `${colour} parcel`,
    colour,
    xMm: at.x + 100,
    yMm: at.y,
    ...PARCEL_SIZES.small,
  };
}

/** A block that does not move: 60 × 200 mm, 80 mm high, as level 10-6's barrier. */
export function newObstacle(scene: Scene): Obstacle {
  const at = nearMiddle(scene, scene.obstacles.length, 0);
  return {
    id: freeId(
      'block',
      scene.obstacles.map((block) => block.id),
    ),
    label: 'block',
    xMm: at.x - 100,
    yMm: at.y,
    lengthMm: 60,
    widthMm: 200,
    heightMm: 80,
  };
}

/** The blocks under "when the program starts", as a level's starting program holds them. */
function startBlocks(state: WorkspaceState | null): BlockState[] {
  const start = state?.blocks?.blocks?.find((block) => block.type === PROGRAM_BLOCK);
  const first = start?.next?.block;
  return first ? [first] : [];
}

/** Whether the level is proved: its maker passed it as it is now. */
export const isProved = (level: OwnLevel): boolean =>
  level.solution !== null && level.provedFor === fingerprint(level);

/** Whether the level needs its maker to pass it: a guide (D16) is passed by ticking its steps. */
export const needsProof = (level: OwnLevel): boolean => level.kind !== 'guide';

/** The block types the level's programs may hold (./own-blocks.ts `allowedTypes`). */
export const levelTypes = (level: OwnLevel): Set<string> =>
  allowedTypes(level.blocks, level.variables, level.functions);

/** Whether two recordings are the same drive, moment by moment (D14). */
export const sameTape = (a: ControllerTape | null, b: ControllerTape | null): boolean =>
  a === b || (a !== null && b !== null && canonical(a) === canonical(b));

/** Whether the level offers a block that reads the controller, so needs a recording (D14). */
export const readsController = (level: OwnLevel): boolean =>
  level.blocks.some((id) => CONTROLLER_BLOCKS.includes(id));

/** A block without its place: the level page lays its blocks of your own out itself. */
const withoutPlace = (block: BlockState): BlockState =>
  Object.fromEntries(
    Object.entries(block).filter(([key]) => key !== 'x' && key !== 'y'),
  ) as unknown as BlockState;

/** The names of the "define" blocks at the top of a program (blocks of your own, D15). */
export function definedNames(state: WorkspaceState | null): string[] {
  return (state?.blocks?.blocks ?? [])
    .filter((block) => block.type === DEFINE_BLOCK)
    .map((block) => String(block.fields?.NAME ?? ''));
}

/**
 * Its blocks of your own, as the editor starts with them (D15): each "define" block in its
 * starting program, and an empty one for each name that has none there.
 */
export function definesOf(level: OwnLevel): BlockState[] {
  if (!level.blocks.includes('functions')) return [];
  // Only the level's own names, each once (a name removed since leaves its define out).
  const named = new Set<unknown>();
  const kept = (level.program?.blocks?.blocks ?? []).filter((block) => {
    const name = block.fields?.NAME;
    const ours = block.type === DEFINE_BLOCK && level.functions.includes(String(name));
    if (!ours || named.has(name)) return false;
    named.add(name);
    return true;
  });
  return [
    ...kept.map(withoutPlace),
    ...level.functions.filter((name) => !named.has(name)).map((name) => define(name)),
  ];
}

/** The blocks of the maker's passing program: three stars at that many or fewer. */
export function provedBest(level: OwnLevel): number | null {
  return isProved(level) ? programShape(level.solution).blocks.length : null;
}

/**
 * The goals a run must do: the level's, and a predict level's answer (D13), which the robot must
 * stop in. The answer is added here, not kept among the goals, so the two cannot disagree.
 */
export function playedGoals(level: OwnLevel): readonly Goal[] {
  const asked = askedPrediction(level);
  if (!asked?.answer) return level.goals;
  const answered = level.goals.some(
    (goal) => goal.kind === 'robot-in' && goal.zone === asked.answer,
  );
  return answered ? level.goals : [{ kind: 'robot-in', zone: asked.answer }, ...level.goals];
}

/** The made level as a course level, for the level page (ADR 0023 D2). */
export function ownToLevel(level: OwnLevel): Level {
  if (level.kind === 'guide') return guideToLevel(level);
  const asked = askedPrediction(level);
  const defines = definesOf(level);
  return {
    id: level.id,
    unit: OWN_UNIT,
    title: level.title.trim() || 'My level',
    kind: level.kind,
    story: level.story,
    goal: level.goal.trim() || goalSentence(level),
    scene: level.scene,
    start: level.start,
    blocks: ownToolbox(level.blocks, level.variables, level.functions),
    program: startBlocks(level.program),
    goals: playedGoals(level),
    best: provedBest(level) ?? UNPROVED_BEST,
    hints: level.hints.filter((hint) => hint.trim() !== ''),
    solution: [],
    // A time limit of its own is said after a pass, as the missions' is.
    ...(level.seconds !== DEFAULT_LEVEL_SECONDS ? { seconds: level.seconds } : {}),
    ...(level.variables.length > 0 ? { variables: level.variables } : {}),
    ...(defines.length > 0 ? { defines } : {}),
    ...(level.controller ? { controller: level.controller } : {}),
    ...(level.trials.length > 0
      ? {
          label: versionName(level, 0),
          trials: level.trials.map((version, k) => ({
            label: versionName(level, k + 1),
            scene: version.scene,
            start: version.start,
            goals: version.goals,
          })),
        }
      : {}),
    ...(asked
      ? {
          prediction: {
            question: asked.question.trim() || DEFAULT_QUESTION,
            choices: asked.choices,
            answer: asked.answer,
          },
        }
      : {}),
  };
}

/** A guide as a course level (D16): its steps, with links to MatPilot's own pages; no blocks. */
function guideToLevel(level: OwnLevel): Level {
  return {
    id: level.id,
    unit: OWN_UNIT,
    title: level.title.trim() || 'My guide',
    kind: 'guide',
    story: level.story,
    goal: level.goal.trim() || translate('en', 'own.guideGoal'),
    scene: level.scene,
    start: level.start,
    blocks: [],
    program: [],
    goals: [],
    best: 0,
    hints: level.hints.filter((hint) => hint.trim() !== ''),
    solution: [],
    steps: level.steps
      .filter((step) => step.text.trim() !== '')
      .map((step) => {
        const page = guidePage(step.link);
        return { text: step.text, ...(page ? { link: page } : {}) };
      }),
  };
}

/** A goal, to say: as the maker's list and the level's goal sentence say it. */
export function goalSaid(goal: Goal, scene: Scene): Said {
  const zone = (id: string): SaidValue =>
    scene.zones.find((each) => each.id === id)?.label ?? { said: { key: 'own.goal.noZone' } };
  const parcel = (id: string): SaidValue =>
    scene.parcels.find((each) => each.id === id)?.label ?? { said: { key: 'own.goal.noParcel' } };
  switch (goal.kind) {
    case 'robot-in':
      return { key: 'own.goal.robotIn', values: { zone: zone(goal.zone) } };
    case 'robot-inside':
      return { key: 'own.goal.robotInside', values: { zone: zone(goal.zone) } };
    case 'avoid':
      return { key: 'own.goal.avoid', values: { zone: zone(goal.zone) } };
    case 'visit':
      return { key: 'own.goal.visit', values: { zone: zone(goal.zone) } };
    case 'parcel-in':
      return {
        key: 'own.goal.parcelIn',
        values: { parcel: parcel(goal.parcel), zone: zone(goal.zone) },
      };
    case 'parcel-inside':
      return {
        key: 'own.goal.parcelInside',
        values: { parcel: parcel(goal.parcel), zone: zone(goal.zone) },
      };
    case 'parcel-off':
      return {
        key: 'own.goal.parcelOff',
        values: { parcel: parcel(goal.parcel), zone: zone(goal.zone) },
      };
    case 'parcel-still':
      return { key: 'own.goal.parcelStill', values: { parcel: parcel(goal.parcel) } };
    case 'carried':
      return { key: 'own.goal.carried', values: { parcel: parcel(goal.parcel) } };
    case 'no-bump':
      return { key: 'own.goal.noBump' };
    case 'ends':
      return { key: 'own.goal.ends' };
    case 'never-touch':
      return { key: 'own.goal.neverTouch' };
    case 'stop-gently':
      return { key: 'own.goal.stopGently', values: { mmS: goal.mmS } };
    case 'keep-gap':
      return { key: 'own.goal.keepGap', values: { limit: { mm: goal.maxMm } } };
    case 'clean':
      return { key: 'own.goal.clean', values: { n: goal.tiles } };
    case 'stays':
      return {
        key: 'own.goal.stays',
        values: { zone: zone(goal.zone), n: goal.seconds },
      };
    case 'light-blinks':
      return { key: 'own.goal.light', values: { times: goal.times } };
    case 'facing':
      return { key: 'own.goal.facing', values: { way: { said: headingSaid(goal.headingDeg) } } };
    case 'uses':
      return { key: 'own.goal.uses', values: { name: blockText(goal.name) } };
  }
}

/** A goal in words, as the maker's list and the level's goal sentence say it. */
export const goalWords = (goal: Goal, scene: Scene): string => say(goalSaid(goal, scene));

/** A heading, to say: right, up, left or down the mat, or degrees. */
function headingSaid(headingDeg: number): Said {
  const d = (((Math.round(headingDeg) % 360) + 360) % 360) as number;
  const named: Record<number, WordKey> = {
    0: 'own.heading.right',
    90: 'own.heading.up',
    180: 'own.heading.left',
    270: 'own.heading.down',
  };
  return named[d] ? { key: named[d] } : { key: 'own.heading.degrees', values: { d } };
}

/** A heading in words: right, up, left or down the mat, or degrees. */
export const headingWords = (headingDeg: number, locale: Locale = 'en'): string =>
  say(headingSaid(headingDeg), plainNamer(locale));

/** The goal sentence when the maker wrote none: the goals, joined, in the language `locale`. */
export function goalSentence(level: OwnLevel, locale: Locale = 'en'): string {
  const namer = plainNamer(locale);
  if (level.kind === 'predict') return translate(locale, 'own.goal.predict');
  if (level.goals.length === 0) return translate(locale, 'own.goal.none');
  const words = level.goals.map((goal, index) => {
    const said = say(goalSaid(goal, level.scene), namer);
    return index === 0 ? said : said.charAt(0).toLowerCase() + said.slice(1);
  });
  const joined =
    words.length === 1
      ? words[0]!
      : translate(locale, 'own.goal.last', {
          list: words
            .slice(1, -1)
            .reduce((list, each) => translate(locale, 'own.goal.next', { list, each }), words[0]!),
          last: words.at(-1)!,
        });
  return translate(locale, 'own.goal.end', { goals: joined });
}

/** JSON with every object's keys in order, so the same level always reads the same. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, each]) => each !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, each]) => `${JSON.stringify(key)}:${canonical(each)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * A program's blocks under "when the program starts", without the blocks' ids and places: what
 * it does, as it is kept.
 */
function programBody(state: WorkspaceState | null): unknown {
  const strip = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(strip);
    if (!value || typeof value !== 'object') return value;
    const isBlock = typeof (value as { type?: unknown }).type === 'string';
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !isBlock || (key !== 'id' && key !== 'x' && key !== 'y'))
        .map(([key, each]) => [key, strip(each)]),
    );
  };
  return strip(startBlocks(state)[0] ?? null);
}

/** FNV-1a, 32 bits, as eight hex digits. */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let k = 0; k < text.length; k += 1) {
    hash ^= text.charCodeAt(k);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * What decides whether a program passes (D4): the mat, the start, the goals, the blocks offered,
 * the variables and the time limit; every other version of the mat (D12); and a predict level's
 * choices, answer and starting program, which is the program its players predict (D13). Words,
 * hints, names and another kind's starting program are not in it. A level without versions or a
 * question reads as it did before they were added, so its proof holds.
 */
export function fingerprint(level: OwnLevel): string {
  const asked = askedPrediction(level);
  const decides = canonical({
    scene: level.scene,
    start: level.start,
    goals: level.goals.map(unscored),
    blocks: [...level.blocks].sort(),
    variables: level.variables,
    seconds: level.seconds,
    trials:
      level.trials.length > 0
        ? level.trials.map(({ scene, start, goals }) => ({
            scene,
            start,
            goals: goals.map(unscored),
          }))
        : undefined,
    prediction: asked
      ? { choices: asked.choices, answer: asked.answer, program: programBody(level.program) }
      : undefined,
    functions: level.functions.length > 0 ? level.functions : undefined,
    controller: level.controller ?? undefined,
  });
  return `${fnv1a(decides)}-${decides.length.toString(16)}`;
}

/** The robot's outline (../robots/shape.ts footprint), ROBOT frame, mm. */
export interface Outline {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/** The robot's corners at its start, MAT frame. */
function robotCorners(start: OwnStart, outline: Outline): (readonly [number, number])[] {
  const a = (start.headingDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return [
    [outline.minX, outline.minY],
    [outline.maxX, outline.minY],
    [outline.maxX, outline.maxY],
    [outline.minX, outline.maxY],
  ].map(([x, y]) => [start.xMm + x! * cos - y! * sin, start.yMm + x! * sin + y! * cos] as const);
}

/** Whether a convex polygon and an axis-square box overlap (separating axes). */
function polygonMeetsBox(
  corners: readonly (readonly [number, number])[],
  box: { minX: number; maxX: number; minY: number; maxY: number },
): boolean {
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  if (Math.max(...xs) <= box.minX || Math.min(...xs) >= box.maxX) return false;
  if (Math.max(...ys) <= box.minY || Math.min(...ys) >= box.maxY) return false;
  const boxCorners: (readonly [number, number])[] = [
    [box.minX, box.minY],
    [box.maxX, box.minY],
    [box.maxX, box.maxY],
    [box.minX, box.maxY],
  ];
  for (let k = 0; k < corners.length; k += 1) {
    const [ax, ay] = corners[k]!;
    const [bx, by] = corners[(k + 1) % corners.length]!;
    const nx = -(by - ay);
    const ny = bx - ax;
    const project = (points: readonly (readonly [number, number])[]) =>
      points.map(([x, y]) => x * nx + y * ny);
    const p = project(corners);
    const q = project(boxCorners);
    if (Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p)) return false;
  }
  return true;
}

/**
 * What stops the level being played, in words, for the maker (and a file's check): an empty
 * level, a goal without its zone, the robot off the mat or on a block, versions of the mat with
 * one name, a predict level without its question. With the robot's outline, the robot's corners
 * are checked too. With other versions of the mat, each version's problems start with its name.
 *
 * `trying`: for its maker's ▶ Try it, where a Fix the bug or Predict level's starting program is
 * made, so its lack does not stop it.
 */
export const levelProblems = (
  level: OwnLevel,
  outline: Outline | null = null,
  trying = false,
): string[] => levelProblemsSaid(level, outline, trying).map((said) => say(said));

/**
 * What its maker still has to do before a level can be shared by a link (ADR 0042, amended
 * 2026-12-29): `finish` what stops it being played, or `solve` it, so that whoever opens the link
 * knows that it can be done; `null` for nothing. A guide has nothing to solve.
 */
export function beforeSharing(
  level: OwnLevel,
  outline: Outline | null = null,
): 'finish' | 'solve' | null {
  if (levelProblemsSaid(level, outline).length > 0) return 'finish';
  return needsProof(level) && !isProved(level) ? 'solve' : null;
}

/**
 * `levelProblems`, to say in the language shown (ADR 0029 step 2d). A version's own name, and the
 * names of the mat's things, stay as the maker wrote them; a version without one is named in the
 * language `locale`.
 */
export function levelProblemsSaid(
  level: OwnLevel,
  outline: Outline | null = null,
  trying = false,
  locale: Locale = 'en',
): Said[] {
  if (level.kind === 'guide') return guideProblems(level);
  const problems: Said[] = [];
  const asked = askedPrediction(level);
  const versions = versionsOf(level);
  const many = versions.length > 1;
  if (level.title.trim() === '') problems.push({ key: 'own.problem.title' });
  if (level.blocks.length === 0) problems.push({ key: 'own.problem.blocks' });
  if (level.goals.length === 0 && !asked?.answer) problems.push({ key: 'own.problem.goal' });
  const allowed = levelTypes(level);
  versions.forEach((version, v) => {
    const add = (said: Said) =>
      problems.push(
        many
          ? {
              key: 'own.problem.onVersion',
              values: { version: versionName(level, v, locale), problem: { said } },
            }
          : said,
      );
    const { scene, start } = version;
    const zones = new Set(scene.zones.map((zone) => zone.id));
    const parcels = new Set(scene.parcels.map((parcel) => parcel.id));
    if (many && v > 0 && version.goals.length === 0) add({ key: 'own.problem.goal' });
    version.goals.forEach((goal, index) => {
      const n = index + 1;
      if ('zone' in goal && !zones.has(goal.zone)) {
        add({ key: 'own.problem.goalZone', values: { n } });
      }
      if ('parcel' in goal && !parcels.has(goal.parcel)) {
        add({ key: 'own.problem.goalParcel', values: { n } });
      }
      // The claw closes on its own block, or on the controller's buttons (D14).
      const grips =
        level.blocks.includes('claw-close') || level.blocks.includes('controller-motor');
      if (goal.kind === 'carried' && !grips) {
        add({ key: 'own.problem.goalClaw', values: { n } });
      }
      if (goal.kind === 'uses' && !allowed.has(goal.block)) {
        add({ key: 'own.problem.goalBlock', values: { n, name: blockText(goal.name) } });
      }
    });
    for (const problem of startProblems(scene, start, outline)) add(problem);
  });
  const names = versions.map((_, k) => versionName(level, k).toLowerCase());
  if (new Set(names).size < names.length) {
    problems.push({ key: 'own.problem.sameNames' });
  }
  const usesVariables = level.blocks.includes('variables');
  if (usesVariables && level.variables.length === 0) {
    problems.push({ key: 'own.problem.variable' });
  }
  if (level.blocks.includes('functions')) {
    if (level.functions.length === 0) {
      problems.push({ key: 'own.problem.function' });
    }
    level.functions.forEach((name, index) => {
      const taken = [...level.variables, ...level.functions.filter((_, k) => k !== index)];
      const problem = functionNameProblemSaid(name, taken);
      if (problem) {
        problems.push({
          key: 'own.problem.functionName',
          values: { n: index + 1, problem: { said: problem } },
        });
      }
    });
  }
  const defined = definedNames(level.program);
  const stray = defined.filter((name) => !level.functions.includes(name));
  if (stray.length > 0 || new Set(defined).size < defined.length) {
    problems.push({
      key: 'own.problem.stray',
      values: { names: stray.length > 0 ? ` (${stray.join(', ')})` : '' },
    });
  }
  if (readsController(level) && !level.controller && !trying) {
    problems.push({ key: 'own.problem.recording' });
  }
  if (level.program && notOffered(level.program, allowed).length > 0) {
    problems.push({ key: 'own.problem.notOffered' });
  }
  if (level.kind === 'fix' && !trying && startBlocks(level.program).length === 0) {
    problems.push({ key: 'own.problem.fixProgram' });
  }
  if (level.kind === 'predict') problems.push(...predictProblems(level, trying));
  return problems;
}

/** What a guide still needs (D16): a title, and its steps, each with words. */
function guideProblems(level: OwnLevel): Said[] {
  const problems: Said[] = [];
  if (level.title.trim() === '') problems.push({ key: 'own.problem.guideTitle' });
  if (level.steps.length === 0) problems.push({ key: 'own.problem.steps' });
  level.steps.forEach((step, index) => {
    if (step.text.trim() === '') {
      problems.push({ key: 'own.problem.stepText', values: { n: index + 1 } });
    }
    if (step.link !== null && !guidePage(step.link)) {
      problems.push({ key: 'own.problem.stepLink', values: { n: index + 1 } });
    }
  });
  return problems;
}

/** The robot off the mat, or on a block or parcel, at its start on this version of the mat. */
function startProblems(scene: Scene, start: OwnStart, outline: Outline | null): Said[] {
  const problems: Said[] = [];
  const inside = (x: number, y: number) =>
    x > 0 && x < scene.widthMm && y > 0 && y < scene.heightMm;
  if (!inside(start.xMm, start.yMm)) return [{ key: 'own.problem.startOff' }];
  if (!outline) return problems;
  const corners = robotCorners(start, outline);
  if (corners.some(([x, y]) => !inside(x, y))) {
    problems.push({ key: 'own.problem.partOff' });
  }
  const solids = [
    ...scene.obstacles.map((block) => ({
      label: block.label,
      minX: block.xMm - block.lengthMm / 2,
      maxX: block.xMm + block.lengthMm / 2,
      minY: block.yMm - block.widthMm / 2,
      maxY: block.yMm + block.widthMm / 2,
    })),
    ...scene.parcels.map((parcel) => ({
      label: parcel.label,
      minX: parcel.xMm - parcel.sizeMm / 2,
      maxX: parcel.xMm + parcel.sizeMm / 2,
      minY: parcel.yMm - parcel.sizeMm / 2,
      maxY: parcel.yMm + parcel.sizeMm / 2,
    })),
  ];
  for (const solid of solids) {
    if (polygonMeetsBox(corners, solid)) {
      problems.push({ key: 'own.problem.onTop', values: { thing: solid.label } });
    }
  }
  return problems;
}

/** What a predict level still needs (D13): one mat, its program, the choices and the answer. */
function predictProblems(level: OwnLevel, trying: boolean): Said[] {
  const problems: Said[] = [];
  if (level.trials.length > 0) {
    problems.push({ key: 'own.problem.predictOne' });
  }
  if (!trying && startBlocks(level.program).length === 0) {
    problems.push({ key: 'own.problem.predictProgram' });
  }
  const asked = level.prediction;
  const drawn = new Set(choosableZones(level.scene).map((zone) => zone.id));
  if (!asked || asked.choices.length < OWN_LIMITS.choicesMin) {
    problems.push({
      key: 'own.problem.choices',
      values: { least: OWN_LIMITS.choicesMin, most: OWN_LIMITS.choicesMax },
    });
    return problems;
  }
  if (asked.choices.some((zone) => !drawn.has(zone))) {
    problems.push({ key: 'own.problem.hiddenChoice' });
  }
  if (!asked.choices.includes(asked.answer)) {
    problems.push({ key: 'own.problem.answer' });
    return problems;
  }
  const label = (id: string) => level.scene.zones.find((zone) => zone.id === id)?.label ?? id;
  level.goals.forEach((goal, index) => {
    const stops = goal.kind === 'robot-in' || goal.kind === 'robot-inside';
    if (stops && asked.choices.includes(goal.zone) && goal.zone !== asked.answer) {
      problems.push({
        key: 'own.problem.answerGoal',
        values: { n: index + 1, zone: label(goal.zone), answer: label(asked.answer) },
      });
    }
  });
  return problems;
}

/** The level with `change` made, and the time it was made. */
export const changed = (level: OwnLevel, change: Partial<OwnLevel>, now: string): OwnLevel => ({
  ...level,
  ...change,
  updatedAt: now,
});

/** A copy to change (D10): a new id, "(copy)" on its title, and the same proof. */
export function copyOf(level: OwnLevel, id: string, now: string): OwnLevel {
  const title = `${level.title} (copy)`.slice(0, OWN_LIMITS.title);
  return { ...level, id, title, updatedAt: now };
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

/** Every piece of one version and its robot moved onto its mat. */
function fitVersion<V extends { readonly scene: Scene; readonly start: OwnStart }>(version: V): V {
  const { scene } = version;
  const W = scene.widthMm;
  const H = scene.heightMm;
  const zones = scene.zones.map((zone) => {
    const widthMm = Math.min(zone.widthMm, W);
    const heightMm = Math.min(zone.heightMm, H);
    return {
      ...zone,
      widthMm,
      heightMm,
      xMm: clamp(zone.xMm, 0, W - widthMm),
      yMm: clamp(zone.yMm, 0, H - heightMm),
    };
  });
  const roads = scene.roads.map((road) => ({
    ...road,
    points: road.points.map(([x, y]) => [clamp(x, 0, W), clamp(y, 0, H)] as const),
  }));
  const parcels = scene.parcels.map((parcel) => ({
    ...parcel,
    xMm: clamp(parcel.xMm, parcel.sizeMm / 2, W - parcel.sizeMm / 2),
    yMm: clamp(parcel.yMm, parcel.sizeMm / 2, H - parcel.sizeMm / 2),
  }));
  const obstacles = scene.obstacles.map((block) => {
    const lengthMm = Math.min(block.lengthMm, W);
    const widthMm = Math.min(block.widthMm, H);
    return {
      ...block,
      lengthMm,
      widthMm,
      xMm: clamp(block.xMm, lengthMm / 2, W - lengthMm / 2),
      yMm: clamp(block.yMm, widthMm / 2, H - widthMm / 2),
    };
  });
  return {
    ...version,
    scene: { ...scene, zones, roads, parcels, obstacles },
    start: {
      ...version.start,
      xMm: clamp(version.start.xMm, 1, W - 1),
      yMm: clamp(version.start.yMm, 1, H - 1),
    },
  };
}

/** Every piece and the robot moved onto the mat on every version, after the mat was made smaller. */
export function fitScene(level: OwnLevel): OwnLevel {
  return { ...fitVersion(level), trials: level.trials.map(fitVersion) };
}

/**
 * The level proved by a passing program (D4): kept as its solution, unless the level is already
 * proved, as it is, by one with fewer blocks, or the program uses a block the level does not offer.
 */
export function withProof(level: OwnLevel, program: WorkspaceState, now: string): OwnLevel {
  // A program with a block the level does not offer (left from before) proves nothing.
  if (notOffered(program, levelTypes(level)).length > 0) return level;
  const blocks = programShape(program).blocks.length;
  const best = provedBest(level);
  if (best !== null && best <= blocks) return level;
  return { ...level, solution: program, provedFor: fingerprint(level), updatedAt: now };
}

/** The level without its proof: not solved by its maker yet (a loaded proof that failed, D11). */
export const withoutProof = (level: OwnLevel): OwnLevel => ({
  ...level,
  solution: null,
  provedFor: null,
});

/**
 * A goal without its points (D17): points say what a run scored, not whether it passed, so
 * changing them leaves a level's proof standing.
 */
export function unscored(goal: Goal): Goal {
  const { points, bonus, afterAJob, ...rest } = goal;
  void points;
  void bonus;
  void afterAJob;
  return rest as Goal;
}

/** A goal's points, and how they count (D17), as `was` had them. */
const scoring = (was: Goal | undefined): Partial<Goal> =>
  was?.points === undefined
    ? {}
    : {
        points: was.points,
        ...(was.bonus ? { bonus: true as const } : {}),
        ...(was.afterAJob ? { afterAJob: true as const } : {}),
      };

/** The goals' kinds as the maker's list names them (the word tables' `own.kind.*`). */
export const GOAL_KIND_WORDS: readonly (readonly [Goal['kind'], WordKey])[] = [
  ['robot-in', 'own.kind.robotIn'],
  ['robot-inside', 'own.kind.robotInside'],
  ['avoid', 'own.kind.avoid'],
  ['visit', 'own.kind.visit'],
  ['parcel-in', 'own.kind.parcelIn'],
  ['parcel-inside', 'own.kind.parcelInside'],
  ['parcel-off', 'own.kind.parcelOff'],
  ['parcel-still', 'own.kind.parcelStill'],
  ['carried', 'own.kind.carried'],
  ['no-bump', 'own.kind.noBump'],
  ['facing', 'own.kind.facing'],
  ['uses', 'own.kind.uses'],
  ['ends', 'own.kind.ends'],
  ['light-blinks', 'own.kind.light'],
];

/**
 * The zone to keep off, when a goal is made one that keeps off a zone: a zone the maker called a
 * place to keep off, else one no other goal asks the robot or a parcel to reach; the zone the goal
 * had, when that is as good. So the flower bed is offered, not the house the present goes to.
 */
function zoneToKeepOff(level: OwnLevel, was?: Goal): string | undefined {
  const { zones } = level.scene;
  const named = was && 'zone' in was ? was.zone : undefined;
  const others = new Set(
    level.goals.flatMap((goal) => (goal !== was && 'zone' in goal ? [goal.zone] : [])),
  );
  const fits = [
    ...zones.filter((zone) => zone.kind === 'keep-out' && !others.has(zone.id)),
    ...zones.filter((zone) => zone.kind === 'keep-out'),
    ...zones.filter((zone) => zone.id === named && !others.has(zone.id)),
    ...zones.filter((zone) => !others.has(zone.id)),
  ];
  return fits[0]?.id ?? named;
}

/** A goal of this kind, naming the mat's first zone and parcel, and the level's first block. */
export function goalOfKind(kind: Goal['kind'], level: OwnLevel, was?: Goal): Goal {
  return { ...goalOfKindOnly(kind, level, was), ...scoring(was) } as Goal;
}

function goalOfKindOnly(kind: Goal['kind'], level: OwnLevel, was?: Goal): Goal {
  const zone =
    (was && 'zone' in was ? was.zone : undefined) ??
    level.scene.zones.find((each) => each.kind === 'goal')?.id ??
    level.scene.zones[0]?.id ??
    '';
  const parcel =
    (was && 'parcel' in was ? was.parcel : undefined) ?? level.scene.parcels[0]?.id ?? '';
  switch (kind) {
    case 'avoid':
      return { kind, zone: zoneToKeepOff(level, was) ?? zone };
    case 'robot-in':
    case 'robot-inside':
    case 'visit':
      return { kind, zone };
    case 'parcel-in':
    case 'parcel-inside':
    case 'parcel-off':
      return { kind, parcel, zone };
    case 'carried':
    case 'parcel-still':
      return { kind, parcel };
    case 'no-bump':
    case 'ends':
    case 'never-touch':
      return { kind };
    // Projects 2's, 6's and 10's goals (ADR 0033): not in a made level's list, so never asked for
    // here.
    case 'stays':
      return { kind, zone, seconds: 3 };
    case 'clean':
      return { kind, tiles: 1 };
    case 'stop-gently':
      return { kind, mmS: 60 };
    case 'keep-gap':
      return { kind, maxMm: 200 };
    case 'light-blinks':
      return { kind, times: was?.kind === 'light-blinks' ? was.times : 4 };
    case 'facing':
      return { kind, headingDeg: 90, withinDeg: 20 };
    case 'uses': {
      const offered = OWN_BLOCKS.find((block) => block.uses && level.blocks.includes(block.id));
      const uses = offered?.uses ?? { type: 'controls_repeat_ext', name: 'repeat' };
      return { kind, block: uses.type, name: uses.name };
    }
  }
}
