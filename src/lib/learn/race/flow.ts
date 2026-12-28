/**
 * The way through a race (docs/adr/0040-race-levels.md): the child's plan, the race against the
 * AI's, a better plan, and the star. A pure state and its moves, and the one thing the page says at
 * each moment, with its one button. The clock of a run is the page's (src/hooks/useRace.ts).
 */
import type { WordKey } from '../../i18n/en';
import { jobOf, type JobId } from './jobs';
import type { PictureName } from './pictures';
import { holds, place, samePlan, WAIT, type Place, type Plan } from './plan';
import { boxesOf, placesFor, RACES, type RaceId } from './races';
import {
  isBest,
  PRESSES,
  run,
  shown,
  slackOf,
  sparedJobs,
  versionMissed,
  winner,
  type Outcome,
} from './run';

/**
 * - plan: the child's own plan; the AI's is locked;
 * - guess: both plans side by side: who wins?
 * - better: both have raced; the child mends theirs;
 * - late: the plan is the best; which box can't be late?
 * - done: the star.
 */
export type Stage = 'plan' | 'guess' | 'better' | 'late' | 'done';

export interface RaceState {
  readonly race: RaceId;
  readonly stage: Stage;
  readonly act: number;
  readonly plan: Plan;
  /** The plan as it is now has run. */
  readonly ran: boolean;
  /** The plan was changed since the two raced, or the act is new: there is something to run. */
  readonly changed: boolean;
  readonly playing: boolean;
  /** The box being moved. */
  readonly picked: JobId | null;
  readonly undo: readonly Plan[];
  /** The set of presses of the run that plays or played last (race 2). */
  readonly version: number;
  readonly guess: 'me' | 'ai' | null;
  /** Who won the last race, until the plan changes or the next act has been run. */
  readonly won: 'me' | 'ai' | 'none' | null;
  /** The act has just changed. */
  readonly newAct: boolean;
  /** The box pressed last that may be late (stage `late`). */
  readonly spared: JobId | null;
}

export type RaceMove =
  | { readonly type: 'pick'; readonly job: JobId | null }
  | { readonly type: 'place'; readonly job: JobId; readonly where: Place }
  | { readonly type: 'wait'; readonly seconds: number }
  | { readonly type: 'undo' }
  | { readonly type: 'run' }
  | { readonly type: 'finish' }
  | { readonly type: 'meet' }
  | { readonly type: 'guess'; readonly who: 'me' | 'ai' }
  | { readonly type: 'late'; readonly job: JobId }
  | { readonly type: 'again' };

const MAX_UNDO = 40;

export function startOf(race: RaceId): RaceState {
  return {
    race,
    stage: 'plan',
    act: 0,
    plan: RACES[race].acts[0].start,
    ran: false,
    changed: false,
    playing: false,
    picked: null,
    undo: [],
    version: 0,
    guess: null,
    won: null,
    newAct: false,
    spared: null,
  };
}

/** Whether boxes can be moved now. */
export const canEdit = (state: RaceState): boolean =>
  !state.playing && (state.stage === 'plan' || state.stage === 'better');

export const aiPlan = (state: RaceState): Plan => RACES[state.race].acts[state.act]!.ai;

export const outcomeOf = (state: RaceState): Outcome =>
  run(state.race, state.plan, { act: state.act, version: state.version });
export const aiOutcomeOf = (state: RaceState): Outcome =>
  run(state.race, aiPlan(state), { act: state.act, version: state.version });

function changePlan(state: RaceState, plan: Plan): RaceState {
  if (samePlan(plan, state.plan)) return { ...state, picked: null };
  return {
    ...state,
    plan,
    undo: [...state.undo, state.plan].slice(-MAX_UNDO),
    ran: false,
    changed: true,
    picked: null,
    won: null,
  };
}

/** The set of presses the next run shows: one the plan misses somebody in, if there is one. */
function nextVersion(state: RaceState): number {
  if (state.race !== 'bell') return 0;
  const from = state.ran || state.stage !== 'plan' ? state.version + 1 : state.version;
  return versionMissed(state.plan, from) ?? from % PRESSES.length;
}

export function step(state: RaceState, move: RaceMove): RaceState {
  switch (move.type) {
    case 'pick': {
      if (!canEdit(state)) return state;
      if (move.job === null || move.job === state.picked) return { ...state, picked: null };
      if (!boxesOf(state.race, state.act, state.plan).includes(move.job)) return state;
      // Race 3: the boxes stay where they are, and one is chosen to be quicker.
      if (RACES[state.race].control === 'choose') {
        const fast = state.plan.fast === move.job ? null : move.job;
        return changePlan(state, { ...state.plan, fast });
      }
      return { ...state, picked: move.job };
    }
    case 'place':
      if (!canEdit(state)) return state;
      return isPlace(state, move.job, move.where)
        ? changePlan(state, place(state.plan, move.job, move.where))
        : { ...state, picked: null };
    case 'wait': {
      if (!canEdit(state)) return state;
      const wait = Math.min(WAIT.max, Math.max(WAIT.min, Math.round(move.seconds)));
      const next = changePlan(state, { ...state.plan, wait });
      // The slider is dragged through many times: one Undo takes back the whole drag.
      const before = state.undo.at(-1);
      const sliding =
        before && samePlan({ ...before, wait: 0 }, { ...state.plan, wait: 0 }) && state.changed;
      return sliding ? { ...next, undo: state.undo } : next;
    }
    case 'undo': {
      const plan = state.undo.at(-1);
      if (!plan || !canEdit(state)) return state;
      return {
        ...state,
        plan,
        undo: state.undo.slice(0, -1),
        ran: false,
        changed: true,
        picked: null,
        won: null,
      };
    }
    case 'run':
      if (!canEdit(state)) return state;
      return { ...state, playing: true, picked: null, version: nextVersion(state), newAct: false };
    case 'meet':
      return state.stage === 'plan' && state.ran && !state.playing
        ? { ...state, stage: 'guess', picked: null }
        : state;
    case 'guess':
      return state.stage === 'guess' && !state.playing
        ? { ...state, guess: move.who, playing: true, version: nextVersion(state) }
        : state;
    case 'finish':
      return state.playing ? finished({ ...state, playing: false, ran: true }) : state;
    case 'late':
      if (state.stage !== 'late') return state;
      return slackOf(state.race, state.plan, move.job) > 0
        ? { ...state, spared: move.job }
        : { ...state, stage: 'done', spared: null };
    case 'again':
      return startOf(state.race);
  }
}

function isPlace(state: RaceState, job: JobId, where: Place): boolean {
  const key = JSON.stringify(where);
  return placesFor(state.race, state.act, state.plan, job).some(
    (each) => JSON.stringify(each) === key,
  );
}

/** A run is over: what comes next. */
function finished(state: RaceState): RaceState {
  if (state.stage === 'plan') return state;
  const raced: RaceState = {
    ...state,
    stage: 'better',
    changed: false,
    won: winner(outcomeOf(state), aiOutcomeOf(state)),
  };
  const best = isBest(state.race, state.act, state.plan);
  const { acts } = RACES[state.race];
  const next = acts[state.act + 1];
  if (next) {
    if (acts[state.act]!.next === 'best' && !best) return raced;
    return {
      ...raced,
      act: state.act + 1,
      plan: next.start ?? state.plan,
      // The boxes are others now: there is no way back to the last act's.
      undo: next.start ? [] : state.undo,
      ran: false,
      changed: true,
      newAct: true,
    };
  }
  if (!best) return raced;
  return { ...raced, stage: sparedJobs(state.race, state.plan).length > 0 ? 'late' : 'done' };
}

/** What the page's one button does. */
export type ButtonAct = 'run' | 'skip' | 'leave' | 'meet' | 'next';
export interface RaceButton {
  readonly act: ButtonAct;
  readonly words: WordKey;
  readonly picture: PictureName;
  readonly off?: boolean;
}

/** A few words, with what goes in their slots. */
export interface FewWords {
  readonly key: WordKey;
  readonly values?: Readonly<Record<string, string | number>>;
}

/** What the page says now: pictures, a few words, and the one button (greyed when a chart or a box is asked for). */
export interface RaceMessage {
  readonly tone: 'plain' | 'good' | 'bad';
  readonly pictures: readonly (PictureName | `x${number}`)[];
  readonly words: readonly FewWords[];
  readonly button: RaceButton;
}

const RUN = { act: 'run', words: 'race.run', picture: 'play' } as const;
const RUN_OFF: RaceButton = { ...RUN, off: true };

/** A race's time in its own unit: "21 min", "3.6 s", "2.5 floors". */
export const inUnit = (race: RaceId, value: number): FewWords => ({
  key: `race.unit.${RACES[race].unit}`,
  values: { n: shown(value) },
});

/** How a run ended, as a few words: its time, the people noticed, the average wait. */
export function resultOf(outcome: Outcome): FewWords {
  if (outcome.race === 'bell' && outcome.ok) {
    return {
      key: 'race.result.seen',
      values: {
        n: outcome.guests.filter((guest) => guest.seen !== null).length,
        of: outcome.guests.length,
      },
    };
  }
  if (outcome.waits) return inUnit('lift', outcome.waits.average);
  if (outcome.never) return { key: 'race.result.never' };
  if (!outcome.ok) return { key: 'race.result.notDone' };
  return inUnit(outcome.race, outcome.end);
}

const missedBy = (outcome: Outcome) => outcome.guests.filter((guest) => guest.seen === null).length;

/** What was wrong or worth a look in the plan's last run, or `null` when nothing was. */
function trouble(outcome: Outcome): Pick<RaceMessage, 'tone' | 'pictures' | 'words'> | null {
  if (outcome.fault) {
    const { jobs, lacks, why } = outcome.fault;
    const one = lacks === 'hand' || lacks === 'plate' ? (['x1'] as const) : [];
    const boxes = outcome.race === 'bell' ? (['stir', 'stir'] as const) : jobs.map(pictureOf);
    const need = outcome.race === 'bell' ? [] : [lacks];
    return { tone: 'bad', pictures: [...boxes, ...need, ...one, 'no'], words: [{ key: why }] };
  }
  if (outcome.race === 'bridge' && outcome.never) {
    return { tone: 'bad', pictures: ['sliders', 'no'], words: [{ key: 'race.say.stuck' }] };
  }
  if (outcome.race === 'lift' && outcome.never) {
    return {
      tone: 'bad',
      pictures: ['floor5', 'last', 'no'],
      words: [{ key: 'race.say.forgotten' }],
    };
  }
  const missed = missedBy(outcome);
  if (missed > 0) {
    return {
      tone: 'plain',
      pictures: ['guest', 'no'],
      words: [{ key: 'race.say.missed', values: { n: missed } }],
    };
  }
  if (outcome.cold > 1) {
    return { tone: 'plain', pictures: ['egg', 'cold'], words: [{ key: 'race.say.cold' }] };
  }
  return null;
}

/** The thing to look for while mending the plan, in pictures and few words. */
const LOOK_FOR: Readonly<
  Record<RaceId, { readonly pictures: readonly PictureName[]; readonly words: WordKey }>
> = {
  eggs: { pictures: ['side'], words: 'race.say.faster' },
  bell: { pictures: ['guest', 'flag'], words: 'race.say.missNone' },
  tray: { pictures: ['free'], words: 'race.say.waitingFor' },
  bridge: { pictures: ['redOver', 'blueOver'], words: 'race.say.bothAcross' },
  lift: { pictures: ['everybody', 'clock'], words: 'race.say.shorter' },
  dinner: { pictures: ['side'], words: 'race.say.faster' },
};

/** What the page asks before the first run. */
const FIRST: Readonly<
  Record<RaceId, { readonly pictures: readonly PictureName[]; readonly words: WordKey }>
> = {
  eggs: { pictures: ['side'], words: 'race.say.together' },
  bell: { pictures: ['guest'], words: 'race.say.whenPressed' },
  tray: { pictures: ['bolt'], words: 'race.say.whichFaster' },
  bridge: { pictures: ['sliders'], words: 'race.say.bothAcross' },
  lift: { pictures: ['lift'], words: 'race.say.whichFirst' },
  dinner: { pictures: ['side'], words: 'race.say.together' },
};

/** What the star says: the idea of the race. */
const IDEA: Readonly<Record<RaceId, WordKey>> = {
  eggs: 'race.idea.path',
  bell: 'race.idea.bell',
  tray: 'race.idea.path',
  bridge: 'race.idea.bridge',
  lift: 'race.idea.lift',
  dinner: 'race.idea.path',
};
const IDEA_PICTURES: Readonly<Record<RaceId, readonly PictureName[]>> = {
  eggs: ['star', 'bridge', 'rocket'],
  bell: ['star', 'bell'],
  tray: ['star', 'bridge', 'rocket'],
  bridge: ['star', 'redLeft', 'blueLeft'],
  lift: ['star', 'lift', 'floor5'],
  dinner: ['star', 'bridge', 'rocket'],
};

export function messageOf(state: RaceState): RaceMessage {
  const { race, stage, plan } = state;
  const plain = (
    pictures: RaceMessage['pictures'],
    words: WordKey | readonly FewWords[],
    button: RaceButton,
  ): RaceMessage => ({
    tone: 'plain',
    pictures,
    words: typeof words === 'string' ? [{ key: words }] : words,
    button,
  });
  if (state.playing) {
    const both = race === 'lift' ? 'lift' : race === 'bridge' ? 'sliders' : 'side';
    return plain(
      [both],
      race === 'eggs' || race === 'dinner' || race === 'tray'
        ? 'race.say.atOnce'
        : 'race.say.watch',
      {
        act: 'skip',
        words: 'race.skip',
        picture: 'skip',
      },
    );
  }
  if (state.picked) {
    return plain([pictureOf(state.picked)], 'race.say.where', {
      act: 'leave',
      words: 'race.leave',
      picture: 'leave',
    });
  }
  const outcome = outcomeOf(state);

  if (stage === 'plan') {
    if (!state.ran) {
      const choose = RACES[race].control === 'choose';
      const ready = choose ? plan.fast !== null : state.changed;
      return plain(FIRST[race].pictures, ready ? 'race.say.ready' : FIRST[race].words, {
        ...RUN,
        off: choose && plan.fast === null,
      });
    }
    const wrong = trouble(outcome);
    if (wrong && (outcome.fault || !canMeet(state))) return { ...wrong, button: RUN };
    const meet = { act: 'meet', words: 'race.meet', picture: 'ai' } as const;
    if (wrong) return { ...wrong, button: meet };
    return { tone: 'good', pictures: ['flag'], words: [resultOf(outcome)], button: meet };
  }
  if (stage === 'guess') return plain(['me', 'ai'], 'race.say.whoWins', RUN_OFF);
  if (stage === 'better') {
    if (state.newAct && state.won !== null) {
      return race === 'bridge'
        ? plain(
            ['sliders', 'no', 'ai', 'wait'],
            [{ key: 'race.say.stuck' }, { key: 'race.say.oneNumber' }],
            RUN,
          )
        : plain(
            ['floor2', 'floor1', 'floor5'],
            [...wonWords(state), { key: 'race.say.busy' }],
            RUN,
          );
    }
    if (state.ran) {
      const wrong = trouble(outcome);
      const again = { ...RUN, off: !state.changed };
      if (wrong) {
        // Who won is worth saying beside a plan that was finished.
        const words = wrong.tone === 'bad' ? wrong.words : [...wonWords(state), ...wrong.words];
        return { ...wrong, words, button: again };
      }
      const won: RaceMessage['pictures'] =
        state.won === 'none' ? ['me', 'ai'] : ['cup', state.won ?? 'me'];
      return plain(won, [...wonWords(state), { key: LOOK_FOR[race].words }], again);
    }
    return plain(LOOK_FOR[race].pictures, 'race.say.ready', RUN);
  }
  if (stage === 'late') {
    if (!state.spared) {
      return {
        tone: 'good',
        pictures: ['clock'],
        words: [{ key: 'race.say.whichLate' }],
        button: RUN_OFF,
      };
    }
    const by = slackOf(race, plan, state.spared);
    return plain(
      [pictureOf(state.spared), 'free'],
      [{ key: `race.late.${RACES[race].unit === 'min' ? 'min' : 's'}`, values: { n: by } }],
      RUN_OFF,
    );
  }
  return {
    tone: 'good',
    pictures: IDEA_PICTURES[race],
    words: [{ key: IDEA[race] }],
    button: { act: 'next', words: 'race.next', picture: 'next' },
  };
}

/** Whether the first plan may race: it works, or being stuck is what the race is about. */
export const canMeet = (state: RaceState): boolean =>
  !RACES[state.race].mustWork || outcomeOf(state).ok;

function wonWords(state: RaceState): FewWords[] {
  if (state.won === null) return [];
  if (state.won !== 'none') return [{ key: state.won === 'me' ? 'race.won.me' : 'race.won.ai' }];
  return [{ key: 'race.won.none' }];
}

const pictureOf = (job: JobId): PictureName => jobOf(job).picture;

/** Whether the spare box lies beside the plan now, and which it is. */
export function spareOf(
  state: RaceState,
): { readonly job: JobId; readonly inside: boolean } | null {
  const job = RACES[state.race].acts[state.act]!.spare;
  return job ? { job, inside: holds(state.plan, job) } : null;
}
