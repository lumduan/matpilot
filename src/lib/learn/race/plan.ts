/**
 * A plan as a flow chart (docs/adr/0040-race-levels.md): levels one below the other, each with
 * branches side by side (at the same time), each with jobs one below the other (first this, then
 * that). Moving a box makes a new plan; nothing here knows the time or what goes wrong (./run.ts).
 */
import { JOBS, type JobId } from './jobs';

export type Branch = readonly JobId[];
export type PlanLevel = readonly Branch[];

export interface Plan {
  readonly levels: readonly PlanLevel[];
  /** How long the plan's "Wait" box waits (race 6). */
  readonly wait: number;
  /** The machine that is one second quicker (race 3), if one was chosen. */
  readonly fast: JobId | null;
  /** Times that are not the job's own: the AI's mended plan of race 4 waits 5, not 3. */
  readonly takes?: Readonly<Partial<Record<JobId, number>>>;
}

/** Where a box can be put. */
export type Place =
  /** On a level of its own, before level `at`. */
  | { readonly kind: 'level'; readonly at: number }
  /** Beside the jobs of a level: at the same time as them. */
  | { readonly kind: 'beside'; readonly level: number }
  /** Into a branch, before its job `at`. */
  | { readonly kind: 'in'; readonly level: number; readonly branch: number; readonly at: number }
  /** Out of the plan: only for a box that may stay out of it (race 5's floor 5, race 6's wait). */
  | { readonly kind: 'out' };

/** The wait box's shortest and longest wait, in seconds. */
export const WAIT = { min: 1, max: 9 } as const;

export function plan(...levels: PlanLevel[]): Plan {
  return { levels, wait: JOBS.wait.takes, fast: null };
}

/** One job below the other. */
export const column = (...jobs: JobId[]): Plan => plan(...jobs.map((job) => [[job]]));

/** The plan's jobs, from the top down. */
export const jobsOf = (plan: Plan): JobId[] => plan.levels.flat(2);

export const holds = (plan: Plan, job: JobId): boolean => jobsOf(plan).includes(job);

/** The same boxes in the same places, with the same choices. */
export const samePlan = (a: Plan, b: Plan): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * The plan with a box somewhere else. A level left with one branch is no level of jobs at the same
 * time any more: its jobs become levels, one below the other, so the same plan is always drawn the
 * same way.
 */
export function place(plan: Plan, job: JobId, where: Place): Plan {
  // The old place stays as a hole until the box is in its new one, so the places' numbers hold.
  const levels: (JobId | null)[][][] = plan.levels.map((level) =>
    level.map((branch) => branch.map((each) => (each === job ? null : each))),
  );
  if (where.kind === 'level') levels.splice(where.at, 0, [[job]]);
  if (where.kind === 'beside') levels[where.level]!.push([job]);
  if (where.kind === 'in') levels[where.level]![where.branch]!.splice(where.at, 0, job);
  const kept = levels
    .map((level) =>
      level
        .map((branch) => branch.filter((each): each is JobId => each !== null))
        .filter((branch) => branch.length > 0),
    )
    .filter((level) => level.length > 0)
    .flatMap((level) => (level.length === 1 ? level[0]!.map((each) => [[each]]) : [level]));
  return { ...plan, levels: kept };
}
