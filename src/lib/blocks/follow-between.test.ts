/**
 * "follow the line between … and … for … mm" and "… until both see a crossing line" (ADR 0021,
 * amendment of 2026-11-30): their Python, in one file and in a program of several files, read
 * back into blocks, and run on a mat with a line between two colour sensors.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { loadWorkspace, registerBlocks } from './register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { testPicture } from '../mats/test-picture';
import {
  FOLLOW_SPEED_DEFAULT_MM_S,
  LINE_NAMES,
  LINE_SEARCH_DEFAULT_MM,
} from '../robots/line-program';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimInput, SimResult } from '../sim/runner';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

const between = (left: string, right: string, mm: number): State => ({
  type: 'mp_follow_between',
  fields: { LEFT_PORT: left, RIGHT_PORT: right },
  inputs: { MM: num(mm) },
});

const betweenUntil = (left: string, right: string): State => ({
  type: 'mp_follow_between_until',
  fields: { LEFT_PORT: left, RIGHT_PORT: right },
});

const follow = (port: string, mm: number): State => ({
  type: 'mp_follow_line',
  fields: { PORT: port, EDGE: 'LEFT' },
  inputs: { MM: num(mm) },
});

const setLine = (onLine: number, onMat: number): State => ({
  type: 'mp_line_set',
  inputs: { ON_LINE: num(onLine), ON_MAT: num(onMat) },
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

// --- A mat at 1 px/mm with a line along x -----------------------------------------------------

/** RGB 20: the sensor reads about 8 % on it, and 100 % on the white mat. */
const BLACK = [20, 20, 20] as const;
const MAT_W = 2000;
const MAT_H = 1000;
/** The line: 20 mm wide, from y 500 to y 520, right across the mat; its middle is y 510. */
const LINE_BOTTOM = 500;
const LINE_WIDTH = 20;
const LINE_MIDDLE = LINE_BOTTOM + LINE_WIDTH / 2;
/** A strip across the way at x 1000 to 1020, for "… until both see a crossing line". */
const CROSSING_X = 1000;

type Rect = { x: number; y: number; w: number; h: number; rgb: readonly number[] };

const line = (rgb: readonly number[]): Rect => ({
  x: 0,
  y: LINE_BOTTOM,
  w: MAT_W,
  h: LINE_WIDTH,
  rgb,
});
const crossing = (rgb: readonly number[]): Rect => ({
  x: CROSSING_X,
  y: 0,
  w: LINE_WIDTH,
  h: MAT_H,
  rgb,
});

const mat = (rects: readonly Rect[]): SimInput['mat'] => ({
  widthMm: MAT_W,
  heightMm: MAT_H,
  pixels: testPicture(MAT_W, MAT_H, rects),
  objects: [],
});

/**
 * Two colour sensors looking down, 60 mm ahead of the wheels, 32 mm apart centre to centre
 * (about 1.5 times the line's width): C 16 mm to the left, D 16 mm to the right.
 */
const AHEAD_MM = 60;
const SIDE_MM = 16;
const SENSORS: SimInput['sensors'] = [
  { type: 'color', port: 'C', xMm: AHEAD_MM, yMm: SIDE_MM, facing: 'down' },
  { type: 'color', port: 'D', xMm: AHEAD_MM, yMm: -SIDE_MM, facing: 'down' },
];

/** Off the line's middle, a little to the left, and turned 3° further left. */
const START = { xMm: 300, yMm: 516, headingDeg: 3 };

/** Where a sensor at (ahead, left) on the robot is on the mat, for a pose. */
function sensorAt(pose: { xMm: number; yMm: number; headingDeg: number }, ahead: number, left = 0) {
  const a = (pose.headingDeg * Math.PI) / 180;
  return {
    x: pose.xMm + ahead * Math.cos(a) - left * Math.sin(a),
    y: pose.yMm + ahead * Math.sin(a) + left * Math.cos(a),
  };
}

/** The heading's difference from +x, -180 to 180 degrees. */
const offX = (headingDeg: number) => ((((headingDeg + 180) % 360) + 360) % 360) - 180;

async function runAlong(
  program: GeneratedProgram,
  rects: readonly Rect[],
): Promise<{ result: SimResult; printed: string[] }> {
  const result = await runFilesOnTestMat(program.files, {
    mat: mat(rects),
    sensors: SENSORS,
    start: START,
  });
  return {
    result,
    printed: result.events.filter((event) => event.kind === 'print').map((event) => event.text),
  };
}

/** How far the point between the sensors strays from the line's middle after the first 100 mm. */
function worstAfter100(result: SimResult): number {
  const settled = result.frames.filter((frame) => frame.pose.xMm - START.xMm > 100);
  expect(settled.length).toBeGreaterThan(0);
  return Math.max(
    ...settled.map((frame) => Math.abs(sensorAt(frame.pose, AHEAD_MM).y - LINE_MIDDLE)),
  );
}

/** The run of set_line, follow_between(…, 300) and follow_between_until(…) ends at the crossing. */
function expectStoppedAtCrossing(result: SimResult, printed: string[]) {
  expect(result.end).toEqual({ reason: 'finished' });
  expect(printed).toEqual([]);
  expect(result.events.some((event) => event.kind === 'sound')).toBe(false);
  // The line in the middle within 4 mm once it has settled.
  expect(worstAfter100(result)).toBeLessThanOrEqual(4);
  const end = result.frames.at(-1)!.pose;
  // Both sensors on the crossing strip: the axle about 60 mm before it, at x ≈ 942.
  for (const side of [SIDE_MM, -SIDE_MM]) {
    const sensor = sensorAt(end, AHEAD_MM, side);
    expect(sensor.x).toBeGreaterThanOrEqual(CROSSING_X);
    expect(sensor.x).toBeLessThanOrEqual(CROSSING_X + LINE_WIDTH);
  }
  expect(Math.abs(end.xMm - 942)).toBeLessThanOrEqual(5);
  // Facing along the line (about 0.3° on this run).
  expect(Math.abs(offX(end.headingDeg))).toBeLessThanOrEqual(1);
}

beforeAll(() => registerBlocks());

beforeEach(() => {
  // The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

describe('“follow the line between …”', () => {
  it('makes the helpers’ Python, with the follower and the search in Config', async () => {
    const program = generateMain([between('C', 'D', 300), betweenUntil('C', 'D')]);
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
FOLLOW_SPEED_MM_S = 150  # how fast the robot follows a line, mm/s
FOLLOW_GAIN = FOLLOW_SPEED_MM_S / 100  # how hard it steers back to the line's edge
BETWEEN_GAIN = FOLLOW_SPEED_MM_S / 200  # how hard it steers to keep the line between the sensors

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


def steer_between(left_sensor, right_sensor):
    # One step: steer so both sensors read alike, which keeps the line between them.
    error = line_error(left_sensor) - line_error(right_sensor)
    robot.drive(FOLLOW_SPEED_MM_S, BETWEEN_GAIN * error)
    wait(10)


def follow_between(left_sensor, right_sensor, mm):
    # Follows the line between the two sensors for mm millimetres.
    start = robot.distance()
    while abs(robot.distance() - start) < mm:
        steer_between(left_sensor, right_sensor)
    robot.brake()


def sees_line(sensor):
    # Over the line: darker than halfway between the line and the mat (lighter, for a light line).
    if line_is_dark:
        return sensor.reflection() < line_threshold
    return sensor.reflection() > line_threshold


def follow_between_until(left_sensor, right_sensor):
    # Follows the line between the two sensors until both see a line together: a crossing.
    start = robot.distance()
    away = not (sees_line(left_sensor) and sees_line(right_sensor))
    while not (away and sees_line(left_sensor) and sees_line(right_sensor)):
        if not (sees_line(left_sensor) and sees_line(right_sensor)):
            away = True
        if abs(robot.distance() - start) > LINE_SEARCH_MM:
            robot.brake()
            print('No crossing line within', LINE_SEARCH_MM, 'mm: stopped.')
            hub.speaker.beep(300, 300)
            return False
        steer_between(left_sensor, right_sensor)
    robot.brake()
    return True

# --- Main -----------------------------------------------------------------
try:
    follow_between(colour_sensor_c, colour_sensor_d, 300)
    follow_between_until(colour_sensor_c, colour_sensor_d)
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

  it('for so many mm needs no search and no hub', async () => {
    const program = generateMain([between('E', 'F', 450)]);
    expect(program.problems).toEqual([]);
    expect(program.code).not.toContain(LINE_NAMES.searchMm);
    expect(program.code).not.toContain('PrimeHub');
    expect(program.code).not.toContain(`def ${LINE_NAMES.seesLine}`);
    expect(program.code).not.toContain(`def ${LINE_NAMES.betweenUntil}`);
    expect(program.code).toContain(`${LINE_NAMES.followSpeed} = ${FOLLOW_SPEED_DEFAULT_MM_S}  #`);
    expect(program.code).toContain(
      `${LINE_NAMES.betweenGain} = ${LINE_NAMES.followSpeed} / 200  #`,
    );
    expect(program.code).toContain('\n    follow_between(colour_sensor_e, colour_sensor_f, 450)\n');
    await expectFilesCompile(program);
  });

  it('puts its Config lines and helpers in once, beside the one-sensor follower', async () => {
    const program = generateMain([
      follow('E', 100),
      between('C', 'D', 300),
      betweenUntil('C', 'D'),
      between('C', 'D', 200),
      betweenUntil('C', 'D'),
    ]);
    expect(program.problems).toEqual([]);
    for (const once of [
      `${LINE_NAMES.searchMm} = ${LINE_SEARCH_DEFAULT_MM}  #`,
      `${LINE_NAMES.followSpeed} = ${FOLLOW_SPEED_DEFAULT_MM_S}  #`,
      `${LINE_NAMES.followGain} = `,
      `${LINE_NAMES.betweenGain} = `,
      'line_threshold = 50\n',
      `def ${LINE_NAMES.lineError}(`,
      `def ${LINE_NAMES.steerBetween}(`,
      `def ${LINE_NAMES.between}(`,
      `def ${LINE_NAMES.seesLine}(`,
      `def ${LINE_NAMES.betweenUntil}(`,
      `def ${LINE_NAMES.steer}(`,
    ]) {
      expect(program.code.split(once), once).toHaveLength(2);
    }
    // BETWEEN_GAIN is worked out from FOLLOW_SPEED_MM_S, so it comes after it.
    expect(program.code.indexOf(`${LINE_NAMES.betweenGain} = `)).toBeGreaterThan(
      program.code.indexOf(`${LINE_NAMES.followSpeed} = `),
    );
    await expectFilesCompile(program);
  });

  it('says when it has one sensor for both sides', () => {
    const program = generateMain([between('D', 'D', 300), betweenUntil('C', 'C')]);
    const message =
      'This block needs two colour sensors, one on each side of the line: choose another port for one of them.';
    expect(program.problems.map((problem) => problem.message)).toEqual([message, message]);
  });

  it('keeps user variables clear of the names it defines', () => {
    const program = generateTabs(
      openProgram([
        {
          name: 'main',
          variables: [
            { name: LINE_NAMES.between, id: 'v-between', type: '' },
            { name: LINE_NAMES.betweenGain, id: 'v-gain', type: '' },
            { name: LINE_NAMES.steerBetween, id: 'v-steer', type: '' },
          ],
          program: [
            {
              type: 'variables_set',
              fields: { VAR: { id: 'v-between' } },
              inputs: { VALUE: num(1) },
            },
            { type: 'variables_set', fields: { VAR: { id: 'v-gain' } }, inputs: { VALUE: num(2) } },
            {
              type: 'variables_set',
              fields: { VAR: { id: 'v-steer' } },
              inputs: { VALUE: num(3) },
            },
            between('C', 'D', 300),
          ],
        },
      ]),
    );
    expect(program.code).not.toMatch(/^ {4}follow_between = 1$/m);
    expect(program.code).not.toMatch(/^ {4}BETWEEN_GAIN = 2$/m);
    expect(program.code).not.toMatch(/^ {4}steer_between = 3$/m);
    expect(program.code).toContain('\n    follow_between(colour_sensor_c, colour_sensor_d, 300)\n');
  });

  it('keeps its helpers and constants in setup.py in a program of several files', async () => {
    const lines: State = {
      type: FUNCTION_BLOCKS.define,
      id: 'fn-along',
      x: 0,
      y: 0,
      fields: { NAME: 'along' },
      inputs: {
        DO: {
          block: chain([setLine(8, 100), between('C', 'D', 300), betweenUntil('C', 'D')]),
        },
      },
    };
    const program = generateTabs(
      openProgram([
        {
          name: 'main',
          program: [
            {
              type: FUNCTION_BLOCKS.call,
              fields: { FUNC: 'fn-along' },
              extraState: { name: 'along', inputs: [] },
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
      `${LINE_NAMES.followSpeed} = ${FOLLOW_SPEED_DEFAULT_MM_S}  #`,
      `${LINE_NAMES.followGain} = ${LINE_NAMES.followSpeed} / 100  #`,
      `${LINE_NAMES.betweenGain} = ${LINE_NAMES.followSpeed} / 200  #`,
      'hub = PrimeHub()',
      'colour_sensor_c = ColorSensor(COLOUR_SENSOR_C_PORT)',
      'colour_sensor_d = ColorSensor(COLOUR_SENSOR_D_PORT)',
      'robot = DriveBase(left_wheel, right_wheel, WHEEL_DIAMETER_MM, AXLE_TRACK_MM)',
      'line_threshold = 50\nline_is_dark = True',
      'def set_line(on_line, on_mat):',
      `def ${LINE_NAMES.lineError}(sensor):`,
      `def ${LINE_NAMES.steerBetween}(left_sensor, right_sensor):`,
      `def ${LINE_NAMES.between}(left_sensor, right_sensor, mm):`,
      `def ${LINE_NAMES.seesLine}(sensor):`,
      `def ${LINE_NAMES.betweenUntil}(left_sensor, right_sensor):`,
    ]) {
      expect(setup, line).toContain(line);
    }
    // The tab uses the helpers from setup.py; the follower's constants and inner helpers stay there.
    expect(file(program, 'lines.py')).toBe(`# Generated by MatPilot from blocks: the tab “lines”.
from setup import colour_sensor_c, colour_sensor_d, follow_between, follow_between_until, set_line

# --- Functions ------------------------------------------------------------
def along():
    set_line(8, 100)
    follow_between(colour_sensor_c, colour_sensor_d, 300)
    follow_between_until(colour_sensor_c, colour_sensor_d)
`);
    for (const name of ['main.py', 'lines.py']) {
      for (const kept of [
        LINE_NAMES.searchMm,
        LINE_NAMES.followSpeed,
        LINE_NAMES.betweenGain,
        LINE_NAMES.steerBetween,
        LINE_NAMES.lineError,
      ]) {
        expect(file(program, name), `${name}: ${kept}`).not.toContain(kept);
      }
    }
    await expectFilesCompile(program);
    // And it runs as the program in one file does.
    const { result, printed } = await runAlong(program, [line(BLACK), crossing(BLACK)]);
    expectStoppedAtCrossing(result, printed);
  });

  it('reads back into the same blocks', () => {
    expectRoundTrip(
      openProgram([
        {
          name: 'main',
          program: [
            between('C', 'D', 300),
            between('F', 'A', 125.5),
            betweenUntil('C', 'D'),
            betweenUntil('E', 'B'),
          ],
        },
      ]),
    );
  });

  it('serialises its fields as the toolbox and a path hand them over', () => {
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    const forMm = {
      type: 'mp_follow_between',
      fields: { LEFT_PORT: 'E', RIGHT_PORT: 'F' },
      inputs: { MM: { shadow: { type: 'math_number', fields: { NUM: 300 } } } },
    };
    expect(between('E', 'F', 300)).toEqual(forMm);
    const until = { type: 'mp_follow_between_until', fields: { LEFT_PORT: 'E', RIGHT_PORT: 'F' } };
    expect(betweenUntil('E', 'F')).toEqual(until);
    const a = Blockly.serialization.blocks.append(forMm, workspace);
    expect(Blockly.serialization.blocks.save(a, { addCoordinates: false })).toEqual({
      ...forMm,
      id: a.id,
      inputs: {
        MM: { shadow: { type: 'math_number', id: expect.any(String), fields: { NUM: 300 } } },
      },
    });
    const b = Blockly.serialization.blocks.append(until, workspace);
    expect(Blockly.serialization.blocks.save(b, { addCoordinates: false })).toEqual({
      ...until,
      id: b.id,
    });
    // The blocks' own defaults: C on the left and D on the right.
    for (const type of ['mp_follow_between', 'mp_follow_between_until']) {
      const fresh = workspace.newBlock(type);
      expect([fresh.getFieldValue('LEFT_PORT'), fresh.getFieldValue('RIGHT_PORT')], type).toEqual([
        'C',
        'D',
      ]);
    }
  });

  it('says what is wrong in Python no block makes', () => {
    const program = openProgram([{ name: 'main', program: [between('C', 'D', 300)] }]);
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const problems = (line: string) =>
      readTabPython(
        program,
        MAIN_TAB_ID,
        edit.text.replace('follow_between(colour_sensor_c, colour_sensor_d, 300)', line),
      ).problems.map((problem) => problem.message);
    expect(problems('follow_between(colour_sensor_e, colour_sensor_f, 25)')).toEqual([]);
    expect(problems('follow_between_until(colour_sensor_c, colour_sensor_d)')).toEqual([]);
    expect(problems('follow_between(motor_c, colour_sensor_d, 300)')[0]).toMatch(
      /the colour sensor on the left of the line/,
    );
    expect(problems('follow_between(colour_sensor_c, motor_d, 300)')[0]).toMatch(
      /the one on its right/,
    );
    expect(problems('follow_between(colour_sensor_c, colour_sensor_d)')[0]).toMatch(
      /how far in mm/,
    );
    expect(problems('follow_between_until(colour_sensor_c, colour_sensor_d, 300)')[0]).toMatch(
      /follow_between_until\(colour_sensor_c, colour_sensor_d\)/,
    );
    expect(problems('follow_between_until(colour_sensor_c, motor_d)')[0]).toMatch(
      /the one on its right/,
    );
    expect(problems('follow_between(colour_sensor_c, colour_sensor_d, mm=300)')).not.toEqual([]);
  });
});

describe('following the line between two sensors on a mat', () => {
  it('holds the line in the middle for so many mm', async () => {
    const { result, printed } = await runAlong(
      generateMain([setLine(8, 100), between('C', 'D', 600)]),
      [line(BLACK)],
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([]);
    const end = result.frames.at(-1)!.pose;
    // About 600 mm on, along the line.
    expect(end.xMm - START.xMm).toBeGreaterThanOrEqual(590);
    expect(end.xMm - START.xMm).toBeLessThanOrEqual(610);
    expect(worstAfter100(result)).toBeLessThanOrEqual(4);
    expect(Math.abs(offX(end.headingDeg))).toBeLessThanOrEqual(1);
  });

  it('settles on the line’s middle, then stops where both sensors see the crossing line', async () => {
    const { result, printed } = await runAlong(
      generateMain([setLine(8, 100), between('C', 'D', 300), betweenUntil('C', 'D')]),
      [line(BLACK), crossing(BLACK)],
    );
    expectStoppedAtCrossing(result, printed);
  });

  it('follows a light line on a dark mat', async () => {
    // The whole picture dark (about 10 %), with a light line and crossing (about 90 %) on it.
    const DARK = [26, 26, 26] as const;
    const LIGHT = [230, 230, 230] as const;
    const { result, printed } = await runAlong(
      generateMain([setLine(90, 10), between('C', 'D', 300), betweenUntil('C', 'D')]),
      [{ x: 0, y: 0, w: MAT_W, h: MAT_H, rgb: DARK }, line(LIGHT), crossing(LIGHT)],
    );
    expectStoppedAtCrossing(result, printed);
  });

  it('with no crossing line, stops after LINE_SEARCH_MM, says so and beeps', async () => {
    const { result, printed } = await runAlong(
      generateMain([setLine(8, 100), betweenUntil('C', 'D')]),
      [line(BLACK)],
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([`No crossing line within ${LINE_SEARCH_DEFAULT_MM} mm: stopped.`]);
    expect(result.events.some((event) => event.kind === 'sound')).toBe(true);
    const driven = result.frames.at(-1)!.pose.xMm - START.xMm;
    expect(driven).toBeGreaterThanOrEqual(LINE_SEARCH_DEFAULT_MM - 10);
    expect(driven).toBeLessThanOrEqual(LINE_SEARCH_DEFAULT_MM + 10);
    // Still on the line's middle when it gives up.
    expect(worstAfter100(result)).toBeLessThanOrEqual(4);
  });
});
