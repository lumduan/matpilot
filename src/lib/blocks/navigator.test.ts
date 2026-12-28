/**
 * The "Where am I" blocks (ADR 0027, step 17b): their Python, what a program without a start or
 * without a robot is told, and the navigator on the mat, where it corrects itself at a line.
 */
import * as Blockly from 'blockly/core';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { generateProgram, generateTabs, type GenerateOptions } from './generator';
import { NAV_BLOCKS, NAV_LINE_PREFIX, NAV_LINE_WIDTH_MM } from './navigator';
import { loadWorkspace, registerBlocks } from './register';
import { newRobot, type RobotProfile } from '../robots/profile';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { MatPixels } from '../sim/sensors';
import type { SimInput } from '../sim/runner';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

function chain(blocks: State[]): State | undefined {
  return blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

function program(blocks: State[]): State {
  const body = chain(blocks);
  return {
    blocks: {
      languageVersion: 0,
      blocks: [{ type: 'mp_program', x: 0, y: 0, ...(body ? { next: { block: body } } : {}) }],
    },
  };
}

function generate(state: State, options: GenerateOptions = {}) {
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, state);
    return generateProgram(workspace, options);
  } finally {
    workspace.dispose();
  }
}

async function expectCompiles(code: string) {
  const outcome = await compilePython(code);
  expect(
    outcome.ok,
    outcome.ok ? '' : `${outcome.error.message} (line ${outcome.error.line})\n${code}`,
  ).toBe(true);
}

const start = (x: number, y: number, facing: number): State => ({
  type: NAV_BLOCKS.start,
  inputs: { X: num(x), Y: num(y), FACING: num(facing) },
});
const line = (axis: 'X' | 'Y', at: number): State => ({
  type: NAV_BLOCKS.line,
  fields: { AXIS: axis },
  inputs: { AT: num(at) },
});
const driveTo = (x: number, y: number): State => ({
  type: NAV_BLOCKS.driveTo,
  inputs: { X: num(x), Y: num(y) },
});
const printWhere = (what: 'X' | 'Y' | 'FACING'): State => ({
  type: 'mp_print',
  inputs: { VALUE: { ...num(0), block: { type: NAV_BLOCKS.where, fields: { WHAT: what } } } },
});
const move = (mm: number): State => ({
  type: 'mp_move',
  fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});

/** A robot with a colour sensor on C, 60 mm ahead of the wheels, looking down. */
function robotWithSensor(): RobotProfile {
  return {
    ...newRobot('Navigator'),
    sensors: [{ type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' }],
  };
}
const SENSORS: SimInput['sensors'] = [
  { type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' },
];

beforeAll(() => registerBlocks());

// The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
beforeEach(() => {
  vi.stubGlobal('fetch', undefined);
  return () => vi.unstubAllGlobals();
});

describe('the "Where am I" blocks in Python', () => {
  it('run the navigator beside the program, with the robot’s colour sensors and the gyro', async () => {
    const result = generate(
      program([
        start(500, 100, 90),
        line('Y', 600),
        driveTo(500, 900),
        printWhere('X'),
        printWhere('FACING'),
      ]),
      { robot: robotWithSensor() },
    );
    expect(result.problems).toEqual([]);
    expect(result.usesNavigator).toBe(true);
    expect(result.runsTasks).toBe(true);
    const code = result.code;
    expect(code).toContain('NAV_GATE_MM = 80');
    expect(code).toContain(`NAV_LINE_WIDTH_MM = ${NAV_LINE_WIDTH_MM}`);
    expect(code).toContain('colour_sensor_c = ColorSensor(COLOUR_SENSOR_C_PORT)');
    expect(code).toContain('NAV_SENSORS = [(colour_sensor_c, 60, 0)]');
    expect(code).toContain('robot.use_gyro(True)');
    expect(code).toContain('async def navigator():');
    expect(code).toContain('dark = await sees_line(sensor)');
    expect(code).toContain('    nav_start(500, 100, 90)');
    expect(code).toContain("    nav_line('y', 600)");
    expect(code).toContain('    await nav_drive_to(500, 900)');
    expect(code).toContain('    print(nav_x())');
    expect(code).toContain('run_task(multitask(main(), navigator(), race=True))');
    await expectCompiles(code);
    // Only what MicroPython's math has (it has no hypot): ./pybricks.ts.
    const used = new Set([...code.matchAll(/math\.(\w+)/g)].map((match) => match[1]));
    expect([...used].sort()).toEqual(['atan2', 'cos', 'degrees', 'radians', 'sin', 'sqrt']);
  });

  it('put the navigator before the "when" blocks in the run line', async () => {
    const state = program([start(0, 0, 0), move(100)]);
    (state.blocks as { blocks: State[] }).blocks.push({
      type: 'mp_when',
      x: 400,
      y: 0,
      inputs: { CONDITION: { block: { type: 'mp_hub_button', fields: { BUTTON: 'LEFT' } } } },
      next: { block: { type: 'mp_sound_beep' } },
    });
    const code = generate(state, { robot: robotWithSensor() }).code;
    expect(code).toContain('run_task(multitask(main(), navigator(), when_1(), race=True))');
    await expectCompiles(code);
  });

  it('ask for "keep track of where I am" when a program uses the navigator without it', () => {
    const result = generate(program([driveTo(100, 100)]), { robot: robotWithSensor() });
    expect(result.problems.map((problem) => problem.message)).toContain(
      'Put “keep track of where I am” at the start of the program: the robot needs to know where it starts.',
    );
  });

  it('keep track without the lines, and say so, when it does not know where its sensors are', async () => {
    const without = generate(program([start(0, 0, 0), move(100)]));
    expect(without.problems).toEqual([]);
    expect(without.code).toContain('NAV_SENSORS = []');
    expect(without.warnings.map((warning) => warning.message)).toContain(
      'The program has no robot (the Robots page), so it does not know where its colour sensors are: it keeps track without the lines.',
    );
    await expectCompiles(without.code);
    const noSensor = generate(program([start(0, 0, 0), move(100)]), { robot: newRobot('Plain') });
    expect(noSensor.warnings.map((warning) => warning.message)).toContain(
      'The robot “Plain” has no colour sensor that looks down, so it keeps track without the lines.',
    );
  });

  it('leave a program without them as it was', () => {
    const code = generate(program([move(100)])).code;
    expect(code).not.toContain('navigator');
    expect(code).not.toContain('use_gyro');
  });
});

// --- On the mat ---------------------------------------------------------------------------------

type Rgb = readonly [number, number, number];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [20, 20, 20];

/**
 * A white mat, 1 px/mm, with black lines right across it from `from` up to `to` (y, mm), and
 * black lines up it (`columns`, x, mm).
 */
function matWithLines(
  widthMm: number,
  heightMm: number,
  lines: readonly [number, number][],
  columns: readonly [number, number][] = [],
) {
  const data = new Uint8ClampedArray(widthMm * heightMm * 4);
  for (let row = 0; row < heightMm; row += 1) {
    const y = heightMm - row - 1;
    const across = lines.some(([from, to]) => y >= from && y < to);
    for (let col = 0; col < widthMm; col += 1) {
      const rgb = across || columns.some(([from, to]) => col >= from && col < to) ? BLACK : WHITE;
      const i = (row * widthMm + col) * 4;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = 255;
    }
  }
  const pixels: MatPixels = { width: widthMm, height: heightMm, data };
  return { widthMm, heightMm, pixels, objects: [] } satisfies SimInput['mat'];
}

/** The `@nav` lines a run printed, split into words. */
const navLines = (printed: readonly string[]) =>
  printed.filter((text) => text.startsWith(NAV_LINE_PREFIX)).map((text) => text.split(' '));

describe('the navigator in a program with two tabs', () => {
  it('runs from setup.py, whatever the child calls their variables', async () => {
    // "moved" and "near" are also names inside the navigator's own Python.
    const variables = ['moved', 'near'].map((name) => ({ name, id: name }));
    const set = (name: string): State => ({
      type: 'variables_set',
      fields: { VAR: { id: name } },
      inputs: { VALUE: { block: { type: NAV_BLOCKS.where, fields: { WHAT: 'X' } } } },
    });
    const main = program([
      start(500, 100, 0),
      move(200),
      set('moved'),
      set('near'),
      printWhere('X'),
    ]);
    const go = {
      type: 'mp_func_define',
      fields: { NAME: 'go' },
      inputs: { DO: { block: move(50) } },
    };
    const tabs = [
      { id: 't0', name: 'main', state: { ...main, variables } },
      { id: 't1', name: 'moves', state: { blocks: { languageVersion: 0, blocks: [go] } } },
    ].map(({ state, ...tab }) => {
      const workspace = new Blockly.Workspace();
      // Not loadWorkspace(): it would add "when the program starts" to the second tab too.
      Blockly.serialization.workspaces.load(state, workspace);
      return { ...tab, workspace };
    });
    const { files, problems } = generateTabs(tabs, { robot: robotWithSensor() });
    for (const { workspace } of tabs) workspace.dispose();
    expect(problems).toEqual([]);
    const [mainFile] = files;
    expect(mainFile!.code).toMatch(/^from setup import .*\bnavigator\b/m);
    expect(mainFile!.code).not.toMatch(/^from setup import .*\b(moved|near)\b/m);
    for (const file of files) await expectCompiles(file.code);
    const run = await runFilesOnTestMat(files, { sensors: SENSORS });
    expect(run.end).toEqual({ reason: 'finished' });
  });
});

describe('the navigator on the mat', () => {
  it('keeps track as the robot drives, and puts itself right at a known line', async () => {
    const result = generate(
      program([start(500, 100, 90), line('Y', 600), move(800), printWhere('Y')]),
      { robot: robotWithSensor() },
    );
    const run = await runFilesOnTestMat(result.files, {
      mat: matWithLines(1000, 1200, [[600 - NAV_LINE_WIDTH_MM / 2, 600 + NAV_LINE_WIDTH_MM / 2]]),
      sensors: SENSORS,
      start: { xMm: 500, yMm: 100, headingDeg: 90 },
    });
    expect(run.end).toEqual({ reason: 'finished' });
    const printed = run.events.filter((event) => event.kind === 'print').map((event) => event.text);
    const fixes = navLines(printed).filter((words) => words[1] === 'fix');
    // One correction, at the line at y = 600, by no more than the 10 ms between two looks.
    expect(fixes).toHaveLength(1);
    expect(fixes[0]!.slice(2, 4)).toEqual(['y', '600']);
    expect(Math.abs(Number(fixes[0]![4]))).toBeLessThanOrEqual(4);
    // Where it thinks it is at the end: within a few mm of where it is.
    const truth = run.frames.at(-1)!.pose;
    expect(Math.abs(Number(printed.at(-1)) - truth.yMm)).toBeLessThanOrEqual(4);
    // It reported where it thinks it is on the way, facing up the mat.
    const reports = navLines(printed).filter((words) => /^-?\d+$/.test(words[1] ?? ''));
    expect(reports.length).toBeGreaterThan(5);
    expect(reports.every((words) => words[3] === '90')).toBe(true);
  });

  it('ignores a line it does not know, far from every line it knows', async () => {
    const result = generate(program([start(500, 100, 90), line('Y', 900), move(800)]), {
      robot: robotWithSensor(),
    });
    const run = await runFilesOnTestMat(result.files, {
      mat: matWithLines(1000, 1200, [[590, 610]]),
      sensors: SENSORS,
      start: { xMm: 500, yMm: 100, headingDeg: 90 },
    });
    const printed = run.events.filter((event) => event.kind === 'print').map((event) => event.text);
    const words = navLines(printed).map((each) => each[1]);
    expect(words).toContain('far');
    expect(words).not.toContain('fix');
  });

  it('ignores a line it drives along, and still puts itself right at one it crosses', async () => {
    // Two sensors 16 mm either side of the middle, straddling a line up the mat at x = 500 (found
    // in 17d: the sensors slip onto the line they straddle, and the nearer line is not the one
    // crossed).
    const robot: RobotProfile = {
      ...newRobot('Two sensors'),
      sensors: [
        { type: 'color', port: 'C', xMm: 60, yMm: 16, facing: 'down' },
        { type: 'color', port: 'D', xMm: 60, yMm: -16, facing: 'down' },
      ],
    };
    // It thinks it starts 30 mm lower than it is: only the line across can tell it.
    const result = generate(
      program([start(500, 70, 90), line('X', 500), line('Y', 600), move(800), printWhere('Y')]),
      { robot },
    );
    const run = await runFilesOnTestMat(result.files, {
      mat: matWithLines(1000, 1200, [[590, 610]], [[490, 510]]),
      sensors: robot.sensors,
      start: { xMm: 503, yMm: 100, headingDeg: 90.5 },
    });
    const printed = run.events.filter((event) => event.kind === 'print').map((event) => event.text);
    const fixes = navLines(printed).filter((words) => words[1] === 'fix');
    expect(fixes.length).toBeGreaterThan(0);
    expect(fixes.every((words) => words[2] === 'y')).toBe(true);
    const truth = run.frames.at(-1)!.pose;
    expect(Math.abs(Number(printed.at(-1)) - truth.yMm)).toBeLessThanOrEqual(4);
  });

  it('puts itself right once at a line both sensors reach together', async () => {
    // The second sensor's correction must not count the first one's as the robot's own movement.
    const robot: RobotProfile = {
      ...newRobot('Two sensors'),
      sensors: [
        { type: 'color', port: 'C', xMm: 60, yMm: 16, facing: 'down' },
        { type: 'color', port: 'D', xMm: 60, yMm: -16, facing: 'down' },
      ],
    };
    const result = generate(
      program([start(500, 60, 90), line('Y', 600), move(800), printWhere('Y')]),
      { robot },
    );
    const run = await runFilesOnTestMat(result.files, {
      mat: matWithLines(1000, 1200, [[590, 610]]),
      sensors: robot.sensors,
      start: { xMm: 500, yMm: 100, headingDeg: 90 },
    });
    const printed = run.events.filter((event) => event.kind === 'print').map((event) => event.text);
    const shifts = navLines(printed)
      .filter((words) => words[1] === 'fix')
      .map((words) => Number(words[4]));
    // The first sensor puts it 40 mm right; the second finds little left to do.
    expect(shifts).toHaveLength(2);
    expect(Math.abs(shifts[0]! - 40)).toBeLessThanOrEqual(4);
    expect(Math.abs(shifts[1]!)).toBeLessThanOrEqual(4);
    expect(Math.abs(Number(printed.at(-1)) - run.frames.at(-1)!.pose.yMm)).toBeLessThanOrEqual(4);
  });
});
