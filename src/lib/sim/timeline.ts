/**
 * The run's timeline (ADR 0025, the lessons of unit 14): each `multitask` the program ran, with a
 * row for each of its parts, from when it began to when it finished or was stopped, so a child
 * sees that the whole takes as long as its longest part, and what "until the first one finishes"
 * stops. The simulation notes the spans (`TaskGroup`, ./runner.ts); this names them in the
 * blocks' words.
 */
import type { TaskGroup } from './runner';

export interface TimelineRow {
  /** The part's function, as the simulation names it: `main`, `part_1`, `when_1`, `navigator`. */
  readonly task: string;
  /** "place 1", "the program", "“when” block 1". */
  readonly label: string;
  /** Virtual ms. */
  readonly from: number;
  readonly to: number;
  /** How it ended: finished by itself, stopped, or still going when the run ended. */
  readonly ending: 'done' | 'stopped' | 'running';
}

export interface TimelineGroup {
  /** What the rows are parts of, in the blocks' words. */
  readonly title: string;
  readonly rows: readonly TimelineRow[];
}

const PROGRAM = 'main';
const WHEN = /^when_(\d+)$/;
/** The "Where am I" blocks' task beside the program (../blocks/navigator.ts, ADR 0027). */
const NAVIGATOR = 'navigator';

/** The groups of a run that ended at `endMs`, in the order they began. */
export function timelineGroups(groups: readonly TaskGroup[], endMs: number): TimelineGroup[] {
  return groups.map((group) => {
    const names = group.tasks.map((task) => task.name);
    // `run_task(multitask(main(), navigator(), when_1(), …))`: the program, the navigator (ADR
    // 0027) and the "when" blocks (../blocks/events.ts).
    const program =
      names[0] === PROGRAM && names.slice(1).every((name) => WHEN.test(name) || name === NAVIGATOR);
    const whens = names.some((name) => WHEN.test(name));
    const navigator = names.includes(NAVIGATOR);
    let place = 0;
    const rows = group.tasks.map((task): TimelineRow => {
      const when = WHEN.exec(task.name);
      place += 1;
      const label =
        program && task.name === PROGRAM
          ? 'the program'
          : program && task.name === NAVIGATOR
            ? 'the navigator'
            : program && when
              ? `“when” block ${when[1]}`
              : // A place of "at the same time" (../blocks/tasks.ts), counted in this block.
                `place ${place}`;
      return {
        task: task.name,
        label,
        from: group.start,
        to: task.end ?? endMs,
        ending: task.end === null ? 'running' : task.cut ? 'stopped' : 'done',
      };
    });
    const title = program
      ? navigator && whens
        ? 'The program, the navigator and the “when” blocks'
        : navigator
          ? 'The program and the navigator, which keeps track of where the robot is'
          : 'The program and its “when” blocks'
      : group.race
        ? 'at the same time, until the first one finishes'
        : 'at the same time, wait for all';
    return { title, rows };
  });
}

/**
 * The steps that ran in a row's part while it ran (ADR 0028, step 18e): the marks on its bar while
 * a run is gone through step by step. A step names its part as the row does (`Step.part`,
 * ./stepping.ts); a block in a loop starts a new group each time round, so the time decides which
 * group's row a step belongs to.
 */
export function rowSteps<T extends { readonly part: string | null; readonly timeMs: number }>(
  row: TimelineRow,
  steps: readonly T[],
): T[] {
  return steps.filter(
    (step) => step.part === row.task && step.timeMs >= row.from && step.timeMs <= row.to,
  );
}

/** "2.4 s": a time in ms as a child reads it, to a tenth of a second. */
export const seconds = (ms: number) => `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
