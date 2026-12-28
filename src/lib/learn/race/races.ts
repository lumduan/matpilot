/**
 * The six races (docs/adr/0040-race-levels.md): the child's first plan, the AI's plan, and how a
 * race is shown. MatPilot wrote the AI's plans beforehand; no AI is asked, and the page says so. What
 * a plan does when it runs is in ./run.ts.
 */
import type { WordKey } from '../../i18n/en';
import type { JobId } from './jobs';
import type { PictureName } from './pictures';
import { column, holds, jobsOf, plan, type Place, type Plan } from './plan';

export const RACE_IDS = ['eggs', 'bell', 'tray', 'bridge', 'lift', 'dinner'] as const;
export type RaceId = (typeof RACE_IDS)[number];

/** A part of a race: two races have a second one, where the AI's plan or the day changes. */
export interface Act {
  readonly ai: Plan;
  /** What the AI says with its plan, in a few words. */
  readonly says: WordKey;
  /** The boxes the child starts this act with; without it, the plan they have goes on. */
  readonly start?: Plan;
  /** A box that starts beside the plan and may stay there. */
  readonly spare?: JobId;
  /** When the next act comes: once both plans have run, or once the child's is the best here. */
  readonly next?: 'raced' | 'best';
}

export interface Race {
  readonly id: RaceId;
  readonly acts: readonly [Act & { readonly start: Plan }, ...Act[]];
  /** `move`: boxes are moved. `choose`: they stay, and one is chosen to be quicker (race 3). */
  readonly control: 'move' | 'choose';
  /**
   * Where a box may go: anywhere (`free`), only up or down (`order`, the lift's stops), or up and
   * down in its own column (`columns`: a slider cannot do the other one's job).
   */
  readonly moves: 'free' | 'order' | 'columns';
  /** The first plan must work before it may race; a plan that gets stuck may race (race 4). */
  readonly mustWork: boolean;
  readonly unit: 'min' | 's' | 'floors';
  /** How many times the plan goes round. */
  readonly rounds: number;
  /** The best there is, in the race's unit. races.test.ts tries every plan to prove it. */
  readonly best: number;
  /** How a run is shown: units a second, how high a unit is, and the lowest box (pixels). */
  readonly speed: number;
  readonly perUnit: number;
  readonly lowest: number;
  /** The goal in pictures: `|` is a line between two things, `=` an arrow, `x2` a number. */
  readonly goal: readonly (PictureName | '|' | '=' | `x${number}`)[];
  /** The goal in a few words. */
  readonly few: WordKey;
}

const STIRS: readonly JobId[] = ['stir1', 'stir2', 'stir3'];
/** The two sliders' columns, red's first. */
const columns = (red: readonly JobId[], blue: readonly JobId[]): Plan => plan([red, blue]);

export const RACES: Readonly<Record<RaceId, Race>> = {
  eggs: {
    id: 'eggs',
    acts: [
      {
        start: column('pot', 'boil', 'chop', 'toast'),
        ai: column('chop', 'toast', 'pot', 'boil'),
        says: 'race.says.eggs',
      },
    ],
    control: 'move',
    moves: 'free',
    mustWork: true,
    unit: 'min',
    rounds: 1,
    best: 21,
    speed: 5,
    perUnit: 8,
    lowest: 64,
    goal: ['boil', 'chop', 'toast', '=', 'meal', '|', 'hand', 'x1'],
    few: 'race.few.eggs',
  },
  bell: {
    id: 'bell',
    acts: [
      {
        start: column(...STIRS, 'look'),
        ai: column('stir1', 'look1', 'stir2', 'look2', 'stir3', 'look3'),
        says: 'race.says.bell',
      },
    ],
    control: 'move',
    moves: 'free',
    mustWork: true,
    unit: 's',
    rounds: 1,
    best: 15,
    speed: 2.4,
    perUnit: 18,
    lowest: 64,
    goal: ['stir', 'x3', '|', 'guest', '=', 'flag'],
    few: 'race.few.bell',
  },
  tray: {
    id: 'tray',
    acts: [
      {
        start: plan([['press'], ['stamp'], ['check']], [['turn']]),
        ai: { ...plan([['press'], ['stamp'], ['check']], [['turn']]), fast: 'stamp' },
        says: 'race.says.tray',
      },
    ],
    control: 'choose',
    moves: 'free',
    mustWork: true,
    unit: 's',
    rounds: 6,
    best: 24,
    speed: 5,
    perUnit: 26,
    lowest: 64,
    goal: ['press', 'stamp', 'check', 'turn', 'x6', '|', 'bolt', 'x1'],
    few: 'race.few.tray',
  },
  bridge: {
    id: 'bridge',
    acts: [
      {
        start: columns(['redLeft', 'redRight'], ['blueRight', 'blueLeft']),
        ai: columns(['redBack', 'redWait'], ['blueBack', 'blueWait']),
        says: 'race.says.bridge',
        next: 'raced',
      },
      {
        ai: {
          ...columns(['redBack', 'redWait', 'redOver'], ['blueBack', 'blueWait', 'blueOver']),
          takes: { blueWait: 5 },
        },
        says: 'race.says.bridge2',
      },
    ],
    control: 'move',
    moves: 'columns',
    mustWork: false,
    unit: 's',
    rounds: 1,
    best: 3.6,
    speed: 1.3,
    perUnit: 34,
    lowest: 62,
    goal: ['redOver', '|', 'blueOver'],
    few: 'race.few.bridge',
  },
  lift: {
    id: 'lift',
    acts: [
      {
        start: column('floor5', 'floor2', 'floor4', 'floor3'),
        ai: column('floor2', 'floor3', 'floor4', 'floor5'),
        says: 'race.says.lift',
        next: 'best',
      },
      {
        start: column('floor2', 'floor1'),
        spare: 'floor5',
        ai: column('floor2', 'floor1'),
        says: 'race.says.lift',
      },
    ],
    control: 'move',
    moves: 'order',
    mustWork: true,
    unit: 'floors',
    rounds: 1,
    best: 2.5,
    speed: 2,
    perUnit: 40,
    lowest: 58,
    goal: ['lift', '=', 'everybody', '|', 'clock'],
    few: 'race.few.lift',
  },
  dinner: {
    id: 'dinner',
    acts: [
      {
        start: column('bread', 'breadOn', 'egg', 'eggOn'),
        spare: 'wait',
        ai: plan([
          ['bread', 'breadOn'],
          ['wait', 'egg', 'eggOn'],
        ]),
        says: 'race.says.dinner',
      },
    ],
    control: 'move',
    moves: 'free',
    mustWork: true,
    unit: 's',
    rounds: 1,
    best: 12,
    speed: 2.6,
    perUnit: 20,
    lowest: 64,
    goal: ['bread', 'egg', '=', 'dinner', '|', 'plate', 'x1'],
    few: 'race.few.dinner',
  },
};

/**
 * Where a box may go now. A place that would leave the plan as it is is not one of them. The page
 * shows these and no others, and races.test.ts finds every plan there is by them.
 */
export function placesFor(race: RaceId, act: number, plan: Plan, job: JobId): Place[] {
  const { moves, control, acts } = RACES[race];
  if (control === 'choose') return [];
  const places: Place[] = [];
  const alone = (level: Plan['levels'][number] | undefined) =>
    level !== undefined && level.flat().every((each) => each === job);

  if (moves !== 'columns') {
    for (let at = 0; at <= plan.levels.length; at += 1) {
      if (!alone(plan.levels[at]) && !alone(plan.levels[at - 1]))
        places.push({ kind: 'level', at });
    }
  }
  plan.levels.forEach((level, i) => {
    if (level.length === 1) {
      if (moves === 'free' && !alone(level)) places.push({ kind: 'beside', level: i });
      return;
    }
    if (moves === 'order') return;
    level.forEach((branch, c) => {
      if (branch.every((each) => each === job)) return;
      if (moves === 'columns' && !branch.includes(job)) return;
      branch.forEach((each, at) => {
        if (each === job) return;
        if (branch[at - 1] !== job) places.push({ kind: 'in', level: i, branch: c, at });
        if (at === branch.length - 1) {
          places.push({ kind: 'in', level: i, branch: c, at: at + 1 });
        }
      });
    });
  });
  if (acts[act]!.spare === job && holds(plan, job)) places.push({ kind: 'out' });
  return places;
}

/** The boxes the child can move or choose now, those beside the plan too. */
export function boxesOf(race: RaceId, act: number, plan: Plan): JobId[] {
  const { control, acts } = RACES[race];
  if (control === 'choose') return jobsOf(plan).filter((job) => job !== 'turn');
  const spare = acts[act]!.spare;
  return spare && !holds(plan, spare) ? [...jobsOf(plan), spare] : jobsOf(plan);
}
