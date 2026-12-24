/**
 * What a run that did not pass tells the text for an AI app (./prompt.ts): what the check said,
 * as the page's Try again does, and where the robot, or both, started and stopped. From the run
 * only. On a level with several versions of its mat, the first version it did not pass on: one
 * thing to look at is enough, and the text stays short.
 */
import type { TrialRun, Verdict } from '../check';
import type { Level } from '../level';
import type { Said } from '../said';
import type { AskRun } from './prompt';

/** What the check said, as the page lists it: how it ended, each goal missed, and its notes. */
const failedSaid = (verdict: Verdict): readonly Said[] => [
  ...verdict.endedSaid,
  ...verdict.goals.filter((goal) => !goal.ok).map((goal) => goal.said),
  ...verdict.notesSaid,
];

export function askRun(
  level: Level,
  runs: readonly TrialRun[],
  how: {
    /** A sentence of the check's in the language shown. */
    readonly say: (said: Said) => string;
    /** A version of the mat by its place and English name, in the language shown. */
    readonly version: (index: number, english: string) => string;
    /** What the page says of a predict level's wrong choice, or `null`. */
    readonly predicted: string | null;
  },
): AskRun | null {
  const failed = runs.filter((each) => !each.verdict.passed).length;
  const index = Math.max(
    0,
    runs.findIndex((each) => !each.verdict.passed),
  );
  const run = runs[index];
  if (!run) return null;
  const start = run.trial.start ?? level.start;
  const results = run.team
    ? run.team.robots.map((robot, k) => ({
        who: k === 0 ? ('A' as const) : ('B' as const),
        start: k === 0 ? start : (level.partner?.start ?? start),
        result: robot.result,
      }))
    : [{ who: null, start, result: run.result }];
  return {
    said: [...(how.predicted ? [how.predicted] : []), ...failedSaid(run.verdict).map(how.say)],
    trial: run.trial,
    version:
      runs.length > 1
        ? { name: how.version(index, run.trial.label), failed, of: runs.length }
        : null,
    robots: results.map((each) => ({
      who: each.who,
      start: each.start,
      end: each.result.frames.at(-1)?.pose ?? each.start,
    })),
  };
}
