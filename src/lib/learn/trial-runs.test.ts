import { describe, expect, it } from 'vitest';
import { busyRun, busyTeam } from '../sim/run';
import type { SimInput, SimResult } from '../sim/runner';
import type { TrialRun, Verdict } from './check';
import { levelById } from './course';
import { levelTrials, type Trial } from './level';
import { ranBusy, runEachTrial } from './trial-runs';

// Level 3-1: its mat has two versions (the red line moves).
const level = levelById('sensors-1')!;
const trials = levelTrials(level);
const start = { xMm: 100, yMm: 100, headingDeg: 0 };
const input = { start } as unknown as SimInput;
const finished: SimResult = { ...busyRun(input), end: { reason: 'finished' }, timeMs: 1200 };
const verdict = { passed: false } as unknown as Verdict;
const runOf = (trial: Trial, result: SimResult): TrialRun => ({ trial, result, verdict });

describe('running a level on each version of its mat', () => {
  it('has a level with more than one version to try', () => {
    expect(trials.length).toBeGreaterThan(1);
  });

  it('runs every version when none keeps the computer busy', async () => {
    const ran: Trial[] = [];
    const runs = await runEachTrial(trials, async (trial) => {
      ran.push(trial);
      return runOf(trial, finished);
    });
    expect(ran).toEqual(trials);
    expect(runs.map((run) => run.trial)).toEqual(trials);
  });

  it('stops at the first version that kept the computer busy (review item U8)', async () => {
    const ran: Trial[] = [];
    const runs = await runEachTrial(trials, async (trial) => {
      ran.push(trial);
      return runOf(trial, busyRun(input));
    });
    // One wait of the worker's time, not one for each version.
    expect(ran).toEqual([trials[0]]);
    expect(runs).toHaveLength(1);
    expect(ranBusy(runs[0]!)).toBe(true);
  });

  it('keeps the versions run before the busy one', async () => {
    const runs = await runEachTrial(trials, async (trial) =>
      runOf(trial, trial === trials[1] ? busyRun(input) : finished),
    );
    expect(runs.map((run) => ranBusy(run))).toEqual([false, true]);
  });

  it('counts a team as busy when any robot was', () => {
    const team = busyTeam([
      { name: 'robot A', input },
      { name: 'robot B', input },
    ]);
    expect(team.robots.map((robot) => robot.result.end.reason)).toEqual(['busy', 'busy']);
    expect(ranBusy({ ...runOf(trials[0]!, finished), team })).toBe(true);
    expect(ranBusy(runOf(trials[0]!, finished))).toBe(false);
  });

  it('passes on a stop from the page', async () => {
    const stopped = new Error('stopped');
    await expect(
      runEachTrial(trials, async () => {
        throw stopped;
      }),
    ).rejects.toBe(stopped);
  });
});
