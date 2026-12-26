import { beforeAll, describe, expect, it } from 'vitest';
import { generateSaved, stoppedBlock } from '../blocks/headless';
import { registerBlocks } from '../blocks/register';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimResult } from '../sim/runner';
import { checkRun, checkTeamRun, combineRuns, type TrialRun } from './check';
import { levelTrials, type Level } from './level';
import { programShape, programWorkspace, type BlockState } from './program';
import { ALL_LEVELS } from './projects';
import { ENGLISH, plainNamer, say } from './said';
import { errorStops, otherEnds, signReason } from './stopped';
import { teamGenerate } from './team';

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
const versions = ALL_LEVELS.find((level) => !level.partner && (level.trials?.length ?? 0) > 1)!;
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
    expect(otherEnds(verdict.endedSaid, [stop!])).toEqual([]);
    expect(otherEnds(verdict.endedSaid, [])).toEqual(verdict.endedSaid);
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

  it('says the version of the mat it happened on, and lists the other versions’ ends', async () => {
    const run = await ran([DIVIDE]);
    const trials = levelTrials(versions);
    const runs = trials.map((trial) => ({
      trial,
      result: run.result,
      verdict: verdictOf(versions, run, trial),
    }));
    const { endedSaid } = combineRuns(versions, runs);
    const stops = errorStops(versions, runs, runs[1]);
    expect(say(stops[0]!.reason)).toBe(
      `${trials[1]!.label}: The robot stopped because a block divides by 0.`,
    );
    const rest = otherEnds(endedSaid, stops);
    expect(rest).toHaveLength(trials.length - 1);
    expect(rest.map((said) => said.version?.index)).not.toContain(1);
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
