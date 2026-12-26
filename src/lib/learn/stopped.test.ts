import { beforeAll, describe, expect, it } from 'vitest';
import { generateSaved, stoppedBlock } from '../blocks/headless';
import { registerBlocks } from '../blocks/register';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimResult } from '../sim/runner';
import { checkRun, checkTeamRun, combineRuns, type GoalResult, type TrialRun } from './check';
import { levelTrials, type Level } from './level';
import { programShape, programWorkspace, type BlockState } from './program';
import { ALL_LEVELS } from './projects';
import { ENGLISH, plainNamer, say, type Said } from './said';
import { errorStops, missedGoals, otherEnds, signReason } from './stopped';
import { teamGenerate } from './team';
import { shownLevel } from './texts';
import { TH_LEVELS } from './texts/th';

const OUTLINE = { minX: -70, maxX: 130, minY: -60, maxY: 60 };
const number = (value: number) => ({ type: 'math_number', fields: { NUM: value } });
const DIVIDE: BlockState = {
  type: 'mp_print',
  id: 'divide',
  inputs: {
    VALUE: {
      block: {
        type: 'math_arithmetic',
        fields: { OP: 'DIVIDE' },
        inputs: { A: { block: number(10) }, B: { block: number(0) } },
      },
    },
  },
} as unknown as BlockState;
const BEEP = {
  type: 'mp_print',
  id: 'fine',
  inputs: { VALUE: { block: number(1) } },
} as unknown as BlockState;

const one = ALL_LEVELS.find((level) => !level.partner && !level.trials && level.kind === 'build')!;
const versions = ALL_LEVELS.find((level) => level.id === 'shelf-4')!;
const two = ALL_LEVELS.find((level) => level.partner && !level.trials)!;

/** The program as the level's page keeps it, and its run. */
async function ran(blocks: readonly BlockState[], who?: 'A' | 'B') {
  const state = programWorkspace(blocks);
  const tabs = [{ name: 'main', workspace: state as object }];
  const options = who ? teamGenerate(who) : {};
  const made = generateSaved(tabs, null, options);
  expect(made.problems).toEqual([]);
  return { state, tabs, options, result: await runFilesOnTestMat(made.files) };
}

const verdictOf = (
  level: Level,
  run: Awaited<ReturnType<typeof ran>>,
  trial = levelTrials(level)[0]!,
) => checkRun(level, run.result, programShape(run.state), OUTLINE, trial);

beforeAll(() => registerBlocks());

describe('a level’s run that stopped with an error', () => {
  it('says why and what to try, with Python’s own words kept for a grown-up, and its block', async () => {
    const run = await ran([BEEP, DIVIDE]);
    const verdict = verdictOf(one, run);
    expect(verdict.passed).toBe(false);
    expect(verdict.ended).toBe(
      'The robot stopped because a block divides by 0. 10 apples cannot be shared between 0 friends. Divide by another number.',
    );
    const runs: TrialRun[] = [{ trial: levelTrials(one)[0]!, result: run.result, verdict }];
    const [stop, ...more] = errorStops(one, runs, runs[0]);
    expect(more).toEqual([]);
    expect(stop).toMatchObject({
      who: null,
      why: { kind: 'zero' },
      message: 'ZeroDivisionError: divide by zero',
      file: 'main.py',
    });
    expect(say(stop!.reason)).toBe('The robot stopped because a block divides by 0.');
    // The panel says it, so the list does not.
    expect(otherEnds(verdict.endedSaid, [stop!], 1)).toEqual([]);
    expect(otherEnds(verdict.endedSaid, [], 1)).toEqual(verdict.endedSaid);
    const { tabs, options } = run;
    const found = stoppedBlock({ tabs, robot: null, options, trace: stop!.trace });
    expect(found).toMatchObject({ blockId: 'divide', tab: null });
    expect(found!.words).toContain('10');
  });

  it('names no block when the program is not the one that ran', async () => {
    const run = await ran([DIVIDE]);
    const trace = run.result.trace!;
    const other = await ran([BEEP]);
    expect(stoppedBlock({ tabs: other.tabs, robot: null, trace })).toBeNull();
    // The same line, but another program: the files that ran say so.
    const files = generateSaved(other.tabs, null).files;
    expect(stoppedBlock({ tabs: run.tabs, robot: null, trace, files })).toBeNull();
  });

  it('keeps the words it had for an error it does not know, and for the other ends', () => {
    const end = {
      reason: 'error',
      message: "NameError: name 'y' isn't defined",
      file: 'main.py',
      line: 3,
    };
    const result = {
      end,
      frames: [],
      events: [],
      wallContacts: [],
      timeMs: 0,
    } as unknown as SimResult;
    const trial = levelTrials(one)[0]!;
    const verdict = checkRun(one, result, programShape(programWorkspace([])), OUTLINE, trial);
    expect(verdict.ended).toBe(
      "The program stopped with an error: NameError: name 'y' isn't defined",
    );
    const [stop] = errorStops(one, [], { trial, result, verdict });
    expect(stop).toMatchObject({ why: null });
    expect(say(stop!.reason)).toBe(verdict.ended);
    const late = { ...result, end: { reason: 'time' } } as SimResult;
    expect(errorStops(one, [], { trial, result: late, verdict })).toEqual([]);
  });

  describe('on a level with several versions of its mat (P4-4 has six)', () => {
    const trials = levelTrials(versions);
    const shown = {
      en: shownLevel(versions, null).version,
      th: shownLevel(versions, TH_LEVELS).version,
    };
    const said = (locale: 'en' | 'th') => (each: Said) =>
      say(each, { ...plainNamer(locale), version: shown[locale] });
    /** The level's runs on its versions, each with one of these ends. */
    const runsOf = (results: readonly SimResult[]): TrialRun[] =>
      trials.map((trial, i) => {
        const result = results[i]!;
        const shape = programShape(programWorkspace([DIVIDE]));
        return { trial, result, verdict: checkRun(versions, result, shape, OUTLINE, trial) };
      });
    const list = (results: readonly SimResult[], panel: number | null) => {
      const runs = runsOf(results);
      const stops = panel === null ? [] : errorStops(versions, runs, runs[panel]);
      return {
        stops,
        rest: otherEnds(combineRuns(versions, runs).endedSaid, stops, runs.length),
      };
    };
    let zero: SimResult, late: SimResult, unknown: SimResult, fine: SimResult;
    beforeAll(async () => {
      zero = (await ran([DIVIDE])).result;
      fine = (await ran([BEEP])).result;
      late = { ...zero, end: { reason: 'time' } } as SimResult;
      const message = "NameError: name 'y' isn't defined";
      unknown = { ...zero, end: { reason: 'error', message, file: 'main.py', line: 3 } };
    });

    it('says the version in the panel, and the same reason of the other five not again', () => {
      expect(trials).toHaveLength(6);
      const { stops, rest } = list([zero, zero, zero, zero, zero, zero], 1);
      expect(said('en')(stops[0]!.reason)).toBe(
        'Red card: The robot stopped because a block divides by 0.',
      );
      expect(said('th')(stops[0]!.reason)).toBe('การ์ดสีแดง: หุ่นหยุดเพราะมีบล็อกที่หารด้วย 0');
      expect(rest).toEqual([]);
    });

    it('keeps every other reason, each once, with the versions it happened on', () => {
      const { rest } = list([zero, late, zero, late, unknown, fine], 0);
      expect(rest.map(said('en'))).toEqual([
        'Red card · Red card, robot 2: The run was stopped after 60 seconds.',
        "Green card, robot 3: The program stopped with an error: NameError: name 'y' isn't defined",
      ]);
      expect(rest.map(said('th'))).toEqual([
        'การ์ดสีแดง · การ์ดสีแดง หุ่นตัวที่ 2: การรันถูกหยุดหลังจาก 60 วินาที',
        "การ์ดสีเขียว หุ่นตัวที่ 3: โปรแกรมหยุดเพราะมีข้อผิดพลาด: NameError: name 'y' isn't defined",
      ]);
    });

    it('says the commonest reason once in the list when the panel is about another', () => {
      const { rest } = list([late, zero, zero, unknown, zero, zero], 3);
      expect(rest.map(said('en'))).toEqual([
        'Green card: The run was stopped after 60 seconds.',
        'Red card · Green card, robot 2 · Green card, robot 3 · Red card, robot 3: The robot stopped because a block divides by 0. 10 apples cannot be shared between 0 friends. Divide by another number.',
      ]);
    });

    it('says a goal missed the same way once too, with its versions unless it is all of them', () => {
      const goals = runsOf([zero, zero, zero, zero, zero, zero]).map(
        ({ verdict }) => verdict.goals,
      );
      const one = goals[0]!.filter((goal) => !goal.ok);
      const all = combineRuns(versions, runsOf([zero, zero, zero, zero, zero, zero])).goals;
      expect(one.length).toBeGreaterThan(1);
      expect(all.filter((goal) => !goal.ok)).toHaveLength(6 * one.length);
      expect(missedGoals(all, 6).map((goal) => said('en')(goal.said))).toEqual(
        one.map((goal) => goal.message),
      );
      // The first version passed: the other five are named.
      const some = all.map((goal) =>
        goal.said.version!.index === 0 ? { ...goal, ok: true } : goal,
      );
      expect(missedGoals(some, 6).map((goal) => said('th')(goal.said))).toEqual(
        one.map(
          (goal) =>
            `การ์ดสีแดง · การ์ดสีเขียว หุ่นตัวที่ 2 · การ์ดสีแดง หุ่นตัวที่ 2 · การ์ดสีเขียว หุ่นตัวที่ 3 · การ์ดสีแดง หุ่นตัวที่ 3: ${say(goal.said, plainNamer('th'))}`,
        ),
      );
    });

    it('keeps two goals that differ in how they were missed, or in their points', () => {
      const [first] = combineRuns(versions, runsOf([zero, zero, zero, zero, zero, zero])).goals;
      const missed = (index: number, points: number, n: number): GoalResult => ({
        ...first!,
        goal: { ...first!.goal, points },
        ok: false,
        said: {
          key: 'check.timeUp',
          values: { seconds: n },
          version: { index, label: `V${index}` },
        },
      });
      const lines = (goals: readonly GoalResult[], versions: number) =>
        missedGoals(goals, versions).map(({ said: each, goal }) => `${say(each)} ${goal.points}`);
      expect(
        lines([missed(0, 10, 1), missed(1, 20, 1), missed(2, 10, 2), missed(1, 10, 1)], 3),
      ).toEqual([
        'V0 · V1: The run was stopped after 1 seconds. 10',
        'V1: The run was stopped after 1 seconds. 20',
        'V2: The run was stopped after 2 seconds. 10',
      ]);
      // The same in words is the same, for the numbers behind them always differ a little.
      const far = (index: number, mm: number): GoalResult => ({
        ...missed(index, 10, 1),
        said: {
          key: 'check.robotFrom',
          values: { far: { mm }, zone: 'tray' },
          version: { index, label: `V${index}` },
        },
      });
      expect(lines([far(0, 1521), far(1, 1524), far(2, 1516)], 3)).toEqual([
        'The robot stopped 152 cm from the tray. 10',
      ]);
      expect(lines([far(0, 1521), far(1, 1524), far(2, 1534)], 3)).toEqual([
        'V0 · V1: The robot stopped 152 cm from the tray. 10',
        'V2: The robot stopped 153 cm from the tray. 10',
      ]);
      // With one version there is nothing to join: every goal of a score sheet keeps its line.
      expect(lines([missed(0, 10, 1), missed(0, 10, 1)], 1)).toHaveLength(2);
    });

    it('names no version when one reason is every version’s, and there is no panel', () => {
      const { rest } = list([late, late, late, late, late, late], null);
      expect(rest.map(said('en'))).toEqual(['The run was stopped after 60 seconds.']);
      expect(rest.map(said('th'))).toEqual(['การรันถูกหยุดหลังจาก 60 วินาที']);
    });
  });

  it('names the robot, in a level with two', async () => {
    const [a, b] = [await ran([BEEP], 'A'), await ran([DIVIDE], 'B')];
    const team = {
      timeMs: 10,
      touches: [],
      messages: [],
      robots: [
        { name: 'A', result: a.result, waitingSince: null },
        { name: 'B', result: b.result, waitingSince: null },
      ],
    } as unknown as Parameters<typeof checkTeamRun>[1];
    const trial = levelTrials(two)[0]!;
    const shapes = { a: programShape(a.state), b: programShape(b.state) };
    const verdict = checkTeamRun(two, team, shapes, OUTLINE, trial);
    const why = 'Robot B stopped because a block divides by 0.';
    expect(verdict.ended).toContain(why);
    const stops = errorStops(two, [], { trial, result: a.result, verdict, team });
    expect(stops.map((stop) => stop.who)).toEqual(['B']);
    expect(say(stops[0]!.reason, ENGLISH)).toBe(why);
    expect(say(stops[0]!.reason, plainNamer('th'))).toBe('หุ่น B หยุดเพราะมีบล็อกที่หารด้วย 0');
    const { tabs, options } = b;
    expect(stoppedBlock({ tabs, robot: null, options, trace: stops[0]!.trace })?.blockId).toBe(
      'divide',
    );
  });

  it('is said once: the sign over the robot leaves it to the panel under the goal', async () => {
    const run = await ran([DIVIDE]);
    const trial = levelTrials(one)[0]!;
    const stops = errorStops(one, [], { trial, result: run.result, verdict: verdictOf(one, run) });
    expect(stops).toHaveLength(1);
    expect(signReason(stops, 'The robot stopped because …')).toBeNull();
    // No panel (a run that finished, or one stopped by the clock): the sign says what was missed.
    expect(signReason([], 'The robot did not reach the zone.')).toBe(
      'The robot did not reach the zone.',
    );
  });
});
