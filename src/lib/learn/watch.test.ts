/**
 * Watch how to pass (./watch.ts, a prototype of 2026-12-17): which levels show it, and that what
 * the panel is given is the run's playback only, never the program: checked on a made-up run that
 * carries everything a run can, and on real runs of three levels' solutions (one robot, two
 * robots, a driver's recording), made and run as the page makes and runs them.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { movingGeometry } from '../ldraw/moving';
import { realBoxTable } from '../ldraw/test-models';
import { loadRapier } from '../sim/expect-runs';
import { runProgram, type LoadMicroPython, type SimResult } from '../sim/runner';
import { runTeam } from '../sim/team';
import { checkRun, checkTeamRun, visitsOf, visitZones } from './check';
import {
  COURSE_MOVING,
  COURSE_ROBOTS,
  readCourseRobot,
  type CourseRobotKind,
} from './course-robot';
import { solutionWorkspace, type Level } from './level';
import { programShape, programWorkspace, type BlockState, type WorkspaceState } from './program';
import { ALL_LEVELS, findLevel } from './projects';
import { levelSimInput, teamSimInputs } from './run-input';
import { scenePixels } from './scene';
import { teamGenerate, type TeamRobot } from './team';
import { footprint } from '../robots/shape';
import {
  LOOP_END_MS,
  LOOP_START_MS,
  loopLength,
  loopTime,
  onceEnd,
  passLook,
  passPrograms,
  passRun,
  passTrial,
  playbackOnly,
  showsHowToPass,
  watchAfterFailOnly,
  watchUnderGoal,
  type PassRun,
} from './watch';

const level = (id: string): Level => {
  const found = findLevel(id);
  if (!found) throw new Error(`No level ${id}.`);
  return found;
};

/** Every block type a program uses, and every field's words, however deep. */
function programWords(blocks: readonly BlockState[]): Set<string> {
  const found = new Set<string>();
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      const block = value as { type?: unknown; fields?: Record<string, unknown> };
      if (typeof block.type === 'string') found.add(block.type);
      Object.values(value).forEach(walk);
    }
  };
  walk(blocks);
  return found;
}

/** Keys a run's playback may have, at any depth. */
const PLAYBACK_KEYS = new Set([
  // PassRun
  'robot',
  'partners',
  'timeMs',
  // SimResult, as playbackOnly leaves it
  'frames',
  'events',
  'end',
  'reason',
  'sensorsMissing',
  'wallContacts',
  'physics',
  'pushable',
  'contacts',
  'moving',
  'programDrive',
  // a frame
  't',
  'pose',
  'xMm',
  'yMm',
  'headingDeg',
  'objects',
  'zMm',
  'turnDeg',
  'q',
  'parts',
  'wheels',
  // a solid object of the mat (../physics/world.ts), and a moving part
  'id',
  'name',
  'shape',
  'lengthMm',
  'widthMm',
  'heightMm',
  'massG',
  'fixed',
  'port',
  // the hub's lights and button (../sim/hub-lights.ts): numbers, and the button's colours
  'hub',
  'lights',
  'button',
  'turns',
  'colour',
  'ms',
  'endedAt',
]);

/** Every key of an object, however deep, that a playback may not have. */
function strangeKeys(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((each, i) => strangeKeys(each, `${path}[${i}]`));
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, inner]) => [
    ...(/^\d+$/.test(key) || PLAYBACK_KEYS.has(key) ? [] : [`${path}.${key}`]),
    ...strangeKeys(inner, `${path}.${key}`),
  ]);
}

/** Checks a playback holds nothing but where things are: no program, nothing it printed. */
function expectPlaybackOnly(run: PassRun, words: readonly string[]) {
  expect(strangeKeys(run)).toEqual([]);
  for (const result of [run.robot, ...run.partners]) {
    expect(result.events).toEqual([]);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(result.sensorsMissing).toEqual([]);
    expect(result.wallContacts).toEqual([]);
    expect(result.programDrive).toBeNull();
    expect(result.physics?.contacts ?? []).toEqual([]);
  }
  // The keys are checked above; the program could only hide in a string.
  const text = strings(run).join('\n');
  for (const word of words) expect(text, word).not.toContain(word);
}

/** Every string in an object, however deep. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (!value || typeof value !== 'object') return [];
  return Object.values(value).flatMap(strings);
}

describe('when it shows under the goal (the maintainer, 2026-12-17)', () => {
  it('starts as a button on an ordinary level, and stays as the child left it', () => {
    const ordinary = level('moves-5');
    expect(ordinary.kind).toBe('build');
    expect(watchUnderGoal(ordinary, undefined)).toBe('button');
    expect(watchUnderGoal(ordinary, 'open')).toBe('panel');
    expect(watchUnderGoal(ordinary, 'closed')).toBe('button');
  });

  it('has no button on a table until a run fails (which shows it)', () => {
    const gated = level('tables-1');
    expect(watchAfterFailOnly(gated)).toBe(true);
    expect(watchUnderGoal(gated, undefined)).toBe('none');
    expect(watchUnderGoal(gated, 'open')).toBe('panel');
    // Put away after a run failed: its button is there from then on.
    expect(watchUnderGoal(gated, 'closed')).toBe('button');
  });

  it('starts as a button on a challenge too (the maintainer, 2026-12-18)', () => {
    const challenge = level('moves-10');
    expect(challenge.kind).toBe('challenge');
    expect(watchAfterFailOnly(challenge)).toBe(false);
    expect(watchUnderGoal(challenge, undefined)).toBe('button');
    expect(watchUnderGoal(challenge, 'open')).toBe('panel');
    expect(watchUnderGoal(challenge, 'closed')).toBe('button');
  });

  it('waits for a failed run on every table and no other level', () => {
    for (const each of ALL_LEVELS) {
      expect(watchAfterFailOnly(each), each.id).toBe(each.unit === 'tables');
    }
  });

  it('is never on a guide or a predict level, whatever is kept', () => {
    for (const id of ['moves-9', 'moves-7']) {
      for (const watch of [undefined, 'open', 'closed'] as const) {
        expect(watchUnderGoal(level(id), watch), `${id} ${watch}`).toBe('none');
      }
    }
  });

  it('waits for a failed run on a table that is no challenge too, and not on a fix level', () => {
    expect(level('tables-1').kind).toBe('build');
    expect(watchAfterFailOnly(level('tables-1'))).toBe(true);
    expect(level('moves-6').kind).toBe('fix');
    expect(watchUnderGoal(level('moves-6'), undefined)).toBe('button');
  });
});

describe('which levels show it', () => {
  it('shows it on every course and project level with a run, except predict and judge levels', () => {
    for (const each of ALL_LEVELS) {
      // A race (ADR 0040) has no robot to watch, and its best plan is what the child looks for.
      const expected =
        !['guide', 'predict', 'judge', 'race'].includes(each.kind) && each.prediction === undefined;
      expect(showsHowToPass(each), each.id).toBe(expected);
      // Each level that shows it has a solution to show.
      if (expected) expect(each.solution.length, each.id).toBeGreaterThan(0);
    }
  });

  it('shows it on the maintainer’s three examples, and not on a guide or a predict level', () => {
    expect(showsHowToPass(level('moves-10'))).toBe(true);
    expect(showsHowToPass(level('claw-4'))).toBe(true);
    expect(showsHowToPass(level('sensors-1'))).toBe(true);
    expect(level('moves-9').kind).toBe('guide');
    expect(showsHowToPass(level('moves-9'))).toBe(false);
    expect(level('moves-7').prediction).toBeDefined();
    expect(showsHowToPass(level('moves-7'))).toBe(false);
  });

  it('leaves out a level made on the page (ADR 0023)', () => {
    expect(showsHowToPass({ ...level('moves-10'), unit: 'own' })).toBe(false);
  });

  it('plays the first version of a mat with several', () => {
    const sensors = level('sensors-1');
    expect(sensors.trials?.length ?? 0).toBeGreaterThan(0);
    expect(passTrial(sensors).scene).toBe(sensors.scene);
  });
});

describe('the programs it runs', () => {
  it('is the solution, and robot B’s in a level with two robots', () => {
    const one = level('moves-10');
    expect(passPrograms(one)).toEqual({ a: solutionWorkspace(one), b: null });
    const team = ALL_LEVELS.find((each) => each.partner)!;
    const programs = passPrograms(team);
    expect(programs.a).toEqual(solutionWorkspace(team));
    expect(programs.b).toEqual(
      programWorkspace(team.partner!.solution, team.defines ?? [], team.variables ?? []),
    );
    expect(programs.b).not.toEqual(programs.a);
  });
});

describe('what reaches the panel', () => {
  const SECRET = 'from pybricks.robotics import DriveBase # the program';
  const made: SimResult = {
    frames: [
      {
        t: 0,
        pose: { xMm: 1, yMm: 2, headingDeg: 3 },
        parts: [0, 0],
        objects: [{ xMm: 5, yMm: 6, zMm: 7, turnDeg: 0, q: [0, 0, 0, 1] }],
        // A frame never carries more today; if one ever does, it is not passed on.
        ...({ said: SECRET } as object),
      },
      { t: 20, pose: { xMm: 4, yMm: 5, headingDeg: 6 } },
    ],
    events: [{ t: 0, kind: 'print', text: SECRET } as unknown as SimResult['events'][number]],
    end: { reason: 'error', message: SECRET, file: 'main.py', line: 3 } as SimResult['end'],
    timeMs: 20,
    tasks: [{ names: [SECRET] }] as unknown as SimResult['tasks'],
    sensorsMissing: [{ key: SECRET } as unknown as SimResult['sensorsMissing'][number]],
    wallContacts: [{ wall: 'left', at: 10 }],
    physics: {
      pushable: [],
      contacts: [
        { t: 1, id: SECRET } as unknown as NonNullable<SimResult['physics']>['contacts'][number],
      ],
      moving: [{ name: 'claw', port: 'D' }],
    },
    programDrive: { wheelDiameterMm: 56, trackMm: 112, left: 'A', right: 'B' },
    steps: [{ n: 1, t: 0 }] as unknown as SimResult['steps'],
    stepsCut: true,
    hub: {
      lights: [{ t: 5, lights: [100, 0] }],
      button: [{ t: 5, turns: [{ colour: 'GREEN', ms: 0 }] }],
      endedAt: 20,
    },
    readings: [{ port: 'C', value: SECRET }] as unknown as SimResult['readings'],
  };

  it('keeps where things are and drops everything else a run carries', () => {
    const only = playbackOnly(made);
    expect(only.frames).toEqual([
      {
        t: 0,
        pose: { xMm: 1, yMm: 2, headingDeg: 3 },
        parts: [0, 0],
        objects: [{ xMm: 5, yMm: 6, zMm: 7, turnDeg: 0, q: [0, 0, 0, 1] }],
      },
      { t: 20, pose: { xMm: 4, yMm: 5, headingDeg: 6 } },
    ]);
    expect(only.physics?.moving).toEqual([{ name: 'claw', port: 'D' }]);
    expect(only.hub).toEqual(made.hub);
    expect('hub' in playbackOnly({ ...made, hub: undefined })).toBe(false);
    expectPlaybackOnly(passRun(made, [made]), [SECRET, 'pybricks', 'main.py']);
  });

  it('lasts as long as the robot that finished last', () => {
    expect(passRun({ ...made, timeMs: 900 }, [{ ...made, timeMs: 1200 }]).timeMs).toBe(1200);
    expect(passRun({ ...made, timeMs: 900 }).timeMs).toBe(900);
  });
});

describe('the loop', () => {
  it('holds the start, plays the run, holds the end, then starts again', () => {
    const run = 3000;
    expect(loopTime(0, run)).toBe(0);
    expect(loopTime(LOOP_START_MS - 1, run)).toBe(0);
    expect(loopTime(LOOP_START_MS + 1000, run)).toBe(1000);
    expect(loopTime(LOOP_START_MS + run + LOOP_END_MS / 2, run)).toBe(run);
    expect(loopLength(run)).toBe(LOOP_START_MS + run + LOOP_END_MS);
    expect(loopTime(loopLength(run) + LOOP_START_MS + 250, run)).toBe(250);
    expect(onceEnd(run)).toBe(LOOP_START_MS + run);
  });
});

describe('the look of the mat', () => {
  it('colours the parcels and blocks as the level page does, with no ruler', () => {
    const claw = level('claw-4');
    const look = passLook(claw, passTrial(claw));
    for (const parcel of claw.scene.parcels) expect(look.colours[parcel.id]).toBeTypeOf('number');
    expect(look.snaps).toEqual([]);
  });

  it('has the flags to pass, which fade as the robot visits them, as on the level page', () => {
    const zigzag = level('moves-10');
    const look = passLook(zigzag, passTrial(zigzag));
    const zones = visitZones(passTrial(zigzag)).map((zone) => zone.id);
    expect(zones.length).toBeGreaterThan(0);
    expect(look.flags?.zones.map((zone) => zone.id)).toEqual(zones);
  });
});

// --- Real runs, made as the page makes them --------------------------------------------------

const table = realBoxTable();

function loadRobot(kind: CourseRobotKind) {
  const file = COURSE_ROBOTS[kind].file;
  const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', file), 'utf8');
  const read = readCourseRobot(text, table, kind);
  if (!read) throw new Error(`${file} could not be read.`);
  const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
  return { robot: read.robot, parts: { moving: geometry.parts, body: geometry.body } };
}

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

function python(state: WorkspaceState, of: Level, who: TeamRobot | null) {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  const program: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => program, null);
  loadWorkspace(workspace, state);
  return generateTabs(program, {
    robot: loadRobot(of.robot ?? 'claw').robot,
    ...(who ? teamGenerate(who) : {}),
  });
}

/** Words of the Python that must never reach the panel. */
const pythonWords = (code: string) =>
  [...new Set(code.match(/[A-Za-z_][A-Za-z0-9_.]{5,}/g) ?? [])].filter(
    // A mat's own names (a parcel's id) may be in both: they are not the program.
    (word) => !/^(?:Port\.[A-F]|xMm|yMm)$/.test(word),
  );

describe('a real pass, as the panel gets it', () => {
  it.each(['moves-10', 'controller-1'])(
    'is %s’s passing run, and none of its program',
    async (id) => {
      const each = level(id);
      const { robot, parts } = loadRobot(each.robot ?? 'claw');
      const programs = passPrograms(each);
      const made = python(programs.a, each, null);
      expect(made.problems).toEqual([]);
      const trial = passTrial(each);
      const result = await runProgram(
        loadMicroPython as unknown as LoadMicroPython,
        levelSimInput(each, robot, made.files, scenePixels(trial.scene), parts, trial),
        { loadRapier },
      );
      expect(checkRun(each, result, programShape(programs.a), footprint(robot), trial).passed).toBe(
        true,
      );
      const run = passRun(result);
      expect(run.robot.frames.length).toBeGreaterThan(10);
      // The flags it passes fade in the small view, worked out from the playback alone.
      for (const visit of visitsOf(trial, [run.robot])) {
        expect(visit.at, `${id}: ${visit.zone.id}`).not.toBeNull();
      }
      const code = made.files.map((file) => file.code).join('\n');
      expectPlaybackOnly(run, [
        ...programWords(each.solution),
        ...pythonWords(code).filter((word) => !JSON.stringify(each.scene).includes(word)),
      ]);
    },
    60_000,
  );

  it('is both robots’ run in a level with two', async () => {
    const each = ALL_LEVELS.find((one) => one.partner)!;
    const { robot, parts } = loadRobot(each.robot ?? 'claw');
    const programs = passPrograms(each);
    const a = python(programs.a, each, 'A');
    const b = python(programs.b!, each, 'B');
    const trial = passTrial(each);
    const team = await runTeam(
      loadMicroPython as unknown as LoadMicroPython,
      teamSimInputs(
        each,
        robot,
        { a: a.files, b: b.files },
        scenePixels(trial.scene),
        parts,
        trial,
      ),
      { loadRapier },
    );
    expect(
      checkTeamRun(
        each,
        team,
        { a: programShape(programs.a), b: programShape(programs.b) },
        footprint(robot),
        trial,
      ).passed,
    ).toBe(true);
    const run = passRun(
      team.robots[0]!.result,
      team.robots.slice(1).map((one) => one.result),
    );
    expect(run.partners).toHaveLength(1);
    const code = [...a.files, ...b.files].map((file) => file.code).join('\n');
    expectPlaybackOnly(run, [
      ...programWords(each.solution),
      ...programWords(each.partner!.solution),
      ...pythonWords(code).filter((word) => !JSON.stringify(each.scene).includes(word)),
    ]);
  }, 120_000);
});
