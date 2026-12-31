import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { overlaps, rectCorners } from '../geometry/rect';
import { slotsOf, translate, type Words } from '../i18n/words';
import { movingGeometry } from '../ldraw/moving';
import { realBoxTable } from '../ldraw/test-models';
import { footprint } from '../robots/shape';
import { loadRapier } from '../sim/expect-runs';
import { runProgram, type LoadMicroPython } from '../sim/runner';
import { findCard } from './cards';
import { checkRun, combineRuns, type TrialRun } from './check';
import { COURSE_MOVING, COURSE_ROBOTS, readCourseRobot } from './course-robot';
import { levelTrials, solutionWorkspace, startWorkspace, type Level } from './level';
import { programShape, programWorkspace, type WorkspaceState } from './program';
import { NO_PROGRESS, withPass, withPlayed, withProgram } from './progress';
import { levelSimInput } from './run-input';
import { scenePixels, type Zone } from './scene';
import TH_LABELS from './texts/th-labels.json';
import {
  dayAt,
  dayFrom,
  dayNumber,
  daysOffered,
  FIRST_DAY,
  IDEAS,
  isoDay,
  MATS,
  TAUGHT_BY,
  todayHref,
  todayId,
  todayLevel,
  todayText,
} from './today';
import { townProps } from './town-props';

/** Every mat of every weekday: half a year of levels. After it only colours and errands change. */
const DAYS = Array.from({ length: 7 * MATS }, (_, k) => dayAt(k));

function loadRobot() {
  const table = realBoxTable();
  const text = readFileSync(
    join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOTS.claw.file),
    'utf8',
  );
  const read = readCourseRobot(text, table, 'claw')!;
  const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
  return { robot: read.robot, parts: { moving: geometry.parts, body: geometry.body } };
}
const { robot, parts } = loadRobot();
const outline = footprint(robot);

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

function python(state: WorkspaceState) {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  const program: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => program, null);
  loadWorkspace(workspace, state);
  return generateTabs(program, { robot });
}

/** The program run on every version of the level's mat, and the verdict over them all. */
async function runAll(level: Level, state: WorkspaceState) {
  const generated = python(state);
  expect(generated.problems).toEqual([]);
  const shape = programShape(state);
  const runs: TrialRun[] = [];
  for (const trial of levelTrials(level)) {
    const result = await runProgram(
      loadMicroPython as unknown as LoadMicroPython,
      levelSimInput(level, robot, generated.files, scenePixels(trial.scene), parts, trial),
      { loadRapier },
    );
    runs.push({ trial, result, verdict: checkRun(level, result, shape, outline, trial) });
  }
  return { runs, verdict: combineRuns(level, runs) };
}

const thai: Words = (key, values) => translate('th', key, values, true);

describe('the days', () => {
  it('starts on a Monday, and gives each weekday its idea', () => {
    expect(new Date(`${FIRST_DAY}T00:00:00Z`).getUTCDay()).toBe(1);
    expect(IDEAS).toHaveLength(7);
    expect(DAYS.slice(0, 14).map((iso) => todayLevel(iso).idea)).toEqual([...IDEAS, ...IDEAS]);
  });

  it('counts days by the calendar, whatever the clocks do', () => {
    expect(dayNumber(FIRST_DAY)).toBe(0);
    expect(dayNumber('2027-03-28')).toBe(90);
    expect(dayAt(90)).toBe('2027-03-28');
    expect(dayNumber('2026-12-27')).toBe(-1);
    for (const wrong of ['2027-02-31', '2027-1-1', 'today', '', '2027-01-01T00:00']) {
      expect(dayNumber(wrong), wrong).toBeNull();
    }
    expect(isoDay(new Date(2027, 0, 3, 23, 59))).toBe('2027-01-03');
  });

  it('offers today’s and the six before it, and never one that has not come', () => {
    expect(daysOffered('2027-01-10')).toEqual([
      '2027-01-04',
      '2027-01-05',
      '2027-01-06',
      '2027-01-07',
      '2027-01-08',
      '2027-01-09',
      '2027-01-10',
    ]);
    expect(daysOffered('2026-12-29')).toEqual(['2026-12-28', '2026-12-29']);
    // A computer whose clock is years behind.
    expect(daysOffered('2015-01-01')).toEqual([]);
    expect(dayFrom('2027-01-08', '2027-01-10')).toBe('2027-01-08');
    for (const named of [null, '2027-01-11', '2020-01-01', 'x']) {
      expect(dayFrom(named, '2027-01-10')).toBe('2027-01-10');
    }
    expect(todayHref('2027-01-10', '2027-01-10')).toBe('/learn/today');
    expect(todayHref('2027-01-09', '2027-01-10')).toBe('/learn/today?day=2027-01-09');
  });

  it('is the same level whenever it is made, and another the next day and the next week', () => {
    expect(todayLevel('2027-01-07')).toEqual(todayLevel('2027-01-07'));
    // The mat, its other versions and the program to mend. A Tuesday and a Friday can share a mat, weeks
    // apart: one is to be solved, the other to be mended.
    const given = ({ scene, trials, program }: Level) => JSON.stringify([scene, trials, program]);
    const levels = DAYS.map((iso) => given(todayLevel(iso).level));
    expect(new Set(levels).size).toBe(DAYS.length);
  });

  it('names a level of the course that teaches each idea', () => {
    for (const idea of IDEAS) expect(findCard(TAUGHT_BY[idea]), idea).not.toBeNull();
  });
});

describe('a learner’s progress', () => {
  const program = programWorkspace([]);
  const played = (iso: string) => withProgram(NO_PROGRESS, todayId(iso), program);

  it('keeps the programs of the last seven days, and the stars of every day', () => {
    let progress = withPass(played('2027-01-01'), todayId('2027-01-01'), 3, 2);
    progress = withProgram(progress, todayId('2027-01-04'), program);
    progress = withProgram(progress, 'moves-1', program);
    const kept = withPlayed(progress, todayId('2027-01-10'));
    expect(kept.levels[todayId('2027-01-01')]).toMatchObject({
      passed: true,
      stars: 3,
      program: null,
    });
    expect(kept.levels[todayId('2027-01-04')]!.program).not.toBeNull();
    expect(kept.levels['moves-1']!.program).not.toBeNull();
    // Nothing to do: the same object, so that nothing is written.
    expect(withPlayed(kept, todayId('2027-01-10'))).toBe(kept);
  });

  it('leaves Carry on where the course is', () => {
    const progress = withPlayed(NO_PROGRESS, 'moves-4');
    expect(withPlayed(progress, todayId('2027-01-10')).last).toBe('moves-4');
    const passed = withPass(progress, todayId('2027-01-10'), 3, 2);
    expect(passed.last).toBe('moves-4');
    expect(passed.levels[todayId('2027-01-10')]!.passed).toBe(true);
    expect(withPass(NO_PROGRESS, todayId('2027-01-10'), 3, 2).last).toBeUndefined();
  });
});

describe('its words', () => {
  it('are whole in both languages, with every slot filled', () => {
    for (const iso of DAYS) {
      const day = todayLevel(iso);
      const text = todayText(day, thai);
      const said = [text.title, text.story!, text.goal, ...text.hints];
      const english = [day.level.title, day.level.story, day.level.goal, ...day.level.hints];
      for (const each of [...said, ...english])
        expect(slotsOf(each), `${iso}: ${each}`).toEqual([]);
      for (const each of said) expect(each, iso).toMatch(/[\u0e00-\u0e7f]/);
      expect(text.trials?.length, iso).toBe(day.level.trials?.length);
    }
  });

  it('has a Thai name for everything on its mats that a run’s check may name', () => {
    const names = new Set(
      DAYS.flatMap((iso) =>
        levelTrials(todayLevel(iso).level).flatMap(({ scene }) =>
          [...scene.zones, ...scene.parcels].map((each) => each.label),
        ),
      ),
    );
    for (const name of names) expect(TH_LABELS, name).toHaveProperty([name]);
  });
});

/** Whether a straight drive from the start to a point goes over a zone with some of the robot. */
function drivesOver(start: Level['start'], to: readonly [number, number], over: Zone) {
  const [dx, dy] = [to[0] - start.xMm, to[1] - start.yMm];
  const way = rectCorners(
    { minX: 0, maxX: Math.hypot(dx, dy), minY: outline.minY, maxY: outline.maxY },
    (Math.atan2(dy, dx) * 180) / Math.PI,
    { x: start.xMm, y: start.yMm },
  );
  const corners = rectCorners({
    minX: over.xMm,
    maxX: over.xMm + over.widthMm,
    minY: over.yMm,
    maxY: over.yMm + over.heightMm,
  });
  return overlaps(way, corners);
}

const RUNS_MS = 60_000;

describe.each(DAYS.map((iso) => [iso, todayLevel(iso)] as const))('%s', (iso, { idea, level }) => {
  it('has all its places on the mat, clear of each other', () => {
    for (const { scene } of levelTrials(level)) {
      for (const each of scene.zones) {
        expect(each.xMm, `${iso} ${each.id}`).toBeGreaterThanOrEqual(0);
        expect(each.yMm, `${iso} ${each.id}`).toBeGreaterThanOrEqual(0);
        expect(each.xMm + each.widthMm, `${iso} ${each.id}`).toBeLessThanOrEqual(scene.widthMm);
        expect(each.yMm + each.heightMm, `${iso} ${each.id}`).toBeLessThanOrEqual(scene.heightMm);
      }
      const apart = scene.zones;
      apart.forEach((a, i) =>
        apart.slice(i + 1).forEach((b) => {
          const meet =
            a.xMm < b.xMm + b.widthMm &&
            b.xMm < a.xMm + a.widthMm &&
            a.yMm < b.yMm + b.heightMm &&
            b.yMm < a.yMm + a.heightMm;
          expect(meet, `${iso}: ${a.id} and ${b.id}`).toBe(false);
        }),
      );
    }
  });

  it(
    `passes with its solution (${idea}), in its best number of blocks`,
    async () => {
      const { runs, verdict } = await runAll(level, solutionWorkspace(level));
      expect(verdict.goals.filter((goal) => !goal.ok).map((goal) => goal.message)).toEqual([]);
      expect(verdict.passed).toBe(true);
      expect(verdict.blocks).toBe(level.best);
      expect(verdict.stars).toBe(3);
      const offered = new Set(level.blocks.map((item) => item.type));
      const used = programShape(solutionWorkspace(level)).blocks.map((block) => block.type);
      for (const type of used.filter((each) => !each.startsWith('math_'))) {
        expect(offered, type).toContain(type);
      }
      for (const { trial, result } of runs) {
        // The robot stays on the mat, and drives through no house.
        for (const { pose } of result.frames) {
          expect(pose.xMm > 60 && pose.xMm < trial.scene.widthMm - 60).toBe(true);
          expect(pose.yMm > 60 && pose.yMm < trial.scene.heightMm - 60).toBe(true);
        }
        for (const prop of townProps(trial.scene, level.start, trial.goals)) {
          if (prop.kind !== 'house') continue;
          const through = result.frames.some(
            ({ pose }) =>
              Math.abs(pose.xMm - prop.xMm) < 100 && Math.abs(pose.yMm - prop.yMm) < 100,
          );
          expect(through, `a house at ${prop.xMm}, ${prop.yMm}`).toBe(false);
        }
      }
    },
    RUNS_MS,
  );

  const flowers = level.scene.zones.find((each) => each.id === 'flowers');
  if (flowers) {
    it('has no straight way to the house, so three blocks are the fewest', () => {
      const home = level.scene.zones.find((each) => each.id === 'house')!;
      for (let x = 0; x <= home.widthMm; x += 20) {
        for (let y = 0; y <= home.heightMm; y += 20) {
          const to = [home.xMm + x, home.yMm + y] as const;
          expect(drivesOver(level.start, to, flowers), `to ${to}`).toBe(true);
        }
      }
    });
  }

  if (level.kind === 'fix') {
    it(
      'does not pass with the program it starts with',
      async () => {
        const { verdict } = await runAll(level, startWorkspace(level));
        expect(verdict.passed).toBe(false);
        // It goes the wrong way: it does not stop with an error.
        expect(verdict.endedSaid).toEqual([]);
      },
      RUNS_MS,
    );
  }

  if (level.trials) {
    it(
      'cannot be passed without looking',
      async () => {
        const blind = await runAll(level, programWorkspace(level.blind!));
        expect(blind.runs[0]!.verdict.passed).toBe(true);
        expect(blind.verdict.passed).toBe(false);
      },
      RUNS_MS,
    );
  }
});
