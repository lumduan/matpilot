import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { pythonForEditing, readTabPython } from '../blocks/from-python/tab';
import { generateTabs } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { realBoxTable } from '../ldraw/test-models';
import { COURSE_ROBOTS, readCourseRobot, type CourseRobotKind } from './course-robot';
import { LEVELS } from './course';
import { ALL_LEVELS } from './projects';
import { hasProgram, solutionWorkspace, startWorkspace, type Level } from './level';
import { levelOffered } from './offered';
import { programWorkspace, type WorkspaceState } from './program';
import { typesIn } from './own-blocks';
import { teamGenerate, type TeamRobot } from './team';
import { move, turn } from './blocks';

const table = realBoxTable();
function loadRobot(kind: CourseRobotKind) {
  const file = COURSE_ROBOTS[kind].file;
  const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', file), 'utf8');
  const read = readCourseRobot(text, table, kind);
  if (!read) throw new Error(`${file} could not be read.`);
  return read.robot;
}
const ROBOTS = {
  claw: loadRobot('claw'),
  parking: loadRobot('parking'),
  cruise: loadRobot('cruise'),
  bumper: loadRobot('bumper'),
};

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

/** A program as the level's editor holds it, in one tab. */
function open(state: WorkspaceState): ProgramTab[] {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => tabs, null);
  loadWorkspace(workspace, state);
  return tabs;
}

const options = (level: Level, who?: TeamRobot) => ({
  robot: ROBOTS[level.robot ?? 'claw'],
  ...(who ? teamGenerate(who) : {}),
});

/** Robot A's start and solution, and robot B's in a level with two robots. */
function programs(level: Level) {
  const out: { who?: TeamRobot; start: WorkspaceState; solution: WorkspaceState }[] = [];
  const partner = level.partner;
  out.push({
    ...(partner ? { who: 'A' as const } : {}),
    start: startWorkspace(level),
    solution: solutionWorkspace(level),
  });
  if (partner) {
    out.push({
      who: 'B',
      start: programWorkspace(partner.program, level.defines ?? [], level.variables ?? []),
      solution: programWorkspace(partner.solution, level.defines ?? [], level.variables ?? []),
    });
  }
  return out;
}

describe.each(
  // A guide and a race (ADR 0040) have no solution in blocks to offer the blocks of.
  ALL_LEVELS.filter(hasProgram).map((level) => [level.id, level]),
)('level %s', (_, level) => {
  it('offers every block its solution uses', () => {
    const offered = levelOffered(level);
    for (const { solution } of programs(level)) {
      const used = new Set<string>();
      for (const top of solution.blocks?.blocks ?? []) typesIn(top, used);
      expect([...used].filter((type) => !offered.has(type))).toEqual([]);
    }
  });

  it('takes its solution typed as Python, and makes the same Python from it', () => {
    const offered = levelOffered(level);
    for (const { who, start, solution } of programs(level)) {
      const want = pythonForEditing(open(solution), MAIN_TAB_ID, options(level, who)).text;
      const tabs = open(start);
      const read = readTabPython(tabs, MAIN_TAB_ID, want, { offered });
      expect(
        read.problems.map((each) => `${want.slice(each.from, each.to)}: ${each.message}`),
      ).toEqual([]);
      expect(read.state).not.toBeNull();
      const made = open(read.state as WorkspaceState);
      expect(generateTabs(made, options(level, who)).code).toBe(
        generateTabs(open(solution), options(level, who)).code,
      );
    }
  });
});

/** The Python with these lines first in Main's program (inside its try:). */
function firstInMain(text: string, lines: string): string {
  const main = text.indexOf('# --- Main');
  const body = text.indexOf('try:\n', main) + 'try:\n'.length;
  expect(main).toBeGreaterThan(0);
  return `${text.slice(0, body)}${lines}${text.slice(body)}`;
}

describe('Python in a level', () => {
  const level = LEVELS.find((each) => each.id === 'moves-3')!;

  it('refuses a block the level does not give, on that line', () => {
    const tabs = open(solutionWorkspace(level));
    const offered = levelOffered(level);
    // 1-3 gives "move" and "turn"; a wait is a block it does not give.
    expect([...offered].some((type) => type.startsWith('mp_wait'))).toBe(false);
    const edit = pythonForEditing(tabs, MAIN_TAB_ID, options(level));
    const text = firstInMain(edit.text, '    wait(500)\n');
    const read = readTabPython(tabs, MAIN_TAB_ID, text, { offered });
    expect(read.state).toBeNull();
    expect(read.problems).toHaveLength(1);
    const problem = read.problems[0]!;
    expect(text.slice(problem.from, problem.to)).toBe('wait(500)');
    expect(problem.message).toMatch(/does not give you the block/);
  });

  it('marks only the line inside a loop, not the loop', () => {
    const loops = LEVELS.find(
      (each) =>
        each.kind !== 'guide' &&
        !each.partner &&
        each.blocks.some((item) => item.type === 'controls_repeat_ext') &&
        !each.blocks.some((item) => String(item.type).startsWith('mp_wait')),
    )!;
    const tabs = open(solutionWorkspace(loops));
    const offered = levelOffered(loops);
    expect(offered.has('controls_repeat_ext')).toBe(true);
    const edit = pythonForEditing(tabs, MAIN_TAB_ID, options(loops));
    const text = firstInMain(edit.text, '    for _ in range(2):\n        wait(100)\n');
    const read = readTabPython(tabs, MAIN_TAB_ID, text, { offered });
    expect(
      read.problems.map((each) => `${text.slice(each.from, each.to)}: ${each.message}`),
      text,
    ).toEqual([expect.stringMatching(/^wait\(100\): /)]);
  });

  it('takes Python that uses only the level’s blocks', () => {
    const tabs = open(startWorkspace(level));
    const solution = open(programWorkspace([turn(-90), move(300)]));
    const text = pythonForEditing(solution, MAIN_TAB_ID, options(level)).text;
    const read = readTabPython(tabs, MAIN_TAB_ID, text, { offered: levelOffered(level) });
    expect(read.problems).toEqual([]);
  });

  it('is not limited outside a level', () => {
    const tabs = open(solutionWorkspace(level));
    const edit = pythonForEditing(tabs, MAIN_TAB_ID, options(level));
    const text = firstInMain(edit.text, '    wait(500)\n');
    expect(readTabPython(tabs, MAIN_TAB_ID, text).problems).toEqual([]);
  });
});
