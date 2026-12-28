/**
 * Stepping through a recorded run (ADR 0028, step 18c). The simulation notes a step each time a
 * block starts, in a copy of the program marked for it (steps 18a and 18b); this module turns
 * those notes into what the Learn page goes through:
 *
 * - the steps in the order they ran, each block each time it ran (D2 A);
 * - the step at a time of the run, and where a block runs next (D4 B, tapping a block);
 * - how many times each block has run so far (D4 B, the counts on the blocks);
 * - which block each running part of the program is at (D5 B: "at the same time" and "when"
 *   blocks each keep their block glowing);
 * - the values when a step's block starts: the program's variables and the last sensor readings
 *   (D3 B);
 * - with two robots, both robots' steps on their one clock (D5 B, step 18e), each robot keeping a
 *   list of its own: everything above is asked of one robot's list.
 *
 * Pure and framework-agnostic: the page draws it (src/components/learn/StepBar.tsx); the steps themselves are noted by the simulation (./runner.ts, ADR 0028 18b).
 */
import { shownName, type NamesShown } from '../blocks/names-shown';
import type { Frame, Pose } from './engine';
import type { SimEvent, TaskGroup } from './runner';

/** A step as the simulation notes it (`RunStep` in ./runner.ts). */
export interface StepMark {
  readonly n: number;
  readonly timeMs: number;
  readonly part: string | null;
  readonly variables?: Readonly<Record<string, StepValue>>;
}

/** Marker n's block, from the generator's line table (`StepBlock` in ../blocks/generator.ts). */
export interface StepBlockRef {
  readonly n: number;
  readonly tabId: string;
  readonly blockId: string;
  readonly file: string;
  readonly line: number;
  /** What the child calls the values the marker notes (../blocks/names-shown.ts). */
  readonly names?: NamesShown;
}

/** A sensor's reading when it changed (`SensorReading` in ./runner.ts). */
export interface StepReading {
  readonly timeMs: number;
  readonly port: string;
  readonly kind: string;
  readonly value: StepValue;
}

export type StepValue = number | string | boolean | null;

export interface Step {
  /** Its place in the run's steps, from 0. */
  readonly index: number;
  readonly blockId: string;
  readonly tabId: string;
  /** The plain Python file and the line where the block's code starts. */
  readonly file: string;
  readonly line: number;
  /** When the block started, virtual ms. */
  readonly timeMs: number;
  /** The part it ran in: `main`, `part_1`, `when_1`, or null without run_task. */
  readonly part: string | null;
  /** The variables that changed since the step before, as the block starts, by the child's names. */
  readonly variables: Readonly<Record<string, StepValue>>;
}

/** The run's steps, in the order they ran. A note whose block is not in the table is left out. */
export function stepsOf(marks: readonly StepMark[], blocks: readonly StepBlockRef[]): Step[] {
  const byN = new Map(blocks.map((block) => [block.n, block]));
  const steps: Step[] = [];
  for (const mark of marks) {
    const block = byN.get(mark.n);
    if (!block) continue;
    steps.push({
      index: steps.length,
      blockId: block.blockId,
      tabId: block.tabId,
      file: block.file,
      line: block.line,
      timeMs: mark.timeMs,
      part: mark.part,
      variables: Object.fromEntries(
        Object.entries(mark.variables ?? {}).map(([name, value]) => [
          shownName(name, block.names),
          value,
        ]),
      ),
    });
  }
  return steps;
}

/** The step running at `timeMs`: the last one that had started by then (the first, before any). */
export function stepAtTime(steps: readonly { readonly timeMs: number }[], timeMs: number): number {
  const later = steps.findIndex((step) => step.timeMs > timeMs);
  return Math.max(0, (later < 0 ? steps.length : later) - 1);
}

/** One step of a run with one robot or more: whose it is, and its place in that robot's list. */
export interface Turn {
  readonly robot: number;
  readonly index: number;
  readonly timeMs: number;
}

/**
 * Every robot's steps on their one clock (D5 B, 18e): by time, and at one moment the first robot's
 * before the second's, as the simulation runs each round (./team.ts). One robot: its own list.
 */
export function inTurn(robots: readonly (readonly Step[])[]): Turn[] {
  return robots
    .flatMap((steps, robot) => steps.map(({ index, timeMs }) => ({ robot, index, timeMs })))
    .sort((a, b) => a.timeMs - b.timeMs || a.robot - b.robot || a.index - b.index);
}

/**
 * Where robot `robot`'s own list is at place `at` of the order: the last step it had started, -1
 * before its first, and one past its last at the run's end (`at` one past the order's last).
 */
export function ownStep(order: readonly Turn[], at: number, robot: number): number {
  if (at >= order.length) return order.filter((turn) => turn.robot === robot).length;
  for (let i = at; i >= 0; i -= 1) if (order[i]!.robot === robot) return order[i]!.index;
  return -1;
}

/** The place in the order of a robot's own step. */
export const placeOf = (order: readonly Turn[], robot: number, index: number): number =>
  order.findIndex((turn) => turn.robot === robot && turn.index === index);

/**
 * Where tapping a block goes (D4 B): the next time it runs after `from`, or, when it does not run
 * again, the first time it ran. Null when it never ran.
 */
export function nextOfBlock(steps: readonly Step[], blockId: string, from: number): number | null {
  const later = steps.find((step) => step.index > from && step.blockId === blockId);
  if (later) return later.index;
  return steps.find((step) => step.blockId === blockId)?.index ?? null;
}

/** How many times each block has started, up to and with step `upTo` (D4 B). */
export function runCounts(steps: readonly Step[], upTo: number): Map<string, number> {
  const counts = new Map<string, number>();
  for (const step of steps) {
    if (step.index > upTo) break;
    counts.set(step.blockId, (counts.get(step.blockId) ?? 0) + 1);
  }
  return counts;
}

export interface RunningBlock {
  readonly blockId: string;
  readonly part: string | null;
  /** The step it started at. */
  readonly index: number;
  /** The step being looked at; the others are blocks other parts are running at that moment. */
  readonly current: boolean;
}

/**
 * The block each part of the program is running at step `index` (D5 B): the step's own block,
 * and for every other part still running at that time, the last block it started. A part is
 * running from its `multitask` until its span ends (./timeline.ts reads the same spans); `main`
 * and the "when" blocks run until the end of the run. A block that waits for its own places
 * ("at the same time", `waits`) is left out while those places run, as the places' blocks show
 * what is happening.
 */
export function runningAt(
  steps: readonly Step[],
  index: number,
  tasks: readonly TaskGroup[],
  endMs: number,
  waits: (blockId: string) => boolean = () => false,
): RunningBlock[] {
  const step = steps[index];
  if (!step) return [];
  const now = step.timeMs;
  const out: RunningBlock[] = [{ blockId: step.blockId, part: step.part, index, current: true }];
  if (step.part === null) return out;
  // The program and its "when" blocks are one multitask; the places of "at the same time" are
  // others, and while one is running, the block that started it waits.
  const placesRunning = tasks.some(
    (group) =>
      !group.tasks.some((task) => task.name === 'main') &&
      group.start <= now &&
      group.tasks.some((task) => (task.end ?? endMs) > now),
  );
  const latest = new Map<string, Step>();
  for (const each of steps) {
    if (each.index > index) break;
    if (each.part !== null && each.part !== step.part) latest.set(each.part, each);
  }
  for (const [part, last] of latest) {
    if (!partRunning(tasks, part, last.timeMs, now, endMs)) continue;
    if (placesRunning && waits(last.blockId)) continue;
    out.push({ blockId: last.blockId, part, index: last.index, current: false });
  }
  return out;
}

/** Whether the part that started a block at `since` is still running at `now`. */
function partRunning(
  tasks: readonly TaskGroup[],
  part: string,
  since: number,
  now: number,
  endMs: number,
): boolean {
  // The latest multitask with a part of that name that had begun when the block started.
  let span: { readonly end: number | null } | null = null;
  for (const group of tasks) {
    if (group.start > since) continue;
    const task = group.tasks.find((each) => each.name === part);
    if (task) span = task;
  }
  if (!span) return false;
  return (span.end ?? endMs) > now;
}

export interface StepValues {
  /** Each variable the program has set so far, with its value as the step's block starts. */
  readonly variables: readonly (readonly [string, StepValue])[];
  /** Each sensor's last reading by then, by port and what was read. */
  readonly readings: readonly StepReading[];
  /** The variables, and `port:kind` of the readings, that changed since the step before. */
  readonly changed: ReadonlySet<string>;
}

/**
 * The values as step `index`'s block starts (D3 B), or at `now`, later in it: with two robots the
 * step looked at can be the other robot's.
 */
export function valuesAt(
  steps: readonly Step[],
  readings: readonly StepReading[],
  index: number,
  now: number = steps[index]?.timeMs ?? 0,
): StepValues {
  const step = steps[index];
  const variables = new Map<string, StepValue>();
  const changed = new Set<string>();
  if (!step) return { variables: [], readings: [], changed };
  for (const each of steps) {
    if (each.index > index) break;
    for (const [name, value] of Object.entries(each.variables)) variables.set(name, value);
  }
  for (const name of Object.keys(step.variables)) changed.add(name);
  const before = index > 0 ? steps[index - 1]!.timeMs : -1;
  const last = new Map<string, StepReading>();
  for (const reading of readings) {
    if (reading.timeMs > now) break;
    const key = `${reading.port}:${reading.kind}`;
    last.set(key, reading);
    if (reading.timeMs > before) changed.add(key);
  }
  return {
    variables: [...variables.entries()],
    readings: [...last.values()].sort((a, b) => a.port.localeCompare(b.port)),
    changed,
  };
}

/** What the run shows at a time: the robot, its moving parts, and the hub's last light, display and sound. */
export interface RunMoment {
  readonly pose: Pose | null;
  /** The moving parts' angles, degrees (`SimResult.physics.moving` order). */
  readonly parts: readonly number[];
  readonly light: string | null;
  readonly display: string | null;
  readonly sound: string | null;
}

/** The run at `timeMs`: the last frame by then, and the last of each hub event by then. */
export function momentAt(
  frames: readonly Frame[],
  events: readonly SimEvent[],
  timeMs: number,
): RunMoment {
  let frame: Frame | null = frames[0] ?? null;
  for (const each of frames) {
    if (each.t > timeMs) break;
    frame = each;
  }
  const last: Record<'light' | 'display' | 'sound', string | null> = {
    light: null,
    display: null,
    sound: null,
  };
  for (const event of events) {
    if (event.t > timeMs) break;
    if (event.kind === 'light' || event.kind === 'display' || event.kind === 'sound') {
      last[event.kind] = event.text;
    }
  }
  return { pose: frame?.pose ?? null, parts: frame?.parts ?? [], ...last };
}
