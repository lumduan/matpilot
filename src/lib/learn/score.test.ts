import { describe, expect, it } from 'vitest';
import {
  combineRuns,
  scoreOf,
  scoreWords,
  type GoalResult,
  type TrialRun,
  type Verdict,
} from './check';
import { LEVELS } from './course';
import type { Goal } from './level';

const result = (goal: Goal, ok: boolean): GoalResult => ({
  goal,
  ok,
  message: goal.kind,
  said: { key: 'check.ended' },
});

describe('a competition table level’s score', () => {
  it('adds the points of the goals done, of all the goals with points', () => {
    const score = scoreOf([
      result({ kind: 'parcel-in', parcel: 'a', zone: 'blue', points: 20 }, true),
      result({ kind: 'parcel-in', parcel: 'b', zone: 'green', points: 20 }, false),
      result({ kind: 'robot-inside', zone: 'home', points: 10 }, true),
      // A goal without points must still be done, but does not count.
      result({ kind: 'carried', parcel: 'a' }, false),
    ]);
    expect(score).toEqual({ points: 30, most: 50, waiting: 0 });
  });

  it('counts a bonus always, and parking only when a job scored too, as WRO does', () => {
    const goals = (parcelOk: boolean) => [
      result({ kind: 'parcel-in', parcel: 'a', zone: 'blue', points: 50 }, parcelOk),
      result({ kind: 'parcel-still', parcel: 'gate', points: 20, bonus: true }, true),
      result({ kind: 'robot-inside', zone: 'home', points: 30, afterAJob: true }, true),
    ];
    // A robot that never leaves the start area: the bonus counts, the parking waits.
    expect(scoreOf(goals(false))).toEqual({ points: 20, most: 100, waiting: 30 });
    expect(scoreOf(goals(true))).toEqual({ points: 100, most: 100, waiting: 0 });
    expect(scoreWords({ points: 20, most: 100, waiting: 30 })).toBe(
      'Score: 20 of 100 points. The 30 points for parking count only when a job has scored too, as WRO’s rules say.',
    );
  });

  it('has no score when no goal carries points', () => {
    expect(scoreOf([result({ kind: 'no-bump' }, true)])).toBeNull();
  });

  it('says the score in words, and the lowest of several versions', () => {
    expect(scoreWords({ points: 30, most: 50, waiting: 0 })).toBe('Score: 30 of 50 points.');
    expect(scoreWords({ points: 50, most: 50, waiting: 0 })).toBe(
      'Score: 50 of 50 points. Full marks!',
    );
    expect(scoreWords({ points: 30, most: 50, waiting: 0 }, 3)).toBe(
      'Score: 30 of 50 points, the lowest of the 3 versions of the mat.',
    );
  });

  it('takes the lowest score over the versions of the mat', () => {
    const level = LEVELS[0]!;
    const verdict = (points: number): Verdict => ({
      passed: points === 50,
      goals: [],
      ended: null,
      endedSaid: [],
      blocks: 3,
      stars: 0,
      notes: [],
      notesSaid: [],
      timeMs: 1000,
      score: { points, most: 50, waiting: 0 },
    });
    const run = (points: number) =>
      ({
        trial: { label: `${points}`, scene: level.scene, goals: [] },
        verdict: verdict(points),
      }) as unknown as TrialRun;
    expect(combineRuns(level, [run(50), run(20), run(40)]).score).toEqual({
      points: 20,
      most: 50,
      waiting: 0,
    });
  });

  it('takes the lowest share over versions whose score sheets differ, and full marks only when all are', () => {
    const level = LEVELS[0]!;
    const run = (points: number, most: number) =>
      ({
        trial: { label: `${points}/${most}`, scene: level.scene, goals: [] },
        verdict: {
          passed: false,
          goals: [],
          ended: null,
          endedSaid: [],
          blocks: 3,
          stars: 0,
          notes: [],
          notesSaid: [],
          timeMs: 1000,
          score: { points, most, waiting: 0 },
        },
      }) as unknown as TrialRun;
    // 60 of 100 is worse than 40 of 40: the first version is the lowest.
    expect(combineRuns(level, [run(60, 100), run(40, 40)]).score).toEqual({
      points: 60,
      most: 100,
      waiting: 0,
    });
    expect(combineRuns(level, [run(100, 100), run(40, 40)]).score).toEqual({
      points: 100,
      most: 100,
      waiting: 0,
    });
  });

  it('is no score sheet when every goal is worth 0 points', () => {
    expect(scoreOf([result({ kind: 'no-bump', points: 0 }, true)])).toBeNull();
  });

  it('is given only by the competition tables', () => {
    // Points belong to unit 13's score sheets, and to 14-7, which is 13-12's table again; the
    // other units pass or not, with stars.
    for (const level of LEVELS) {
      const scored = [level.goals, ...(level.trials ?? []).map((trial) => trial.goals)]
        .flat()
        .some((goal) => goal.points !== undefined);
      expect(scored, level.id).toBe(
        (level.unit === 'tables' && level.kind !== 'guide') || level.id === 'together-7',
      );
    }
  });
});
