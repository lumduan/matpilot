/**
 * Which robot's program stopped with an error in a level's run, and what to say of each: the panel
 * under Try again shows them with the block (../../components/WhyStopped.tsx, ADR 0022), and the
 * other sentences about how the runs ended stay a list.
 */
import { whyStopped, type WhyStopped } from '../blocks/why-stopped';
import type { TraceLine } from '../sim/runner';
import type { GoalResult, TrialRun } from './check';
import { levelTrials, type Level } from './level';
import { say, type Said } from './said';

/** A robot that stopped with an error. */
export interface RobotStop {
  /** Which robot, in a level with two (ADR 0026). */
  readonly who: 'A' | 'B' | null;
  /** The words for the error, or `null` for one MatPilot has none for. */
  readonly why: WhyStopped | null;
  /** The first sentence: "Robot B stopped because …", on "Green card: …". */
  readonly reason: Said;
  /** The error itself, for a grown-up: Python's words, and the file and line. */
  readonly message: string;
  readonly file: string | null;
  readonly line: number | null;
  readonly trace: readonly TraceLine[];
}

/** The errors of a level's run on one version of its mat. */
export function errorStops(
  level: Level,
  runs: readonly TrialRun[],
  run: TrialRun | undefined,
): RobotStop[] {
  if (!run) return [];
  const place = levelTrials(level).indexOf(run.trial);
  const version =
    runs.length > 1
      ? { version: { index: place >= 0 ? place : runs.indexOf(run), label: run.trial.label } }
      : {};
  const results = run.team
    ? run.team.robots.map(({ result }, i) => ({
        who: i === 0 ? ('A' as const) : ('B' as const),
        result,
      }))
    : [{ who: null, result: run.result }];
  return results.flatMap(({ who, result: { end, trace = [] } }) => {
    if (end.reason !== 'error') return [];
    const why = whyStopped(end.message, trace);
    const reason: Said = why
      ? { ...why.reason, ...(who ? { who } : {}), ...version }
      : { key: 'check.error', values: { message: end.message }, ...version };
    return [{ who, why, reason, message: end.message, file: end.file, line: end.line, trace }];
  });
}

/** Whether a sentence about how a run ended is one of an error (./check.ts `endSaid`). */
const saysError = (said: Said): boolean => {
  if (said.key === 'why.both' || said.key === 'check.error') return true;
  const inner = said.key === 'check.robotSays' ? said.values?.said : undefined;
  return typeof inner === 'object' && 'said' in inner && saysError(inner.said);
};

/**
 * A sentence without the version of the mat it happened on, to find the same one on another: its
 * words, not its numbers, for 1521 mm and 1524 mm are both "152 cm" to the reader.
 */
const sentence = (said: Said): string => say({ ...said, version: undefined, also: undefined });

/**
 * Each of these once, in the order they first come. On a level with several versions of its mat
 * (`versions`) the same is often true on all of them: then one line says it, with the names of the
 * versions it happened on, or with none when it is every one.
 */
function once<T extends { readonly said: Said }>(
  all: readonly T[],
  same: (each: T) => string,
  versions: number,
): readonly T[] {
  if (versions < 2) return all;
  const together = new Map<string, T[]>();
  for (const each of all) together.set(same(each), [...(together.get(same(each)) ?? []), each]);
  return [...together.values()].map((group) => {
    const named = new Map(
      group.flatMap(({ said: { version } }) =>
        version ? [[version.index, version] as const] : [],
      ),
    );
    const [version, ...also] = named.size === versions ? [] : named.values();
    return { ...group[0]!, said: { ...group[0]!.said, version, also } };
  });
}

/**
 * The sentences about how the runs ended that `stops` (of the version shown) do not say. What the
 * panel says is not said again for the other versions, whose buttons have a ✗ and show their own
 * block.
 */
export function otherEnds(
  endedSaid: readonly Said[],
  stops: readonly RobotStop[],
  versions: number,
): readonly Said[] {
  const shown = stops[0]?.reason.version?.index;
  const inPanel = new Set(
    stops.length === 0
      ? []
      : endedSaid.filter((said) => saysError(said) && said.version?.index === shown).map(sentence),
  );
  const rest = endedSaid.filter((said) => !inPanel.has(sentence(said))).map((said) => ({ said }));
  return once(rest, ({ said }) => sentence(said), versions).map(({ said }) => said);
}

/** The goals the runs missed, one that was missed the same way on several versions once. */
export const missedGoals = (
  goals: readonly GoalResult[],
  versions: number,
): readonly GoalResult[] =>
  once(
    goals.filter((goal) => !goal.ok),
    ({ said, goal }) => `${sentence(said)} ${goal.points ?? ''}`,
    versions,
  );

/**
 * What the sign over the robot says under Try again: nothing when the panel under the goal says
 * why the robot stopped, with the block and what to try. The same reason twice in one window is
 * twice to read and no more to know.
 */
export const signReason = (stops: readonly RobotStop[], reason: string): string | null =>
  stops.length > 0 ? null : reason;
