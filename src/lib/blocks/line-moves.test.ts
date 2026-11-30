/**
 * "move … until … sees …" and "set the line" (ADR 0021, step 14b): their Python, in one file and
 * in a program of several files, read back into blocks, and run on a mat with a line.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { SENSOR_COLOR_OPTIONS } from './pybricks';
import { loadWorkspace, registerBlocks } from './register';
import { LINE_TARGET_OPTIONS } from './simple-definitions';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { LINE_NAMES, LINE_SEARCH_DEFAULT_MM, LINE_TARGETS } from '../robots/line-program';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimInput, SimResult } from '../sim/runner';
import type { MatPixels } from '../sim/sensors';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

const until = (direction: 'FORWARD' | 'BACKWARD', port: string, target: string): State => ({
  type: 'mp_move_until',
  fields: { DIRECTION: direction, PORT: port, TARGET: target },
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

// --- A mat at 1 px/mm, its bottom row y 0 -----------------------------------------------------

type Rgb = readonly [number, number, number];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [20, 20, 20];
const RED: Rgb = [230, 30, 40];

/** A mat of one colour, with bands right across it from `from` up to `to` (mm). */
function matWith(
  widthMm: number,
  heightMm: number,
  background: Rgb,
  bands: readonly { from: number; to: number; rgb: Rgb }[],
): SimInput['mat'] {
  const data = new Uint8ClampedArray(widthMm * heightMm * 4);
  for (let row = 0; row < heightMm; row += 1) {
    // Row `row` from the top covers y from heightMm - row - 1 to heightMm - row.
    const y = heightMm - row - 1;
    const rgb = bands.find((band) => y >= band.from && y < band.to)?.rgb ?? background;
    for (let col = 0; col < widthMm; col += 1) {
      const i = (row * widthMm + col) * 4;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = 255;
    }
  }
  const pixels: MatPixels = { width: widthMm, height: heightMm, data };
  return { widthMm, heightMm, pixels, objects: [] };
}

/** The colour sensor on C, 60 mm ahead of the wheels, looking down. */
const SENSOR_AHEAD_MM = 60;
const SENSORS: SimInput['sensors'] = [
  { type: 'color', port: 'C', xMm: SENSOR_AHEAD_MM, yMm: 0, facing: 'down' },
];

/** Runs the program facing up (+y) from (500, `y`), and says where the sensor ended. */
async function runUp(
  program: GeneratedProgram,
  mat: SimInput['mat'],
  y: number,
): Promise<{ result: SimResult; sensorY: number; drivenMm: number; printed: string[] }> {
  const result = await runFilesOnTestMat(program.files, {
    mat,
    sensors: SENSORS,
    start: { xMm: 500, yMm: y, headingDeg: 90 },
  });
  const pose = result.frames.at(-1)!.pose;
  return {
    result,
    sensorY: pose.yMm + SENSOR_AHEAD_MM,
    drivenMm: Math.abs(pose.yMm - y),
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

describe('“move … until … sees …” and “set the line”', () => {
  it('offer the line and color()’s default colours, but not black or no colour', () => {
    expect(LINE_TARGET_OPTIONS.map(([, value]) => value)).toEqual([...LINE_TARGETS]);
    const sensorColours = SENSOR_COLOR_OPTIONS.map(([, value]) => value);
    for (const target of LINE_TARGETS.filter((each) => each !== 'LINE')) {
      expect(sensorColours, target).toContain(target);
    }
    expect(LINE_TARGET_OPTIONS[0]).toEqual(['the line', 'LINE']);
  });

  it('make the helpers’ Python, with the search in Config and the line in Setup', async () => {
    const program = generateMain([
      setLine(8, 92),
      until('FORWARD', 'C', 'LINE'),
      until('BACKWARD', 'C', 'RED'),
    ]);
    expect(program.problems).toEqual([]);
    expect(program.code).toBe(`# Generated by MatPilot from blocks.
from pybricks.hubs import PrimeHub
from pybricks.parameters import Color, Direction, Port
from pybricks.pupdevices import ColorSensor, Motor
from pybricks.robotics import DriveBase
from pybricks.tools import wait

# --- Config ---------------------------------------------------------------
COLOUR_SENSOR_C_PORT = Port.C
LEFT_WHEEL_PORT = Port.A
RIGHT_WHEEL_PORT = Port.B
WHEEL_DIAMETER_MM = 56
AXLE_TRACK_MM = 112
LINE_SEARCH_MM = 1500  # a search for the line stops after this, mm

# --- Setup ----------------------------------------------------------------
hub = PrimeHub()
colour_sensor_c = ColorSensor(COLOUR_SENSOR_C_PORT)
left_wheel = Motor(LEFT_WHEEL_PORT, positive_direction=Direction.COUNTERCLOCKWISE)
right_wheel = Motor(RIGHT_WHEEL_PORT)
robot = DriveBase(left_wheel, right_wheel, WHEEL_DIAMETER_MM, AXLE_TRACK_MM)
line_threshold = 50
line_is_dark = True

# --- Helpers --------------------------------------------------------------
def set_line(on_line, on_mat):
    # What the colour sensor reads on the line and on the mat beside it, in %.
    global line_threshold, line_is_dark
    line_threshold = (on_line + on_mat) / 2
    line_is_dark = on_line < on_mat


def sees_line(sensor):
    # Over the line: darker than halfway between the line and the mat (lighter, for a light line).
    if line_is_dark:
        return sensor.reflection() < line_threshold
    return sensor.reflection() > line_threshold


def drive_until_line(sensor, direction):
    # Drives straight (direction 1 forward, -1 backward) until the sensor sees the line.
    start = robot.distance()
    robot.drive(direction * robot.settings()[0], 0)
    while not sees_line(sensor):
        if abs(robot.distance() - start) > LINE_SEARCH_MM:
            robot.brake()
            print('Nothing found within', LINE_SEARCH_MM, 'mm: stopped.')
            hub.speaker.beep(300, 300)
            return False
        wait(5)
    robot.brake()
    return True


def drive_until_color(sensor, direction, color):
    # Drives straight (direction 1 forward, -1 backward) until the sensor sees the colour.
    start = robot.distance()
    robot.drive(direction * robot.settings()[0], 0)
    while not sensor.color() == color:
        if abs(robot.distance() - start) > LINE_SEARCH_MM:
            robot.brake()
            print('Nothing found within', LINE_SEARCH_MM, 'mm: stopped.')
            hub.speaker.beep(300, 300)
            return False
        wait(5)
    robot.brake()
    return True

# --- Main -----------------------------------------------------------------
try:
    set_line(8, 92)
    drive_until_line(colour_sensor_c, 1)
    drive_until_color(colour_sensor_c, -1, Color.RED)
finally:
    robot.stop()
    left_wheel.stop()
    right_wheel.stop()
`);
    // The colour sensor is a device of the program, so the hub check looks for it on C.
    expect(program.hardware.map((use) => `${use.port} ${use.device}`)).toEqual([
      'C ColorSensor',
      'A Motor',
      'B Motor',
    ]);
    await expectFilesCompile(program);
  });

  it('“set the line” alone needs no drive base and no search', async () => {
    const program = generateMain([setLine(15, 85)]);
    expect(program.problems).toEqual([]);
    expect(program.code).not.toContain('DriveBase');
    expect(program.code).not.toContain(LINE_NAMES.searchMm);
    expect(program.code).toContain('line_threshold = 50\nline_is_dark = True');
    expect(program.code).toContain('def set_line(on_line, on_mat):');
    expect(program.code).toContain('\nset_line(15, 85)\n');
    expect(program.hardware).toEqual([]);
    await expectFilesCompile(program);
    expect((await runFilesOnTestMat(program.files)).end).toEqual({ reason: 'finished' });
  });

  it('keep their helpers and the line in setup.py in a program of several files', async () => {
    const find: State = {
      type: FUNCTION_BLOCKS.define,
      id: 'fn-find',
      x: 0,
      y: 0,
      fields: { NAME: 'find' },
      inputs: {
        DO: {
          block: chain([
            setLine(10, 90),
            until('FORWARD', 'C', 'LINE'),
            until('FORWARD', 'C', 'RED'),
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
              fields: { FUNC: 'fn-find' },
              extraState: { name: 'find', inputs: [] },
            },
          ],
        },
        { name: 'moves', blocks: [find] },
      ]),
    );
    expect(program.problems).toEqual([]);
    expect(program.files.map((each) => each.name)).toEqual(['main.py', 'moves.py', 'setup.py']);
    const setup = file(program, 'setup.py');
    for (const line of [
      'from pybricks.tools import wait',
      `${LINE_NAMES.searchMm} = ${LINE_SEARCH_DEFAULT_MM}  #`,
      'hub = PrimeHub()',
      'line_threshold = 50\nline_is_dark = True',
      'def set_line(on_line, on_mat):\n    # What the colour sensor reads',
      '    global line_threshold, line_is_dark',
      'def sees_line(sensor):',
      'def drive_until_line(sensor, direction):',
      'def drive_until_color(sensor, direction, color):',
    ]) {
      expect(setup, line).toContain(line);
    }
    // The tab uses the helpers from setup.py; the line's numbers stay there, where set_line
    // changes them for every tab.
    expect(file(program, 'moves.py')).toBe(`# Generated by MatPilot from blocks: the tab “moves”.
from pybricks.parameters import Color

from setup import colour_sensor_c, drive_until_color, drive_until_line, set_line

# --- Functions ------------------------------------------------------------
def find():
    set_line(10, 90)
    drive_until_line(colour_sensor_c, 1)
    drive_until_color(colour_sensor_c, 1, Color.RED)
`);
    await expectFilesCompile(program);
    // And it runs: past the black line, then on to the red band.
    const mat = matWith(1000, 1000, WHITE, [
      { from: 600, to: 620, rgb: BLACK },
      { from: 700, to: 760, rgb: RED },
    ]);
    const run = await runUp(program, mat, 500);
    expect(run.result.end).toEqual({ reason: 'finished' });
    expect(run.printed).toEqual([]);
    expect(run.sensorY).toBeGreaterThanOrEqual(700);
    expect(run.sensorY).toBeLessThanOrEqual(760);
  });

  it('read back into the same blocks', () => {
    expectRoundTrip(
      openProgram([
        {
          name: 'main',
          program: [
            setLine(12, 88),
            until('BACKWARD', 'E', 'LINE'),
            until('FORWARD', 'F', 'WHITE'),
            until('BACKWARD', 'C', 'GREEN'),
          ],
        },
      ]),
    );
  });

  it('say what is wrong in Python no block makes', () => {
    const program = openProgram([{ name: 'main', program: [until('FORWARD', 'C', 'LINE')] }]);
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const problems = (line: string) =>
      readTabPython(
        program,
        MAIN_TAB_ID,
        edit.text.replace('drive_until_line(colour_sensor_c, 1)', line),
      ).problems.map((problem) => problem.message);
    expect(problems('drive_until_line(colour_sensor_c, 2)')).toEqual([
      'The direction is 1 (forward) or -1 (backward).',
    ]);
    expect(problems('drive_until_line(motor_c, 1)')[0]).toMatch(/a colour sensor by its port/);
    expect(problems('drive_until_color(colour_sensor_c, 1, Color.BLACK)')).toEqual([
      'The block looks for Color.RED, YELLOW, GREEN, BLUE or WHITE. For black, look for the line: drive_until_line(…).',
    ]);
    expect(problems('drive_until_color(colour_sensor_c, 1)')[0]).toMatch(/then the colour/);
    expect(problems('set_line(10)')[0]).toMatch(/set_line\(10, 90\)/);
  });
});

describe('on a mat with a line', () => {
  const LINE_AHEAD = matWith(1000, 1000, WHITE, [{ from: 600, to: 620, rgb: BLACK }]);

  it('stops with the sensor on the black line ahead', async () => {
    const { result, sensorY, printed } = await runUp(
      generateMain([until('FORWARD', 'C', 'LINE')]),
      LINE_AHEAD,
      500,
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([]);
    expect(sensorY).toBeGreaterThanOrEqual(600);
    expect(sensorY).toBeLessThanOrEqual(620);
  });

  it('backs up onto a line behind it', async () => {
    // The sensor starts at y 860, above the line, and comes down onto its top edge.
    const { sensorY, printed } = await runUp(
      generateMain([until('BACKWARD', 'C', 'LINE')]),
      LINE_AHEAD,
      800,
    );
    expect(printed).toEqual([]);
    expect(sensorY).toBeGreaterThanOrEqual(600);
    expect(sensorY).toBeLessThanOrEqual(620);
  });

  it('finds a light line on a dark mat after “set the line”', async () => {
    const light = matWith(1000, 1000, BLACK, [{ from: 600, to: 620, rgb: WHITE }]);
    const { sensorY, printed } = await runUp(
      generateMain([setLine(90, 10), until('FORWARD', 'C', 'LINE')]),
      light,
      500,
    );
    expect(printed).toEqual([]);
    expect(sensorY).toBeGreaterThanOrEqual(600);
    expect(sensorY).toBeLessThanOrEqual(620);
  });

  it('with no line, stops after LINE_SEARCH_MM, says so and beeps', async () => {
    const { result, drivenMm, printed } = await runUp(
      generateMain([until('FORWARD', 'C', 'LINE')]),
      matWith(1000, 2000, WHITE, []),
      200,
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed).toEqual([`Nothing found within ${LINE_SEARCH_DEFAULT_MM} mm: stopped.`]);
    expect(result.events.some((event) => event.kind === 'sound')).toBe(true);
    expect(drivenMm).toBeGreaterThanOrEqual(LINE_SEARCH_DEFAULT_MM);
    expect(drivenMm).toBeLessThanOrEqual(LINE_SEARCH_DEFAULT_MM + 10);
  });
});
