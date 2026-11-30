/**
 * "square up on the wall going … for … seconds" (ADR 0021, step 14a): its Python, in one file and
 * in a program of several files, read back into blocks, and run through the simulated pybricks.
 *
 * The simulated walls do not stop the robot yet (ADR 0021, section 5, built beside this block), so
 * the runs here check only that the push runs to the end, takes the push's time and turns the
 * wheels the right way. They start in the middle of the mat, so they stay true once walls stop the
 * robot.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { loadWorkspace, registerBlocks } from './register';
import { WALL_DIRECTION_OPTIONS } from './simple-definitions';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { WALL_NAMES, WALL_PUSH_DEFAULT, WALL_SECONDS_DEFAULT } from '../robots/wall-program';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimResult } from '../sim/runner';

type State = Record<string, unknown>;
type Way = 'BACKWARD' | 'FORWARD';

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

const squareUp = (direction: Way, seconds: number): State => ({
  type: 'mp_square_wall',
  fields: { DIRECTION: direction },
  inputs: { SECONDS: num(seconds) },
});

const moveMm = (direction: Way, mm: number): State => ({
  type: 'mp_move',
  fields: { DIRECTION: direction, UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});

function chain(blocks: State[]): State | undefined {
  return blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

interface TabState {
  readonly name: string;
  /** Main only: blocks under "when the program starts". */
  readonly program?: State[];
  readonly blocks?: State[];
  readonly variables?: { readonly name: string; readonly id: string; readonly type: string }[];
}

const opened: Blockly.Workspace[] = [];

/** A program in tabs, in headless workspaces linked like the editor links them. */
function openProgram(tabs: TabState[]): ProgramTab[] {
  const program: ProgramTab[] = [];
  for (const [index, tab] of tabs.entries()) {
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    program.push({ id: index === 0 ? MAIN_TAB_ID : `tab-${tab.name}`, name: tab.name, workspace });
    linkTab(workspace, () => program, null);
  }
  for (const [index, tab] of tabs.entries()) {
    const body = chain(tab.program ?? []);
    const blocks = [
      ...(index === 0
        ? [{ type: 'mp_program', x: 0, y: 0, ...(body ? { next: { block: body } } : {}) }]
        : []),
      ...(tab.blocks ?? []),
    ];
    const state = {
      blocks: { languageVersion: 0, blocks },
      ...(tab.variables ? { variables: tab.variables } : {}),
    };
    const workspace = program[index]!.workspace;
    if (index === 0) loadWorkspace(workspace, state);
    else Blockly.serialization.workspaces.load(state, workspace);
  }
  return program;
}

const generateMain = (blocks: State[]) =>
  generateTabs(openProgram([{ name: 'main', program: blocks }]));

const file = (program: GeneratedProgram, name: string) =>
  program.files.find((each) => each.name === name)?.code ?? '';

async function expectFilesCompile(program: GeneratedProgram) {
  for (const each of program.files) {
    const outcome = await compilePython(each.code, { sourceName: each.name });
    expect(
      outcome.ok,
      outcome.ok
        ? ''
        : `${each.name}: ${outcome.error.message} (line ${outcome.error.line})\n${each.code}`,
    ).toBe(true);
  }
}

/** Reads every tab's Python back into blocks, then checks the program makes the same Python. */
function expectRoundTrip(program: ProgramTab[]) {
  const before = generateTabs(program).files;
  for (const tab of program) {
    const edit = pythonForEditing(program, tab.id);
    const read = readTabPython(program, tab.id, edit.text);
    expect(read.problems, `${tab.name}:\n${edit.text}`).toEqual([]);
    Blockly.Events.disable();
    try {
      Blockly.serialization.workspaces.load(read.state!, tab.workspace);
    } finally {
      Blockly.Events.enable();
    }
  }
  expect(generateTabs(program).files).toEqual(before);
}

/** The test robot starts here, facing +x (../sim/expect-runs.ts). */
const START = { xMm: 1000, yMm: 500, headingDeg: 0 };

/** The heading's difference from +x, -180 to 180 degrees. */
const offX = (headingDeg: number) => ((((headingDeg + 180) % 360) + 360) % 360) - 180;

async function run(program: GeneratedProgram): Promise<SimResult> {
  const result = await runFilesOnTestMat(program.files, { start: START });
  expect(result.end).toEqual({ reason: 'finished' });
  expect(result.events.filter((event) => event.kind === 'print')).toEqual([]);
  return result;
}

beforeAll(() => registerBlocks());

beforeEach(() => {
  // The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

describe('“square up on the wall”', () => {
  it('offers backward first, as robots usually back into the wall', () => {
    expect(WALL_DIRECTION_OPTIONS).toEqual([
      ['backward', 'BACKWARD'],
      ['forward', 'FORWARD'],
    ]);
  });

  it('makes the helper’s Python, with how hard it pushes in Config', async () => {
    const program = generateMain([squareUp('BACKWARD', 1)]);
    expect(program.problems).toEqual([]);
    expect(program.code).toBe(`# Generated by MatPilot from blocks.
from pybricks.parameters import Direction, Port
from pybricks.pupdevices import Motor
from pybricks.robotics import DriveBase
from pybricks.tools import wait

# --- Config ---------------------------------------------------------------
LEFT_WHEEL_PORT = Port.A
RIGHT_WHEEL_PORT = Port.B
WHEEL_DIAMETER_MM = 56
AXLE_TRACK_MM = 112
WALL_PUSH = 40  # how hard the wheels push against the wall, % duty

# --- Setup ----------------------------------------------------------------
left_wheel = Motor(LEFT_WHEEL_PORT, positive_direction=Direction.COUNTERCLOCKWISE)
right_wheel = Motor(RIGHT_WHEEL_PORT)
robot = DriveBase(left_wheel, right_wheel, WHEEL_DIAMETER_MM, AXLE_TRACK_MM)

# --- Helpers --------------------------------------------------------------
def square_on_wall(direction, ms):
    # Both wheels push towards the wall (1 forward, -1 backward) for ms, so the robot lies flat
    # against it; then it brakes and the drive base starts counting again from here.
    left_wheel.dc(direction * WALL_PUSH)
    right_wheel.dc(direction * WALL_PUSH)
    wait(ms)
    left_wheel.brake()
    right_wheel.brake()
    robot.reset()

# --- Main -----------------------------------------------------------------
try:
    square_on_wall(-1, 1000)
finally:
    robot.stop()
    left_wheel.stop()
    right_wheel.stop()
`);
    // Only the wheels: the hub check looks for nothing else.
    expect(program.hardware.map((use) => `${use.port} ${use.device}`)).toEqual([
      'A Motor',
      'B Motor',
    ]);
    await expectFilesCompile(program);
  });

  it('pushes forward with 1, takes the time in ms, and has one WALL_PUSH and one helper for all its blocks', async () => {
    const program = generateMain([
      squareUp('FORWARD', 0.5),
      moveMm('BACKWARD', 120),
      squareUp('BACKWARD', 1.25),
    ]);
    expect(program.problems).toEqual([]);
    expect(program.code).toContain(
      '\n    square_on_wall(1, 500)\n    robot.straight(-120)\n    square_on_wall(-1, 1250)\n',
    );
    expect(program.code.split(`${WALL_NAMES.push} = ${WALL_PUSH_DEFAULT}  #`)).toHaveLength(2);
    expect(program.code.split(`def ${WALL_NAMES.square}(`)).toHaveLength(2);
    await expectFilesCompile(program);
  });

  it('turns a time that is not a plain number into ms too', async () => {
    const program = openProgram([
      {
        name: 'main',
        variables: [{ name: 'push_time', id: 'v-push', type: '' }],
        program: [
          {
            type: 'variables_set',
            fields: { VAR: { id: 'v-push' } },
            inputs: { VALUE: num(0.75) },
          },
          {
            type: 'mp_square_wall',
            fields: { DIRECTION: 'BACKWARD' },
            inputs: {
              SECONDS: {
                ...num(1),
                block: { type: 'variables_get', fields: { VAR: { id: 'v-push' } } },
              },
            },
          },
        ],
      },
    ]);
    const generated = generateTabs(program);
    expect(generated.problems).toEqual([]);
    expect(generated.code).toContain('\n    square_on_wall(-1, push_time * 1000)\n');
    await expectFilesCompile(generated);
    expectRoundTrip(program);
  });

  it('keeps user variables clear of the names it defines', () => {
    const program = generateTabs(
      openProgram([
        {
          name: 'main',
          variables: [
            { name: WALL_NAMES.square, id: 'v-square', type: '' },
            { name: WALL_NAMES.push, id: 'v-push', type: '' },
          ],
          program: [
            {
              type: 'variables_set',
              fields: { VAR: { id: 'v-square' } },
              inputs: { VALUE: num(1) },
            },
            { type: 'variables_set', fields: { VAR: { id: 'v-push' } }, inputs: { VALUE: num(2) } },
            squareUp('BACKWARD', 1),
          ],
        },
      ]),
    );
    expect(program.code).not.toMatch(/^ {4}square_on_wall = 1$/m);
    expect(program.code).not.toMatch(/^ {4}WALL_PUSH = 2$/m);
    expect(program.code).toContain('\n    square_on_wall(-1, 1000)\n');
  });

  it('keeps its helper and WALL_PUSH in setup.py in a program of several files', async () => {
    const walls: State = {
      type: FUNCTION_BLOCKS.define,
      id: 'fn-back',
      x: 0,
      y: 0,
      fields: { NAME: 'back_to_wall' },
      inputs: { DO: { block: chain([moveMm('BACKWARD', 100), squareUp('BACKWARD', 0.5)]) } },
    };
    const program = generateTabs(
      openProgram([
        {
          name: 'main',
          program: [
            {
              type: FUNCTION_BLOCKS.call,
              fields: { FUNC: 'fn-back' },
              extraState: { name: 'back_to_wall', inputs: [] },
            },
          ],
        },
        { name: 'walls', blocks: [walls] },
      ]),
    );
    expect(program.problems).toEqual([]);
    expect(program.files.map((each) => each.name)).toEqual(['main.py', 'walls.py', 'setup.py']);
    const setup = file(program, 'setup.py');
    for (const line of [
      'from pybricks.tools import wait',
      `${WALL_NAMES.push} = ${WALL_PUSH_DEFAULT}  #`,
      'robot = DriveBase(left_wheel, right_wheel, WHEEL_DIAMETER_MM, AXLE_TRACK_MM)',
      `def ${WALL_NAMES.square}(direction, ms):`,
    ]) {
      expect(setup, line).toContain(line);
    }
    // The tab uses the helper from setup.py; how hard it pushes stays there.
    expect(file(program, 'walls.py')).toBe(`# Generated by MatPilot from blocks: the tab “walls”.
from setup import robot, square_on_wall

# --- Functions ------------------------------------------------------------
def back_to_wall():
    robot.straight(-100)
    square_on_wall(-1, 500)
`);
    expect(file(program, 'main.py')).not.toContain(WALL_NAMES.push);
    await expectFilesCompile(program);
    // And it runs: 100 mm backward, then the push, backward too.
    const result = await run(program);
    const end = result.frames.at(-1)!.pose;
    expect(START.xMm - end.xMm).toBeGreaterThan(100 + 50);
    expect(Math.abs(end.yMm - START.yMm)).toBeLessThanOrEqual(1);
    expect(Math.abs(offX(end.headingDeg))).toBeLessThanOrEqual(1);
  });

  it('reads back into the same blocks', () => {
    expectRoundTrip(
      openProgram([
        {
          name: 'main',
          program: [
            squareUp('BACKWARD', WALL_SECONDS_DEFAULT),
            squareUp('FORWARD', 0.5),
            squareUp('BACKWARD', 2.25),
          ],
        },
      ]),
    );
  });

  it('says what is wrong in Python no block makes', () => {
    const program = openProgram([{ name: 'main', program: [squareUp('BACKWARD', 1)] }]);
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const problems = (line: string) =>
      readTabPython(
        program,
        MAIN_TAB_ID,
        edit.text.replace('square_on_wall(-1, 1000)', line),
      ).problems.map((problem) => problem.message);
    expect(problems('square_on_wall(-1, 1000)')).toEqual([]);
    expect(problems('square_on_wall(2, 1000)')).toEqual([
      'The direction is -1 (backward) or 1 (forward).',
    ]);
    expect(problems('square_on_wall(-1)')[0]).toMatch(/square_on_wall\(-1, 1000\)/);
    expect(problems('square_on_wall(-1, 1000, 5)')[0]).toMatch(/how long it pushes in ms/);
    expect(problems('square_on_wall(-1, ms=1000)')).not.toEqual([]);
  });
});

describe('squaring up on the simulated hub', () => {
  // The push: WALL_PUSH_DEFAULT % of the test robot's top speed (1000 °/s), on 56 mm wheels.
  const pushMmPerS = ((WALL_PUSH_DEFAULT / 100) * 1000 * Math.PI * 56) / 360;

  it.each([
    ['BACKWARD', -1],
    ['FORWARD', 1],
  ] as const)('pushes %s for the time it is given', async (direction, sign) => {
    const result = await run(generateMain([squareUp(direction, 1)]));
    // The push's time: 1 s (nothing else in the program takes time).
    expect(result.timeMs).toBeGreaterThanOrEqual(1000);
    expect(result.timeMs).toBeLessThan(1100);
    // Both wheels turned the same way: straight backward (or forward), facing as before. The
    // wheels speed up first, so it moves a little less than the full speed for the whole second.
    const end = result.frames.at(-1)!.pose;
    const moved = (end.xMm - START.xMm) * sign;
    expect(moved).toBeGreaterThan(pushMmPerS * 0.7);
    expect(moved).toBeLessThanOrEqual(pushMmPerS * 1.05);
    expect(Math.abs(end.yMm - START.yMm)).toBeLessThanOrEqual(1);
    expect(Math.abs(offX(end.headingDeg))).toBeLessThanOrEqual(1);
  });

  it('pushes for longer with more seconds', async () => {
    const short = await run(generateMain([squareUp('BACKWARD', 0.5)]));
    const long = await run(generateMain([squareUp('BACKWARD', 2)]));
    expect(long.timeMs - short.timeMs).toBeGreaterThanOrEqual(1400);
    expect(long.timeMs - short.timeMs).toBeLessThanOrEqual(1600);
    expect(long.frames.at(-1)!.pose.xMm).toBeLessThan(short.frames.at(-1)!.pose.xMm);
  });
});
