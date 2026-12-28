/**
 * Step by step on every Learn level (ADR 0028): the experiment of the ADR, kept.
 * - 18a: the marked copy of every level's solution, start program, naive and blind programs (both
 *   robots' in a level with two) is its plain Python less its markers, and marks every block
 *   that runs.
 * - 18b: every level's solution runs the same with and without markers, on the first version of
 *   its mat, apart from the steps and the sensor readings: frames, events, the end, the time, the
 *   task spans, the walls and the physics; with two robots, each robot's run, when each ended, and
 *   the team's time, touches and messages.
 * The runs are levels.test.ts's, made a second time with the marked copy.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs, type GeneratedProgram, type SteppedProgram } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { withoutStepMarkers } from '../blocks/steps';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { movingGeometry } from '../ldraw/moving';
import { realBoxTable } from '../ldraw/test-models';
import { loadRapier } from '../sim/expect-runs';
import { runProgram, type LoadMicroPython, type SimFile, type SimResult } from '../sim/runner';
import { runTeam, type TeamResult } from '../sim/team';
import {
  COURSE_MOVING,
  COURSE_ROBOTS,
  readCourseRobot,
  type CourseRobotKind,
} from './course-robot';
import { ALL_LEVELS } from './projects';
import { hasProgram, levelTrials, solutionWorkspace, startWorkspace, type Level } from './level';
import { programWorkspace, type BlockState, type WorkspaceState } from './program';
import { levelSimInput, teamSimInputs } from './run-input';
import { scenePixels } from './scene';
import { teamGenerate, type TeamRobot } from './team';

const table = realBoxTable();

function loadRobot(kind: CourseRobotKind) {
  const file = COURSE_ROBOTS[kind].file;
  const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', file), 'utf8');
  const read = readCourseRobot(text, table, kind);
  if (!read) throw new Error(`${file} could not be read.`);
  const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
  return { robot: read.robot, parts: { moving: geometry.parts, body: geometry.body } };
}
const ROBOTS = {
  claw: loadRobot('claw'),
  parking: loadRobot('parking'),
  cruise: loadRobot('cruise'),
  bumper: loadRobot('bumper'),
};
const robotOf = (level: Level) => ROBOTS[level.robot ?? 'claw'];
const load = loadMicroPython as unknown as LoadMicroPython;

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

/** A program as the page holds it, made with its marked copy, for robot A or B of a team. */
function generate(state: WorkspaceState, level: Level, who?: TeamRobot) {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  const program: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => program, null);
  loadWorkspace(workspace, state);
  const generated = generateTabs(program, {
    robot: robotOf(level).robot,
    ...(who ? teamGenerate(who) : {}),
    steps: true,
  });
  return { generated, workspace };
}

/** The rule of the marked copy, for one program; gives its two copies. */
function expectMarked(
  name: string,
  { generated, workspace }: ReturnType<typeof generate>,
): { plain: GeneratedProgram; stepped: SteppedProgram } {
  const stepped = generated.stepped;
  expect(stepped, `${name}: the marked copy`).toBeDefined();
  expect(stepped!.files.map((file) => file.name)).toEqual(generated.files.map((file) => file.name));
  for (const [i, file] of stepped!.files.entries()) {
    expect(withoutStepMarkers(file.code), `${name}: ${file.name}`).toBe(generated.files[i]!.code);
  }
  // Every block that runs (under a hat, turned on, not a value) has its marker.
  const marked = new Set(stepped!.blocks.map((block) => block.blockId));
  for (const block of workspace.getAllBlocks(false)) {
    const runs =
      !block.isShadow() &&
      block.isEnabled() &&
      block.outputConnection === null &&
      ['mp_program', 'mp_when', 'mp_func_define'].includes(block.getRootBlock().type);
    if (runs) expect(marked, `${name}: ${block.type}`).toContain(block.id);
  }
  return { plain: generated, stepped: stepped! };
}

const partnerWorkspace = (level: Level, program?: readonly BlockState[]) =>
  programWorkspace(program ?? level.partner!.solution, level.defines ?? [], level.variables ?? []);

/** Every program a level's tests run, by name: robot A's, and robot B's in a team. */
function programsOf(level: Level): { name: string; state: WorkspaceState; who?: TeamRobot }[] {
  const own = (blocks: readonly BlockState[], defines = level.defines) =>
    programWorkspace(blocks, defines ?? [], level.variables ?? []);
  const a: TeamRobot | undefined = level.partner ? 'A' : undefined;
  const list: { name: string; state: WorkspaceState; who?: TeamRobot }[] = [
    { name: 'solution', state: solutionWorkspace(level), ...(a ? { who: a } : {}) },
    { name: 'start', state: startWorkspace(level), ...(a ? { who: a } : {}) },
    ...(level.naive
      ? [
          {
            name: 'naive',
            state: own(level.naive, level.naiveDefines ?? level.defines),
            ...(a ? { who: a } : {}),
          },
        ]
      : []),
    ...(level.blind ? [{ name: 'blind', state: own(level.blind), ...(a ? { who: a } : {}) }] : []),
  ];
  const partner = level.partner;
  if (partner) {
    list.push(
      { name: 'B solution', state: partnerWorkspace(level), who: 'B' },
      { name: 'B start', state: partnerWorkspace(level, partner.program), who: 'B' },
      ...(partner.naive
        ? [{ name: 'B naive', state: partnerWorkspace(level, partner.naive), who: 'B' as const }]
        : []),
      ...(partner.blind
        ? [{ name: 'B blind', state: partnerWorkspace(level, partner.blind), who: 'B' as const }]
        : []),
    );
  }
  return list;
}

/** Everything a run gives but its steps and readings, to compare two runs. */
function withoutSteps(result: SimResult): Omit<SimResult, 'steps' | 'stepsCut' | 'readings'> {
  const { steps: _steps, stepsCut: _cut, readings: _readings, ...rest } = result;
  void [_steps, _cut, _readings];
  return rest;
}
const teamWithoutSteps = (team: TeamResult) => ({
  ...team,
  robots: team.robots.map((robot) => ({ ...robot, result: withoutSteps(robot.result) })),
});

/** The marked run's own checks: steps in time order, each a block of the table, its part. */
function expectSteps(result: SimResult, stepped: SteppedProgram, runsTasks: boolean) {
  const steps = result.steps!;
  expect(steps.length).toBeGreaterThan(0);
  expect(result.stepsCut).toBe(false);
  for (const [i, step] of steps.entries()) {
    expect(stepped.blocks[step.n]).toBeDefined();
    if (i > 0) expect(step.timeMs).toBeGreaterThanOrEqual(steps[i - 1]!.timeMs);
    if (runsTasks) expect(step.part).toMatch(/^(main|part_\d+|when_\d+)$/);
    else expect(step.part).toBeNull();
  }
}

/** A level's runs are whole simulations, twice (as levels.test.ts's, plus the marked one). */
const RUNS_MS = 60_000;

describe.each(
  // A guide and a race (ADR 0040) have no program to go through step by step.
  ALL_LEVELS.filter(hasProgram).map((level) => [level.id, level] as const),
)('level %s, step by step (ADR 0028)', (_, level) => {
  it('has a marked copy of each of its programs that less its markers is the plain Python', () => {
    for (const program of programsOf(level)) {
      expectMarked(program.name, generate(program.state, level, program.who));
    }
  });

  it(
    'runs its solution the same with and without markers, on the first version of its mat',
    async () => {
      const trial = levelTrials(level)[0]!;
      const pixels = scenePixels(trial.scene);
      const { robot, parts } = robotOf(level);
      if (level.partner) {
        const a = expectMarked('A', generate(solutionWorkspace(level), level, 'A'));
        const b = expectMarked('B', generate(partnerWorkspace(level), level, 'B'));
        const run = (files: { a: readonly SimFile[]; b: readonly SimFile[] }) =>
          runTeam(load, teamSimInputs(level, robot, files, pixels, parts, trial), { loadRapier });
        const plain = await run({ a: a.plain.files, b: b.plain.files });
        const marked = await run({ a: a.stepped.files, b: b.stepped.files });
        expect(JSON.stringify(teamWithoutSteps(marked))).toBe(
          JSON.stringify(teamWithoutSteps(plain)),
        );
        expectSteps(marked.robots[0]!.result, a.stepped, true);
        expectSteps(marked.robots[1]!.result, b.stepped, true);
        return;
      }
      const { plain, stepped } = expectMarked(
        'solution',
        generate(solutionWorkspace(level), level),
      );
      const run = (files: readonly SimFile[]) =>
        runProgram(load, levelSimInput(level, robot, files, pixels, parts, trial), { loadRapier });
      const before = await run(plain.files);
      const marked = await run(stepped.files);
      expect('steps' in before).toBe(false);
      expect(JSON.stringify(withoutSteps(marked))).toBe(JSON.stringify(withoutSteps(before)));
      expectSteps(marked, stepped, plain.runsTasks);
    },
    RUNS_MS,
  );
});
