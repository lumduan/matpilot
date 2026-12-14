/**
 * A level's program run on each version of its mat in turn (ADR 0022), the page's simulation
 * worker running each one (src/hooks/useLearn.ts).
 *
 * A program that kept the computer busy on one version (a loop with nothing in it, ended after
 * the worker's time, ../sim/run.ts) would on every other, so the runs stop there instead of
 * making the child wait that long again for each (review item U8, 2026-12-14).
 */
import type { TrialRun } from './check';
import type { Trial } from './level';

/** Whether a run kept the computer busy until it was stopped: its robot's, or any robot's. */
export function ranBusy(run: TrialRun): boolean {
  if (run.result.end.reason === 'busy') return true;
  return run.team?.robots.some((robot) => robot.result.end.reason === 'busy') ?? false;
}

/**
 * Runs `runOne` on each version of the mat, one after the other, and gives their runs in order:
 * all of them, or those up to and including the first that kept the computer busy.
 */
export async function runEachTrial(
  trials: readonly Trial[],
  runOne: (trial: Trial) => Promise<TrialRun>,
): Promise<TrialRun[]> {
  const runs: TrialRun[] = [];
  for (const trial of trials) {
    const run = await runOne(trial);
    runs.push(run);
    if (ranBusy(run)) break;
  }
  return runs;
}
