/**
 * "line up on the line going … with … on the left and … on the right" (ADR 0021, step 14c): its
 * Python, in one file and in a program of several files, read back into blocks, and run on a mat
 * with a line across the way.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { loadWorkspace, registerBlocks } from './register';
import { LINE_UP_DIRECTION_OPTIONS } from './simple-definitions';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { testPicture } from '../mats/test-picture';
import {
  LINE_NAMES,
  LINE_SEARCH_DEFAULT_MM,
  LINE_UP_GAIN_DEFAULT,
  LINE_UP_SPEED_DEFAULT_DEG_S,
} from '../robots/line-program';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimInput, SimResult } from '../sim/runner';

type State = Record<string, unknown>;
type Way = 'FORWARD' | 'BACKWARD';

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

const lineUp = (direction: Way, left: string, right: string): State => ({
  type: 'mp_line_up',
  fields: { DIRECTION: direction, LEFT_PORT: left, RIGHT_PORT: right },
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

// --- A mat at 1 px/mm with a line across the way ------------------------------------------------

/**
 * Pure black. The test picture's edge is sharp, so the sensor's 4 mm spot (../sim/sensors.ts)
 * reads it in steps of up to 18 % per mm: on this line two steps, 59.2 % and 40.8 %, are within
 * line_up's 10 % of halfway, where it settles. On a line of RGB 20 (7.8 %) the steps there are
 * 62.4 % and 45.4 %, so the wheels go back and forth across one step and never settle.
 */
const BLACK = [0, 0, 0] as const;
const MAT_W = 2000;
const MAT_H = 1000;
/** The line: 20 mm wide, from y 600 to y 620, right across the mat. */
const LINE_BOTTOM = 600;
const LINE_TOP = 620;
const LINE = { x: 0, y: LINE_BOTTOM, w: MAT_W, h: LINE_TOP - LINE_BOTTOM, rgb: BLACK };

const mat = (rects: (typeof LINE)[]): SimInput['mat'] => ({
  widthMm: MAT_W,
  heightMm: MAT_H,
  pixels: testPicture(MAT_W, MAT_H, rects),
  objects: [],
});

/** Two colour sensors looking down, 60 mm ahead of the wheels: C 40 mm to the left, D right. */
const AHEAD_MM = 60;
const SIDE_MM = 40;
const SENSORS: SimInput['sensors'] = [
  { type: 'color', port: 'C', xMm: AHEAD_MM, yMm: SIDE_MM, facing: 'down' },
  { type: 'color', port: 'D', xMm: AHEAD_MM, yMm: -SIDE_MM, facing: 'down' },
];

/** Where a sensor at (ahead, left) on the robot is on the mat, for a pose. */
function sensorAt(pose: { xMm: number; yMm: number; headingDeg: number }, ahead: number, left = 0) {
  const a = (pose.headingDeg * Math.PI) / 180;
  return {
    x: pose.xMm + ahead * Math.cos(a) - left * Math.sin(a),
    y: pose.yMm + ahead * Math.sin(a) + left * Math.cos(a),
  };
}

/** The heading's difference from +y (square to the line, facing up), -180 to 180 degrees. */
const offUp = (headingDeg: number) => ((((headingDeg - 90 + 180) % 360) + 360) % 360) - 180;

async function runOn(
  program: GeneratedProgram,
  rects: (typeof LINE)[],
  start: { xMm: number; yMm: number; headingDeg: number },
  timeLimitMs = 20_000,
): Promise<{ result: SimResult; printed: string[] }> {
  const result = await runFilesOnTestMat(program.files, {
    mat: mat(rects),
    sensors: SENSORS,
    start,
    timeLimitMs,
  });
  return {
    result,
    printed: result.events.filter((event) => event.kind === 'print').map((event) => event.text),
  };
}

beforeAll(() => registerBlocks());

beforeEach(() => {
  // The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

describe('“line up on the line”', () => {
  it('offers forward first', () => {
    expect(LINE_UP_DIRECTION_OPTIONS).toEqual([
      ['forward', 'FORWARD'],
      ['backward', 'BACKWARD'],
    ]);
  });

  it('makes the helpers’ Python, with the search and how it lines up in Config', async () => {
    const program = generateMain([lineUp('FORWARD', 'C', 'D')]);
    expect(program.problems).toEqual([]);
    expect(program.code).toBe(`# Generated by MatPilot from blocks.
from pybricks.hubs import PrimeHub
from pybricks.parameters import Direction, Port
from pybricks.pupdevices import ColorSensor, Motor
from pybricks.robotics import DriveBase
from pybricks.tools import wait

# --- Config ---------------------------------------------------------------
COLOUR_SENSOR_C_PORT = Port.C
COLOUR_SENSOR_D_PORT = Port.D
LEFT_WHEEL_PORT = Port.A
RIGHT_WHEEL_PORT = Port.B
WHEEL_DIAMETER_MM = 56
AXLE_TRACK_MM = 112
LINE_SEARCH_MM = 1500  # a search for the line stops after this, mm
LINE_UP_SPEED = 150  # each wheel's top speed while lining up, deg/s
LINE_UP_GAIN = 4  # how hard each wheel heads for the line's edge

# --- Setup ----------------------------------------------------------------
hub = PrimeHub()
colour_sensor_c = ColorSensor(COLOUR_SENSOR_C_PORT)
colour_sensor_d = ColorSensor(COLOUR_SENSOR_D_PORT)
left_wheel = Motor(LEFT_WHEEL_PORT, positive_direction=Direction.COUNTERCLOCKWISE)
right_wheel = Motor(RIGHT_WHEEL_PORT)
robot = DriveBase(left_wheel, right_wheel, WHEEL_DIAMETER_MM, AXLE_TRACK_MM)
line_threshold = 50
line_is_dark = True

# --- Helpers --------------------------------------------------------------
def line_error(sensor):
    # How far the reading is from halfway between the line and the mat: positive on the mat.
    error = sensor.reflection() - line_threshold
    return error if line_is_dark else -error


def line_up(left_sensor, right_sensor, direction):
    # Each wheel moves (1 forward, -1 backward) towards the line's edge under the sensor on its
    # own side, slower as it gets near and back if it goes over, until both are on the edge.
    start = robot.distance()
    settled = 0
    steps = 0
    while settled < 10:
        left_error = line_error(left_sensor)
        right_error = line_error(right_sensor)
        left_wheel.run(direction * max(-LINE_UP_SPEED, min(LINE_UP_SPEED, LINE_UP_GAIN * left_error)))
        right_wheel.run(direction * max(-LINE_UP_SPEED, min(LINE_UP_SPEED, LINE_UP_GAIN * right_error)))
        if abs(left_error) < 10 and abs(right_error) < 10:
            settled += 1
        else:
            settled = 0
        if abs(robot.distance() - start) > LINE_SEARCH_MM:
            left_wheel.brake()
            right_wheel.brake()
            print('No line for both sensors within', LINE_SEARCH_MM, 'mm: stopped.')
            hub.speaker.beep(300, 300)
            return False
        steps += 1
        if steps > 1200:
            # About 6 s without settling: the sensors rock across the edge.
            left_wheel.brake()
            right_wheel.brake()
            print('Could not settle on the line edge: stopped.')
            hub.speaker.beep(300, 300)
            return False
        wait(5)
    left_wheel.brake()
    right_wheel.brake()
    robot.reset()
    return True

# --- Main -----------------------------------------------------------------
try:
    line_up(colour_sensor_c, colour_sensor_d, 1)
finally:
    robot.stop()
    left_wheel.stop()
    right_wheel.stop()
`);
    // Both colour sensors are devices of the program, so the hub check looks for them.
    expect(program.hardware.map((use) => `${use.port} ${use.device}`)).toEqual([
      'C ColorSensor',
      'D ColorSensor',
      'A Motor',
      'B Motor',
    ]);
    await expectFilesCompile(program);
  });

  it('goes backward with -1, with its Config lines and helpers once for all blocks', async () => {
    const program = generateMain([
      lineUp('BACKWARD', 'E', 'F'),
      moveMm('FORWARD', 100),
      lineUp('FORWARD', 'E', 'F'),
    ]);
    expect(program.problems).toEqual([]);
    expect(program.code).toContain(
      [
        '\n    line_up(colour_sensor_e, colour_sensor_f, -1)',
        '    robot.straight(100)',
        '    line_up(colour_sensor_e, colour_sensor_f, 1)\n',
      ].join('\n'),
    );
    for (const once of [
      `${LINE_NAMES.searchMm} = ${LINE_SEARCH_DEFAULT_MM}  #`,
      `${LINE_NAMES.lineUpSpeed} = ${LINE_UP_SPEED_DEFAULT_DEG_S}  #`,
      `${LINE_NAMES.lineUpGain} = ${LINE_UP_GAIN_DEFAULT}  #`,
      'line_threshold = 50\n',
      `def ${LINE_NAMES.lineError}(`,
      `def ${LINE_NAMES.lineUp}(`,
    ]) {
      expect(program.code.split(once), once).toHaveLength(2);
    }
    await expectFilesCompile(program);
  });

  it('says when it has one sensor for both sides', () => {
    const program = generateMain([lineUp('FORWARD', 'D', 'D')]);
    expect(program.problems.map((problem) => problem.message)).toEqual([
      'This block needs two colour sensors, one on each side: choose another port for one of them.',
    ]);
  });

  it('keeps user variables clear of the names it defines', () => {
    const program = generateTabs(
      openProgram([
        {
          name: 'main',
          variables: [
            { name: LINE_NAMES.lineUp, id: 'v-up', type: '' },
            { name: LINE_NAMES.lineUpSpeed, id: 'v-speed', type: '' },
            { name: LINE_NAMES.lineError, id: 'v-error', type: '' },
          ],
          program: [
            { type: 'variables_set', fields: { VAR: { id: 'v-up' } }, inputs: { VALUE: num(1) } },
            {
              type: 'variables_set',
              fields: { VAR: { id: 'v-speed' } },
              inputs: { VALUE: num(2) },
            },
            {
              type: 'variables_set',
              fields: { VAR: { id: 'v-error' } },
              inputs: { VALUE: num(3) },
            },
            lineUp('FORWARD', 'C', 'D'),
          ],
        },
      ]),
    );
    expect(program.code).not.toMatch(/^ {4}line_up = 1$/m);
    expect(program.code).not.toMatch(/^ {4}LINE_UP_SPEED = 2$/m);
    expect(program.code).not.toMatch(/^ {4}line_error = 3$/m);
    expect(program.code).toContain('\n    line_up(colour_sensor_c, colour_sensor_d, 1)\n');
  });

  it('keeps its helpers and constants in setup.py in a program of several files', async () => {
    const lines: State = {
      type: FUNCTION_BLOCKS.define,
      id: 'fn-square',
      x: 0,
      y: 0,
      fields: { NAME: 'square_to_line' },
      inputs: { DO: { block: chain([moveMm('FORWARD', 50), lineUp('FORWARD', 'C', 'D')]) } },
    };
    const program = generateTabs(
      openProgram([
        {
          name: 'main',
          program: [
            {
              type: FUNCTION_BLOCKS.call,
              fields: { FUNC: 'fn-square' },
              extraState: { name: 'square_to_line', inputs: [] },
            },
          ],
        },
        { name: 'lines', blocks: [lines] },
      ]),
    );
    expect(program.problems).toEqual([]);
    expect(program.files.map((each) => each.name)).toEqual(['main.py', 'lines.py', 'setup.py']);
    const setup = file(program, 'setup.py');
    for (const line of [
      'from pybricks.hubs import PrimeHub',
      'from pybricks.tools import wait',
      `${LINE_NAMES.searchMm} = ${LINE_SEARCH_DEFAULT_MM}  #`,
      `${LINE_NAMES.lineUpSpeed} = ${LINE_UP_SPEED_DEFAULT_DEG_S}  #`,
      `${LINE_NAMES.lineUpGain} = ${LINE_UP_GAIN_DEFAULT}  #`,
      'hub = PrimeHub()',
      'colour_sensor_c = ColorSensor(COLOUR_SENSOR_C_PORT)',
      'colour_sensor_d = ColorSensor(COLOUR_SENSOR_D_PORT)',
      'robot = DriveBase(left_wheel, right_wheel, WHEEL_DIAMETER_MM, AXLE_TRACK_MM)',
      'line_threshold = 50\nline_is_dark = True',
      `def ${LINE_NAMES.lineError}(sensor):`,
      `def ${LINE_NAMES.lineUp}(left_sensor, right_sensor, direction):`,
    ]) {
      expect(setup, line).toContain(line);
    }
    // The tab uses the helper from setup.py; its constants and line_error stay there.
    expect(file(program, 'lines.py')).toBe(`# Generated by MatPilot from blocks: the tab “lines”.
from setup import colour_sensor_c, colour_sensor_d, line_up, robot

# --- Functions ------------------------------------------------------------
def square_to_line():
    robot.straight(50)
    line_up(colour_sensor_c, colour_sensor_d, 1)
`);
    for (const name of ['main.py', 'lines.py']) {
      for (const kept of [LINE_NAMES.lineUpSpeed, LINE_NAMES.lineUpGain, LINE_NAMES.searchMm]) {
        expect(file(program, name), `${name}: ${kept}`).not.toContain(kept);
      }
    }
    await expectFilesCompile(program);
    // And it runs: 50 mm on, then square to the line from 10° off.
    const { result, printed } = await runOn(program, [LINE], {
      xMm: 1000,
      yMm: 400,
      headingDeg: 80,
    });
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([]);
    const end = result.frames.at(-1)!.pose;
    expect(Math.abs(offUp(end.headingDeg))).toBeLessThanOrEqual(0.5);
    for (const side of [SIDE_MM, -SIDE_MM]) {
      expect(Math.abs(sensorAt(end, AHEAD_MM, side).y - LINE_BOTTOM)).toBeLessThanOrEqual(5);
    }
  });

  it('reads back into the same blocks', () => {
    expectRoundTrip(
      openProgram([
        {
          name: 'main',
          program: [
            lineUp('FORWARD', 'C', 'D'),
            lineUp('BACKWARD', 'C', 'D'),
            lineUp('FORWARD', 'F', 'A'),
            lineUp('BACKWARD', 'E', 'B'),
          ],
        },
      ]),
    );
  });

  it('serialises its fields as the toolbox and a path hand them over', () => {
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    const state = {
      type: 'mp_line_up',
      fields: { DIRECTION: 'BACKWARD', LEFT_PORT: 'E', RIGHT_PORT: 'F' },
    };
    expect(lineUp('BACKWARD', 'E', 'F')).toEqual(state);
    const block = Blockly.serialization.blocks.append(state, workspace);
    expect(Blockly.serialization.blocks.save(block, { addCoordinates: false })).toEqual({
      ...state,
      id: block.id,
    });
    // The block's own defaults: forward, C on the left and D on the right.
    const fresh = workspace.newBlock('mp_line_up');
    expect(fresh.getFieldValue('DIRECTION')).toBe('FORWARD');
    expect([fresh.getFieldValue('LEFT_PORT'), fresh.getFieldValue('RIGHT_PORT')]).toEqual([
      'C',
      'D',
    ]);
  });

  it('says what is wrong in Python no block makes', () => {
    const program = openProgram([{ name: 'main', program: [lineUp('FORWARD', 'C', 'D')] }]);
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const problems = (line: string) =>
      readTabPython(
        program,
        MAIN_TAB_ID,
        edit.text.replace('line_up(colour_sensor_c, colour_sensor_d, 1)', line),
      ).problems.map((problem) => problem.message);
    expect(problems('line_up(colour_sensor_c, colour_sensor_d, -1)')).toEqual([]);
    expect(problems('line_up(colour_sensor_c, colour_sensor_d, 2)')).toEqual([
      'The direction is 1 (forward) or -1 (backward).',
    ]);
    expect(problems('line_up(motor_c, colour_sensor_d, 1)')[0]).toMatch(
      /the colour sensor on the left/,
    );
    expect(problems('line_up(colour_sensor_c, motor_d, 1)')[0]).toMatch(/the one on the right/);
    expect(problems('line_up(colour_sensor_c, colour_sensor_d)')[0]).toMatch(
      /line_up\(colour_sensor_c, colour_sensor_d, 1\)/,
    );
    expect(problems('line_up(colour_sensor_c, colour_sensor_d, direction=1)')).not.toEqual([]);
  });
});

describe('lining up on a line on a mat', () => {
  it.each([60, 75, 90, 105])(
    'ends square to the line from a start facing %i°',
    async (headingDeg) => {
      const { result, printed } = await runOn(generateMain([lineUp('FORWARD', 'C', 'D')]), [LINE], {
        xMm: 1000,
        yMm: 400,
        headingDeg,
      });
      expect(result.end).toEqual({ reason: 'finished' });
      expect(printed).toEqual([]);
      expect(result.events.some((event) => event.kind === 'sound')).toBe(false);
      const end = result.frames.at(-1)!.pose;
      // Square to the line, facing up the mat.
      expect(Math.abs(offUp(end.headingDeg))).toBeLessThanOrEqual(0.5);
      // Both sensors on the line's near edge (y 600), so the axle is 60 mm before it.
      for (const side of [SIDE_MM, -SIDE_MM]) {
        expect(Math.abs(sensorAt(end, AHEAD_MM, side).y - LINE_BOTTOM)).toBeLessThanOrEqual(5);
      }
      expect(Math.abs(end.yMm - (LINE_BOTTOM - AHEAD_MM))).toBeLessThanOrEqual(5);
      // Slowly, but in a few seconds.
      expect(result.timeMs).toBeGreaterThan(1500);
      expect(result.timeMs).toBeLessThan(4000);
    },
  );

  it.each([75, 105])('lines up going backward from a start facing %i°', async (headingDeg) => {
    // Past the line, facing up: the sensors come back down to its far edge (y 620).
    const { result, printed } = await runOn(generateMain([lineUp('BACKWARD', 'C', 'D')]), [LINE], {
      xMm: 1000,
      yMm: 760,
      headingDeg,
    });
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([]);
    const end = result.frames.at(-1)!.pose;
    expect(Math.abs(offUp(end.headingDeg))).toBeLessThanOrEqual(0.5);
    for (const side of [SIDE_MM, -SIDE_MM]) {
      expect(Math.abs(sensorAt(end, AHEAD_MM, side).y - LINE_TOP)).toBeLessThanOrEqual(5);
    }
  });

  it('with no line, stops after LINE_SEARCH_MM, says so and beeps', async () => {
    // Along the mat's long side, so the whole search stays on the picture. Both wheels creep at
    // LINE_UP_SPEED, so the search takes about 20 s.
    const { result, printed } = await runOn(
      generateMain([lineUp('FORWARD', 'C', 'D')]),
      [],
      { xMm: 200, yMm: 500, headingDeg: 0 },
      40_000,
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([
      `No line for both sensors within ${LINE_SEARCH_DEFAULT_MM} mm: stopped.`,
    ]);
    expect(result.events.some((event) => event.kind === 'sound')).toBe(true);
    const end = result.frames.at(-1)!.pose;
    expect(end.xMm - 200).toBeGreaterThanOrEqual(LINE_SEARCH_DEFAULT_MM - 10);
    expect(end.xMm - 200).toBeLessThanOrEqual(LINE_SEARCH_DEFAULT_MM + 10);
    // Straight on: both wheels ran at the same speed.
    expect(Math.abs(end.yMm - 500)).toBeLessThanOrEqual(1);
  });
});
