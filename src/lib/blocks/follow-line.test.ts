/**
 * "follow the line … for … mm" and "follow the line … until … sees the line" (ADR 0021, step 14d):
 * their Python, in one file and in a program of several files, read back into blocks, and run on a
 * mat with a line.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GenerateOptions, type GeneratedProgram } from './generator';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { loadWorkspace, registerBlocks } from './register';
import { LINE_EDGE_OPTIONS } from './simple-definitions';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { testPicture } from '../mats/test-picture';
import {
  FOLLOW_SPEED_DEFAULT_MM_S,
  LINE_EDGES,
  LINE_NAMES,
  LINE_SEARCH_DEFAULT_MM,
  type LineEdge,
} from '../robots/line-program';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimInput, SimResult } from '../sim/runner';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

const follow = (port: string, edge: LineEdge, mm: number): State => ({
  type: 'mp_follow_line',
  fields: { PORT: port, EDGE: edge },
  inputs: { MM: num(mm) },
});

const followUntil = (port: string, edge: LineEdge, stopPort: string): State => ({
  type: 'mp_follow_line_until',
  fields: { PORT: port, EDGE: edge, STOP_PORT: stopPort },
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
    const state = { blocks: { languageVersion: 0, blocks } };
    const workspace = program[index]!.workspace;
    if (index === 0) loadWorkspace(workspace, state);
    else Blockly.serialization.workspaces.load(state, workspace);
  }
  return program;
}

const generateMain = (blocks: State[], options: GenerateOptions = {}) =>
  generateTabs(openProgram([{ name: 'main', program: blocks }]), options);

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

const BLACK = [20, 20, 20] as const;
const MAT_W = 2400;
const MAT_H = 1000;
/** The line: 20 mm wide, from y 500 to y 520, right across the mat. */
const LINE_BOTTOM = 500;
const LINE_TOP = 520;
const LINE = { x: 0, y: LINE_BOTTOM, w: MAT_W, h: LINE_TOP - LINE_BOTTOM, rgb: BLACK };
/** A strip across the way at x 1000 to 1020, for "… until … sees the line". */
const CROSSING_X = 1000;
const CROSSING = { x: CROSSING_X, y: 0, w: 20, h: MAT_H, rgb: BLACK };

const mat = (rects: (typeof LINE)[]): SimInput['mat'] => ({
  widthMm: MAT_W,
  heightMm: MAT_H,
  pixels: testPicture(MAT_W, MAT_H, rects),
  objects: [],
});

/** The colour sensors look down, 60 mm ahead of the wheels; D is 30 mm to the right of C. */
const AHEAD_MM = 60;
const D_RIGHT_MM = 30;
const SENSORS: SimInput['sensors'] = [
  { type: 'color', port: 'C', xMm: AHEAD_MM, yMm: 0, facing: 'down' },
  { type: 'color', port: 'D', xMm: AHEAD_MM, yMm: -D_RIGHT_MM, facing: 'down' },
];

const START_X = 200;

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

/** Runs the program driving +x from (START_X, `y`). */
async function runAlong(
  program: GeneratedProgram,
  rects: (typeof LINE)[],
  y: number,
): Promise<{ result: SimResult; printed: string[] }> {
  const result = await runFilesOnTestMat(program.files, {
    mat: mat(rects),
    sensors: SENSORS,
    start: { xMm: START_X, yMm: y, headingDeg: 0 },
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

describe('“follow the line”', () => {
  it('offers the left and right edges', () => {
    expect(LINE_EDGE_OPTIONS).toEqual([
      ['left', 'LEFT'],
      ['right', 'RIGHT'],
    ]);
    expect(LINE_EDGE_OPTIONS.map(([, value]) => value)).toEqual([...LINE_EDGES]);
  });

  it('makes the helpers’ Python, with the follower and the search in Config', async () => {
    const program = generateMain([follow('C', 'LEFT', 300), followUntil('C', 'RIGHT', 'D')]);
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
def steer_on_line(sensor, edge):
    # One step: steer back to the line's edge, harder the further off it the sensor reads.
    error = sensor.reflection() - line_threshold
    if not line_is_dark:
        error = -error
    robot.drive(FOLLOW_SPEED_MM_S, edge * FOLLOW_GAIN * error)
    wait(10)


def follow_line(sensor, edge, mm):
    # Follows the line's edge (1 its left edge, -1 its right) with the sensor, for mm millimetres.
    start = robot.distance()
    while abs(robot.distance() - start) < mm:
        steer_on_line(sensor, edge)
    robot.brake()


def sees_line(sensor):
    # Over the line: darker than halfway between the line and the mat (lighter, for a light line).
    if line_is_dark:
        return sensor.reflection() < line_threshold
    return sensor.reflection() > line_threshold


def follow_line_until(sensor, edge, other):
    # Follows the line's edge until the other sensor sees a line it was not already on.
    start = robot.distance()
    away = not sees_line(other)
    while not (away and sees_line(other)):
        if not sees_line(other):
            away = True
        if abs(robot.distance() - start) > LINE_SEARCH_MM:
            robot.brake()
            print('No crossing line within', LINE_SEARCH_MM, 'mm: stopped.')
            hub.speaker.beep(300, 300)
            return False
        steer_on_line(sensor, edge)
    robot.brake()
    return True

# --- Main -----------------------------------------------------------------
try:
    follow_line(colour_sensor_c, 1, 300)
    follow_line_until(colour_sensor_c, -1, colour_sensor_d)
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
    const program = generateMain([follow('E', 'RIGHT', 450)]);
    expect(program.problems).toEqual([]);
    expect(program.code).not.toContain(LINE_NAMES.searchMm);
    expect(program.code).not.toContain('PrimeHub');
    expect(program.code).not.toContain(`def ${LINE_NAMES.seesLine}`);
    expect(program.code).toContain(`${LINE_NAMES.followSpeed} = ${FOLLOW_SPEED_DEFAULT_MM_S}  #`);
    expect(program.code).toContain('\n    follow_line(colour_sensor_e, -1, 450)\n');
    await expectFilesCompile(program);
  });

  it('says when “… until … sees the line” has one sensor for both jobs', () => {
    const program = generateMain([followUntil('D', 'LEFT', 'D')]);
    expect(program.problems.map((problem) => problem.message)).toEqual([
      'This block needs two colour sensors: choose another port for the one that looks for the crossing line.',
    ]);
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
          block: chain([
            setLine(10, 90),
            follow('C', 'RIGHT', 300),
            followUntil('C', 'RIGHT', 'D'),
          ]),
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
      'from pybricks.tools import wait',
      `${LINE_NAMES.searchMm} = ${LINE_SEARCH_DEFAULT_MM}  #`,
      `${LINE_NAMES.followSpeed} = ${FOLLOW_SPEED_DEFAULT_MM_S}  #`,
      `${LINE_NAMES.followGain} = ${LINE_NAMES.followSpeed} / 100  #`,
      'hub = PrimeHub()',
      'line_threshold = 50\nline_is_dark = True',
      'def set_line(on_line, on_mat):',
      'def steer_on_line(sensor, edge):',
      'def follow_line(sensor, edge, mm):',
      'def sees_line(sensor):',
      'def follow_line_until(sensor, edge, other):',
    ]) {
      expect(setup, line).toContain(line);
    }
    // The tab uses the helpers from setup.py; the follower's constants stay there.
    expect(file(program, 'lines.py')).toBe(`# Generated by MatPilot from blocks: the tab “lines”.
from setup import colour_sensor_c, colour_sensor_d, follow_line, follow_line_until, set_line

# --- Functions ------------------------------------------------------------
def along():
    set_line(10, 90)
    follow_line(colour_sensor_c, -1, 300)
    follow_line_until(colour_sensor_c, -1, colour_sensor_d)
`);
    await expectFilesCompile(program);
    // And it runs: 300 mm along the line's right edge, then on until D reaches the crossing.
    const { result, printed } = await runAlong(program, [LINE, CROSSING], 515);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([]);
    const d = sensorAt(result.frames.at(-1)!.pose, AHEAD_MM, -D_RIGHT_MM);
    expect(d.x).toBeGreaterThanOrEqual(CROSSING_X);
    expect(d.x).toBeLessThanOrEqual(CROSSING_X + 20);
  });

  it('reads back into the same blocks', () => {
    expectRoundTrip(
      openProgram([
        {
          name: 'main',
          program: [
            follow('C', 'LEFT', 300),
            follow('F', 'RIGHT', 125.5),
            followUntil('E', 'LEFT', 'A'),
            followUntil('C', 'RIGHT', 'D'),
          ],
        },
      ]),
    );
  });

  it('says what is wrong in Python no block makes', () => {
    const program = openProgram([{ name: 'main', program: [follow('C', 'LEFT', 300)] }]);
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const problems = (line: string) =>
      readTabPython(
        program,
        MAIN_TAB_ID,
        edit.text.replace('follow_line(colour_sensor_c, 1, 300)', line),
      ).problems.map((problem) => problem.message);
    expect(problems('follow_line(colour_sensor_c, 2, 300)')).toEqual([
      'The edge is 1 (the line’s left edge) or -1 (its right edge).',
    ]);
    expect(problems('follow_line(motor_c, 1, 300)')[0]).toMatch(/a colour sensor by its port/);
    expect(problems('follow_line(colour_sensor_c, 1)')[0]).toMatch(/how far in mm/);
    expect(problems('follow_line_until(colour_sensor_c, 1, motor_d)')[0]).toMatch(
      /the colour sensor that looks for the crossing line/,
    );
    expect(problems('follow_line_until(colour_sensor_c, -1)')[0]).toMatch(/follow_line_until\(/);
  });
});

describe('following a line on a mat', () => {
  // Driving +x, the line's right edge is its bottom (y 500) and its left edge its top (y 520).
  const EDGE_Y: Readonly<Record<LineEdge, number>> = { RIGHT: LINE_BOTTOM, LEFT: LINE_TOP };

  it.each([
    ['RIGHT', 515],
    ['LEFT', 505],
  ] as const)('holds the sensor on the %s edge of a straight line', async (edge, startY) => {
    const { result, printed } = await runAlong(
      generateMain([follow('C', edge, 600)]),
      [LINE],
      startY,
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([]);
    const end = result.frames.at(-1)!.pose;
    // About 600 mm on, along the line.
    expect(end.xMm - START_X).toBeGreaterThanOrEqual(590);
    expect(end.xMm - START_X).toBeLessThanOrEqual(610);
    // After the first 100 mm, the sensor stays on the edge.
    const settled = result.frames.filter((frame) => frame.pose.xMm - START_X > 100);
    expect(settled.length).toBeGreaterThan(0);
    const worst = Math.max(
      ...settled.map((frame) => Math.abs(sensorAt(frame.pose, AHEAD_MM).y - EDGE_Y[edge])),
    );
    expect(worst).toBeLessThanOrEqual(5);
    // And it ends facing along the line.
    expect(Math.abs(offX(end.headingDeg))).toBeLessThanOrEqual(3);
  });

  it.each([false, true])(
    'stops when the second sensor reaches a line across the way (with run_task: %s)',
    async (runTask) => {
      // With run_task (ADR 0025), the helpers await their sensor reads and waits.
      const program = generateMain([followUntil('C', 'RIGHT', 'D')], { runTask });
      expect(program.files[0]!.code.includes('async def follow_line_until')).toBe(runTask);
      const { result, printed } = await runAlong(program, [LINE, CROSSING], 515);
      expect(result.end).toEqual({ reason: 'finished' });
      expect(printed).toEqual([]);
      expect(result.events.some((event) => event.kind === 'sound')).toBe(false);
      const end = result.frames.at(-1)!.pose;
      const d = sensorAt(end, AHEAD_MM, -D_RIGHT_MM);
      expect(d.x).toBeGreaterThanOrEqual(CROSSING_X);
      expect(d.x).toBeLessThanOrEqual(CROSSING_X + 20);
      // Still on the line's edge when it stops.
      expect(Math.abs(sensorAt(end, AHEAD_MM).y - LINE_BOTTOM)).toBeLessThanOrEqual(5);
    },
  );

  it('with no crossing line, stops after LINE_SEARCH_MM, says so and beeps', async () => {
    const { result, printed } = await runAlong(
      generateMain([followUntil('C', 'RIGHT', 'D')]),
      [LINE],
      515,
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([`No crossing line within ${LINE_SEARCH_DEFAULT_MM} mm: stopped.`]);
    expect(result.events.some((event) => event.kind === 'sound')).toBe(true);
    const driven = result.frames.at(-1)!.pose.xMm - START_X;
    expect(driven).toBeGreaterThanOrEqual(LINE_SEARCH_DEFAULT_MM - 10);
    expect(driven).toBeLessThanOrEqual(LINE_SEARCH_DEFAULT_MM + 10);
  });
});
