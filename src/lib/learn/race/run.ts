/**
 * What a plan does when it runs (docs/adr/0040-race-levels.md): when each job happens, what goes
 * wrong, how long it takes, and which plan wins. A small simulation of each race, with nothing
 * drawn here (./scenes.ts, ./layout.ts) and no clock but the plan's own.
 */
import type { WordKey } from '../../i18n/en';
import { floorOf, GLANCE, jobOf, JOBS, type JobId } from './jobs';
import type { PictureName } from './pictures';
import { jobsOf, WAIT, type Plan } from './plan';
import { RACES, type RaceId } from './races';

/** A job of a plan, with its time. */
export interface Step {
  readonly job: JobId;
  readonly level: number;
  readonly branch: number;
  /** How many branches its level has. */
  readonly branches: number;
  readonly from: number;
  readonly to: number;
  /** After the last job of a branch: how long the branch waits for the others. */
  readonly free: number;
  readonly last: boolean;
  /** Before the first job of a branch: how long the branch waits (race 4's second slider). */
  readonly before: number;
  /** Never reached: what it needs is never free (race 4). */
  readonly never: boolean;
}

/** What went wrong first: the run stops there. */
export interface Fault {
  readonly at: number;
  readonly why: WordKey;
  /** The boxes it is about, and what they lacked. */
  readonly jobs: readonly JobId[];
  readonly lacks: PictureName;
  /** Two arms over one plate. */
  readonly crash: boolean;
}

/** Somebody presses the counter's button, from `from` to `to` seconds. */
export interface Press {
  readonly from: number;
  readonly to: number;
}
export interface Guest extends Press {
  /** When the plan noticed them, or `null` when it never did. */
  readonly seen: number | null;
}

/** The lift stops at a floor: how long its people had waited. */
export interface Visit {
  readonly job: JobId;
  readonly from: number;
  readonly to: number;
  readonly waited: number;
}

export interface Outcome {
  readonly race: RaceId;
  readonly act: number;
  readonly steps: readonly Step[];
  readonly levels: readonly { readonly from: number; readonly to: number }[];
  /** How long the chart is: one round of the plan. */
  readonly round: number;
  readonly rounds: number;
  /** When the run is over, or where it stopped. */
  readonly end: number;
  /** Everything was done. */
  readonly ok: boolean;
  /** It would go on for ever and never be done. */
  readonly never: boolean;
  readonly fault: Fault | null;
  /** Lower is better, the first number first. `Infinity` for a plan that is never done. */
  readonly score: readonly number[];
  /** How long the egg lay in the pan when it was done (race 6). */
  readonly cold: number;
  readonly guests: readonly Guest[];
  readonly visits: readonly Visit[];
  /** The two waits of race 5; `longest` is `null` when somebody waits for ever. */
  readonly waits: { readonly average: number; readonly longest: number | null } | null;
}

export interface RunOptions {
  readonly act?: number;
  /** Which set of presses comes (race 2). */
  readonly version?: number;
  /** A job that takes longer than planned, to find out which one may not (`slackOf`). */
  readonly late?: { readonly job: JobId; readonly by: number };
}

/**
 * When the three guests of race 2 press. The page shows one set a run, and a plan passes only when
 * it misses nobody in any of them. Each has a quick press (0.3 s) early, in the middle or late, and
 * no two have one at the same moment, so a look at a lucky moment is found out.
 */
export const PRESSES: readonly (readonly Press[])[] = [
  [
    { from: 3, to: 5.3 },
    { from: 7, to: 7.3 },
    { from: 12, to: 12.3 },
  ],
  [
    { from: 2, to: 2.3 },
    { from: 8, to: 10.3 },
    { from: 13, to: 13.3 },
  ],
  [
    { from: 4, to: 4.3 },
    { from: 6, to: 6.3 },
    { from: 11, to: 11.3 },
  ],
];

/** The busy day of race 5 lasts this long, in floors travelled: three rounds of the best plans. */
const BUSY_DAY = 24;
/** Race 4: the AI's first plan is watched for a minute. */
const A_MINUTE = 60;
/** How long a run is watched after something went wrong. */
const AFTER_A_FAULT = 0.9;

/** Whether the look has a place beside other jobs: then it is a bell, not one look. */
export function isBell(plan: Plan, job: JobId): boolean {
  return (
    job === 'look' &&
    plan.levels.some(
      (level) => level.length > 1 && level.some((b) => b.length === 1 && b[0] === job),
    )
  );
}

/** How long a job of the plan takes, but for the lift's stops, which depend on the one before. */
function secondsOf(plan: Plan, job: JobId, late: RunOptions['late']): number {
  const own = job === 'wait' ? plan.wait : (plan.takes?.[job] ?? jobOf(job).takes);
  return own - (plan.fast === job ? 1 : 0) + (late?.job === job ? late.by : 0);
}

/** Every job with its time: a level begins when the one before it is over. */
function lay(plan: Plan, takes: (job: JobId) => number) {
  const steps: Step[] = [];
  const levels: { from: number; to: number }[] = [];
  let time = 0;
  plan.levels.forEach((level, i) => {
    const from = time;
    const length = (branch: readonly JobId[]) =>
      branch.reduce((sum, job) => sum + (isBell(plan, job) ? 0 : takes(job)), 0);
    const to = from + Math.max(...level.map(length));
    level.forEach((branch, c) => {
      let at = from;
      branch.forEach((job, n) => {
        // The bell listens as long as the jobs beside it go on.
        const end = isBell(plan, job) ? to : at + takes(job);
        const last = n === branch.length - 1;
        steps.push({
          job,
          level: i,
          branch: c,
          branches: level.length,
          from: at,
          to: end,
          free: last ? to - end : 0,
          last,
          before: 0,
          never: false,
        });
        at = end;
      });
    });
    levels.push({ from, to });
    time = to;
  });
  // A branch's free time comes after its last job, but any job of the branch may use it.
  const freeOf = (step: Step) =>
    steps.find((each) => each.level === step.level && each.branch === step.branch && each.last)!
      .free;
  return { steps: steps.map((step) => ({ ...step, free: freeOf(step) })), levels, round: time };
}

export function run(race: RaceId, plan: Plan, options: RunOptions = {}): Outcome {
  const act = options.act ?? 0;
  switch (race) {
    case 'bridge':
      return runBridge(plan, act);
    case 'lift':
      return runLift(plan, act);
    default:
      return runJobs(race, plan, act, options);
  }
}

const overlap = (a: Step, b: Step) => a.from < b.to && b.from < a.to;

/** Races 1, 2, 3 and 6: jobs that need hands, a spoon or a plate. */
function runJobs(race: RaceId, plan: Plan, act: number, options: RunOptions): Outcome {
  const { steps, levels, round } = lay(plan, (job) => secondsOf(plan, job, options.late));
  const at = (job: JobId) => steps.find((step) => step.job === job)!;
  const { rounds } = RACES[race];
  const faults: Fault[] = [];
  const fault = (from: number, why: WordKey, jobs: JobId[], lacks: PictureName, crash = false) =>
    faults.push({ at: from, why, jobs, lacks, crash });
  /** Two jobs at once that need the same one thing. */
  const oneAtATime = (jobs: readonly JobId[], why: WordKey, lacks: PictureName, crash = false) => {
    jobs.forEach((a, i) =>
      jobs.slice(i + 1).forEach((b) => {
        if (overlap(at(a), at(b)))
          fault(Math.max(at(a).from, at(b).from), why, [a, b], lacks, crash);
      }),
    );
  };
  let cold = 0;

  if (race === 'eggs') {
    if (at('boil').from < at('pot').to) {
      fault(at('boil').from, 'race.fault.potFirst', ['boil'], 'pot');
    }
    oneAtATime(['pot', 'chop', 'toast'], 'race.fault.hands', 'hand');
  }
  if (race === 'bell') {
    const stirs = jobsOf(plan).filter((job) => job.startsWith('stir'));
    oneAtATime(stirs, 'race.fault.spoon', 'stir');
  }
  if (race === 'dinner') {
    const [bread, breadOn, egg, eggOn] = [at('bread'), at('breadOn'), at('egg'), at('eggOn')];
    if (breadOn.from < bread.to) fault(breadOn.from, 'race.fault.notReady', ['breadOn'], 'bread');
    if (eggOn.from < egg.to) fault(eggOn.from, 'race.fault.notReady', ['eggOn'], 'egg');
    if (overlap(breadOn, eggOn)) {
      oneAtATime(['breadOn', 'eggOn'], 'race.fault.plate', 'plate', true);
    } else if (eggOn.from < breadOn.from) {
      fault(eggOn.from, 'race.fault.toastFirst', ['eggOn'], 'breadOn');
    }
    cold = Math.max(0, eggOn.from - egg.to);
  }
  faults.sort((a, b) => a.at - b.at);
  const first = faults[0] ?? null;
  const end = first ? first.at + AFTER_A_FAULT : round * rounds;

  const guests = race === 'bell' ? guestsOf(steps, plan, options.version ?? 0, end) : [];
  const missed = guests.filter((guest) => guest.seen === null).length;
  return {
    race,
    act,
    steps,
    levels,
    round,
    rounds,
    end,
    ok: !first,
    never: false,
    fault: first,
    score: first ? [Infinity] : race === 'bell' ? [missed, end] : [end, cold > 1 ? 1 : 0],
    cold,
    guests,
    visits: [],
    waits: null,
  };
}

/** Who was noticed: by a look while they press, or by the bell at once. */
function guestsOf(steps: readonly Step[], plan: Plan, version: number, end: number): Guest[] {
  const eyes = steps.filter((step) => step.job.startsWith('look') && step.from < end);
  return PRESSES[version % PRESSES.length]!.map((press) => {
    const seen = eyes
      .filter((eye) =>
        isBell(plan, eye.job)
          ? press.from < eye.to && press.to > eye.from
          : press.from <= eye.from && eye.from <= press.to,
      )
      .map((eye) => Math.max(press.from, eye.from));
    return { ...press, seen: seen.length > 0 ? Math.min(...seen) : null };
  });
}

/**
 * Race 4: two sliders on a bridge in two halves. The child's plan is the order in which each takes
 * the halves, and it lets go of both once it is across. Whoever stands at a half takes it first.
 */
function runBridge(plan: Plan, act: number): Outcome {
  const [red, blue] = plan.levels[0]! as readonly [readonly JobId[], readonly JobId[]];
  const base = {
    race: 'bridge',
    act,
    fault: null,
    cold: 0,
    guests: [],
    visits: [],
    waits: null,
  } as const;
  if (red.includes('redBack')) {
    // The AI's plan: go in, stop nose to nose, back off, wait, and go in again.
    const { steps, levels, round } = lay(plan, (job) => secondsOf(plan, job, undefined));
    const over = red.includes('redOver');
    return {
      ...base,
      steps,
      levels,
      round,
      rounds: over ? 1 : A_MINUTE / round,
      end: over ? round : A_MINUTE,
      ok: over,
      never: !over,
      score: over ? [round] : [Infinity],
    };
  }
  const half = JOBS.redLeft.takes;
  const side = (job: JobId) => (job.endsWith('Left') ? 'left' : 'right');
  const stuck = side(red[0]!) !== side(blue[0]!);
  // Both want the same half first: it goes to the one who stands there, red at the left.
  const waits = stuck ? null : side(red[0]!) === 'left' ? 1 : 0;
  const steps = [red, blue].flatMap((branch, c) =>
    branch.map((job, n): Step => {
      const from = (waits === c ? 2 * half : 0) + n * half;
      return {
        job,
        level: 0,
        branch: c,
        branches: 2,
        from,
        to: from + half,
        free: !stuck && waits !== c && n === 1 ? 2 * half : 0,
        last: n === 1,
        before: waits === c && n === 0 ? 2 * half : 0,
        never: stuck && n === 1,
      };
    }),
  );
  const round = (stuck ? 2 : 4) * half;
  return {
    ...base,
    steps,
    levels: [{ from: 0, to: round }],
    round,
    rounds: 1,
    end: round,
    ok: !stuck,
    never: stuck,
    score: stuck ? [Infinity] : [round],
  };
}

/**
 * Race 5: the lift starts on floor 1, and a stop takes as long as the way to it. On the busy day
 * (the second act) the plan goes round, and somebody new presses as soon as the lift leaves a floor.
 */
function runLift(plan: Plan, act: number): Outcome {
  const stops = jobsOf(plan);
  const visits: Visit[] = [];
  let floor = 1;
  let time = 0;
  const pressed = new Map<JobId, number>();
  const stop = (job: JobId) => {
    // Where it stands already, the doors open at once: a moment, so that its box has a place.
    const to = time + (Math.abs(floorOf(job)! - floor) || GLANCE);
    visits.push({ job, from: time, to, waited: to - (pressed.get(job) ?? 0) });
    pressed.set(job, to);
    floor = floorOf(job)!;
    time = to;
  };
  stops.forEach(stop);
  const round = time;
  if (act > 0) {
    for (let i = 0; time < BUSY_DAY && round > 0; i += 1) stop(stops[i % stops.length]!);
  }
  const { steps, levels } = lay(plan, (job) => {
    const visit = visits.find((each) => each.job === job)!;
    return visit.to - visit.from;
  });
  const forgotten = act > 0 && !stops.includes('floor5');
  const waited = visits.map((visit) => visit.waited);
  const average = waited.reduce((sum, each) => sum + each, 0) / waited.length;
  const longest = forgotten ? null : Math.max(...waited);
  return {
    race: 'lift',
    act,
    steps,
    levels,
    round,
    rounds: act > 0 ? time / round : 1,
    end: time,
    ok: true,
    never: forgotten,
    fault: null,
    // On the quiet day the average decides; on the busy one, whether anybody is forgotten.
    score: act > 0 ? [longest ?? Infinity, average] : [average, longest!],
    cold: 0,
    guests: [],
    visits,
    waits: { average, longest },
  };
}

/** Where on its chart a plan is at a moment of its run: the chart shows one round. */
export function chartTime(outcome: Outcome, time: number): number {
  const { race, round, end, visits, steps } = outcome;
  if (time <= 0) return 0;
  // Stuck nose to nose: neither ever gets on.
  if (outcome.never && outcome.rounds === 1 && race === 'bridge') return Math.min(time, round / 2);
  if (time >= end) return outcome.fault ? end : round;
  if (race === 'lift') {
    const visit = visits.find((each) => time <= each.to) ?? visits.at(-1);
    if (!visit) return 0;
    const step = steps.find((each) => each.job === visit.job)!;
    const part = Math.min(1, (time - visit.from) / (visit.to - visit.from || 1));
    return step.from + part * (step.to - step.from);
  }
  return outcome.rounds === 1 ? time : time % round;
}

/** Who wins: `none` when both are as good, or neither is ever done. */
export function winner(mine: Outcome, ai: Outcome): 'me' | 'ai' | 'none' {
  for (let i = 0; i < Math.max(mine.score.length, ai.score.length); i += 1) {
    const [a, b] = [mine.score[i] ?? 0, ai.score[i] ?? 0];
    // Times are sums of tenths: a difference below a hundredth is none.
    if (a !== b && !(Math.abs(a - b) < 0.01)) return a < b ? 'me' : 'ai';
  }
  return 'none';
}

/** The first set of presses after `from` that the plan misses somebody in, or `null`. */
export function versionMissed(plan: Plan, from = 0): number | null {
  for (let i = 0; i < PRESSES.length; i += 1) {
    const version = (from + i) % PRESSES.length;
    const outcome = run('bell', plan, { version });
    if (!outcome.ok || outcome.guests.some((guest) => guest.seen === null)) return version;
  }
  return null;
}

/** Whether a plan is as good as there is in this act of the race. */
export function isBest(race: RaceId, act: number, plan: Plan): boolean {
  const outcome = run(race, plan, { act });
  if (!outcome.ok || outcome.never) return false;
  const { best } = RACES[race];
  const within = (value: number) => value <= best + 0.01;
  switch (race) {
    case 'bell':
      return within(outcome.end) && versionMissed(plan) === null;
    case 'lift':
      return act > 0 || within(outcome.waits!.average);
    case 'dinner':
      return within(outcome.end) && outcome.cold <= 1;
    default:
      return within(outcome.end);
  }
}

/**
 * How much longer a job may take before the plan ends later or goes wrong: 0 for a job on the
 * critical path. Found by trying.
 */
export function slackOf(race: RaceId, plan: Plan, job: JobId): number {
  const { end } = run(race, plan);
  let by = 0;
  while (by < 40) {
    const later = run(race, plan, { late: { job, by: by + 1 } });
    if (!later.ok || later.end > end + 0.01) break;
    by += 1;
  }
  return by;
}

/** Whether a job could start sooner instead of the plan's "Wait" before it (race 6). */
function couldWaitLess(race: RaceId, plan: Plan, job: JobId): boolean {
  const after = plan.levels
    .flat()
    .some((branch) => branch.includes('wait') && branch.indexOf('wait') < branch.indexOf(job));
  if (!after || plan.wait < WAIT.min) return false;
  const { end } = run(race, plan);
  const sooner = run(race, { ...plan, wait: plan.wait - 1 }, { late: { job, by: 1 } });
  return sooner.ok && sooner.end <= end + 0.01;
}

/**
 * The boxes that decide how good a good plan is, shown thick at the end: the critical path of a race
 * against the clock, the bell of race 2, the half both sliders take first, and the floor that the
 * AI's plan forgets.
 */
export function decidingJobs(race: RaceId, plan: Plan): JobId[] {
  const jobs = jobsOf(plan);
  switch (race) {
    case 'bell':
      return ['look'];
    case 'bridge':
      return plan.levels[0]!.map((branch) => branch[0]!);
    case 'lift':
      return ['floor5'];
    default:
      return jobs.filter(
        (job) =>
          job !== 'wait' && slackOf(race, plan, job) === 0 && !couldWaitLess(race, plan, job),
      );
  }
}

/** The jobs of a good plan that may take longer: there is something to ask about then. */
export function sparedJobs(race: RaceId, plan: Plan): JobId[] {
  if (!hasCriticalPath(race)) return [];
  return jobsOf(plan).filter((job) => job !== 'wait' && slackOf(race, plan, job) > 0);
}

/** The races against the clock alone, whose deciding boxes are a path from start to end. */
export const hasCriticalPath = (race: RaceId): boolean =>
  race === 'eggs' || race === 'tray' || race === 'dinner';

/** A look is a moment, not a length: nothing says "0". */
export const isMoment = (step: Step): boolean => step.to - step.from <= GLANCE * 1.5;

/** A number as the page writes it: tenths at most. */
export const shown = (value: number): string => String(Math.round(value * 10) / 10);
