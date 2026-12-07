/**
 * The run's timeline (ADR 0025, the lessons of unit 14): each `multitask` the program ran, with a
 * row for each of its parts, from when it began to when it finished or was stopped, so a child
 * sees that the whole takes as long as its longest part, and what "until the first one finishes"
 * stops. The simulation notes the spans (`TaskGroup`, ./runner.ts); this names them in the
 * blocks' words.
 */
import type { TaskGroup } from './runner';

export interface TimelineRow {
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

/** The groups of a run that ended at `endMs`, in the order they began. */
export function timelineGroups(groups: readonly TaskGroup[], endMs: number): TimelineGroup[] {
  return groups.map((group) => {
    const names = group.tasks.map((task) => task.name);
    // `run_task(multitask(main(), when_1(), …))`: the program and its "when" blocks (../blocks/events.ts).
    const program = names[0] === PROGRAM && names.slice(1).every((name) => WHEN.test(name));
    let place = 0;
    const rows = group.tasks.map((task): TimelineRow => {
      const when = WHEN.exec(task.name);
      place += 1;
      const label =
        program && task.name === PROGRAM
          ? 'the program'
          : program && when
            ? `“when” block ${when[1]}`
            : // A place of "at the same time" (../blocks/tasks.ts), counted in this block.
              `place ${place}`;
      return {
        label,
        from: group.start,
        to: task.end ?? endMs,
        ending: task.end === null ? 'running' : task.cut ? 'stopped' : 'done',
      };
    });
    const title = program
      ? 'The program and its “when” blocks'
      : group.race
        ? 'at the same time, until the first one finishes'
        : 'at the same time, wait for all';
    return { title, rows };
  });
}

/** "2.4 s": a time in ms as a child reads it, to a tenth of a second. */
export const seconds = (ms: number) => `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
