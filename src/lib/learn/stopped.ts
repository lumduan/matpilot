/**
 * Which robot's program stopped with an error in a level's run, and what to say of each: the panel
 * under Try again shows them with the block (../../components/WhyStopped.tsx, ADR 0022), and the
 * other sentences about how the runs ended stay a list.
 */
import { whyStopped, type WhyStopped } from '../blocks/why-stopped';
import type { TraceLine } from '../sim/runner';
import type { TrialRun } from './check';
import { levelTrials, type Level } from './level';
import type { Said } from './said';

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

/** The sentences about how the runs ended that `stops` (of the version shown) do not say. */
export function otherEnds(
  endedSaid: readonly Said[],
  stops: readonly RobotStop[],
): readonly Said[] {
  if (stops.length === 0) return endedSaid;
  const shown = stops[0]!.reason.version?.index;
  return endedSaid.filter((said) => !(saysError(said) && said.version?.index === shown));
}

/**
 * What the sign over the robot says under Try again: nothing when the panel under the goal says
 * why the robot stopped, with the block and what to try. The same reason twice in one window is
 * twice to read and no more to know.
 */
export const signReason = (stops: readonly RobotStop[], reason: string): string | null =>
  stops.length > 0 ? null : reason;
