/**
 * "motor … run … until it stalls, strength … %", "motor … is stalled" and "the robot is stuck"
 * (ADR 0020): their Python, in one file and in a program of several files, read back into blocks,
 * and run on a simulated mat with solid objects and stalls (here a drive wheel's motor; moving
 * parts are ../sim/claw.test.ts's).
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { STALL_STRENGTH_DEFAULT } from './pybricks';
import { loadWorkspace, registerBlocks } from './register';
import { MORE_MOTORS_MUTATOR, SIMPLE_BLOCK_DEFINITIONS } from './simple-definitions';
import { motorsFlyout, movementFlyout } from './simple-toolbox';
import { NO_HINTS } from './fields/hints';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import type { Solid } from '../physics/world';
import { loadRapier, runFilesOnTestMat } from '../sim/expect-runs';
import type { SimInput, SimResult } from '../sim/runner';

type State = Record<string, unknown>;
type Way = 'CLOCKWISE' | 'COUNTERCLOCKWISE';

const untilStalled = (port: string, direction: Way, strength = STALL_STRENGTH_DEFAULT): State => ({
  type: 'mp_motor_run_until_stalled',
  fields: { PORT: port, DIRECTION: direction, STRENGTH: strength },
});
const stalled = (port: string): State => ({ type: 'mp_motor_stalled', fields: { PORT: port } });
const start = (port: string, direction: Way): State => ({
  type: 'mp_motor_start',
  fields: { PORT: port, DIRECTION: direction },
});
const stop = (port: string): State => ({ type: 'mp_motor_stop_simple', fields: { PORT: port } });
const print = (value: State): State => ({ type: 'mp_print', inputs: { VALUE: { block: value } } });
const say = (text: string): State => ({
  type: 'mp_print',
  inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: text } } } },
});
const position = (port: string): State => ({ type: 'mp_motor_position', fields: { PORT: port } });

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

/** A walled mat, 1400 × 900 mm, like ../sim/physics.test.ts's. */
const MAT: SimInput['mat'] = {
  widthMm: 1400,
  heightMm: 900,
  pixels: null,
  objects: [],
  walls: true,
};

/** Runs a program on the walled mat, with solid objects and stalls unless `physics` is null. */
function run(
  program: GeneratedProgram,
  start: SimInput['start'],
  solids: readonly Solid[] | null = [],
): Promise<SimResult> {
  return runFilesOnTestMat(program.files, {
    start,
    mat: MAT,
    timeLimitMs: 8000,
    physics: solids === null ? null : { solids },
    loadRapier,
  });
}

const printed = (result: SimResult) =>
  result.events.filter((event) => event.kind === 'print').map((event) => event.text);

beforeAll(() => registerBlocks());

beforeEach(() => {
  // The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

describe('“motor … run … until it stalls” and “motor … is stalled”', () => {
  it('make run_until_stalled() at the motor’s speed, holding, and stalled()', async () => {
    const program = generateMain([
      untilStalled('C', 'CLOCKWISE'),
      untilStalled('C', 'COUNTERCLOCKWISE', 25),
      print(stalled('C')),
    ]);
    expect(program.problems).toEqual([]);
    expect(program.code).toBe(`# Generated by MatPilot from blocks.
from pybricks.parameters import Port, Stop
from pybricks.pupdevices import Motor

# --- Config ---------------------------------------------------------------
MOTOR_C_PORT = Port.C

# --- Setup ----------------------------------------------------------------
motor_c = Motor(MOTOR_C_PORT)
motor_c_speed = motor_c.control.limits()[0] * 50 // 100

# --- Main -----------------------------------------------------------------
try:
    motor_c.run_until_stalled(motor_c_speed, then=Stop.HOLD, duty_limit=${STALL_STRENGTH_DEFAULT})
    motor_c.run_until_stalled(-motor_c_speed, then=Stop.HOLD, duty_limit=25)
    print(motor_c.stalled())
finally:
    motor_c.stop()
`);
    // Only motor C: the hub check looks for nothing else.
    expect(program.hardware.map((use) => `${use.port} ${use.device}`)).toEqual(['C Motor']);
    await expectFilesCompile(program);
  });

  it('turn at the speed “set motor … speed” gives', () => {
    const program = generateMain([
      {
        type: 'mp_motor_set_speed',
        fields: { PORT: 'E' },
        inputs: { SPEED: { shadow: { type: 'mp_percent', fields: { PERCENT: 30 } } } },
      },
      untilStalled('E', 'COUNTERCLOCKWISE', 100),
    ]);
    expect(program.problems).toEqual([]);
    expect(program.code).toContain(
      '\n    motor_e_speed = motor_e.control.limits()[0] * 30 // 100\n    motor_e.run_until_stalled(-motor_e_speed, then=Stop.HOLD, duty_limit=100)\n',
    );
  });

  it('keep the strength a whole number from 1 to 100, 40 by default', () => {
    expect(STALL_STRENGTH_DEFAULT).toBe(40);
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    const block = workspace.newBlock('mp_motor_run_until_stalled');
    expect(block.getFieldValue('STRENGTH')).toBe(STALL_STRENGTH_DEFAULT);
    for (const [typed, kept] of [
      [0, 1],
      [150, 100],
      [33.6, 34],
    ] as const) {
      block.setFieldValue(typed, 'STRENGTH');
      expect(block.getFieldValue('STRENGTH'), String(typed)).toBe(kept);
    }
    // run_until_stalled() waits, so the block has no ⊕ for more motors, as "run for" has.
    const definition = (type: string) =>
      SIMPLE_BLOCK_DEFINITIONS.find((each) => each.type === type);
    expect(definition('mp_motor_run_for')?.mutator).toBe(MORE_MOTORS_MUTATOR);
    expect(definition('mp_motor_run_until_stalled')?.mutator).toBeUndefined();
    expect(definition('mp_motor_stalled')?.mutator).toBeUndefined();
    expect(workspace.newBlock('mp_motor_stalled').outputConnection?.getCheck()).toEqual([
      'Boolean',
    ]);
  });

  it('come after the other motor blocks in Motors, on the same port', () => {
    const items = motorsFlyout({ hints: NO_HINTS, movement: ['A', 'B'] }).filter(
      (item) => item.kind === 'block',
    );
    expect(items.slice(-2)).toEqual([
      {
        kind: 'block',
        type: 'mp_motor_run_until_stalled',
        fields: { PORT: 'C', DIRECTION: 'CLOCKWISE', STRENGTH: STALL_STRENGTH_DEFAULT },
      },
      { kind: 'block', type: 'mp_motor_stalled', fields: { PORT: 'C' } },
    ]);
  });

  it('keep the speed in setup.py in a program of several files', async () => {
    const grab: State = {
      type: FUNCTION_BLOCKS.define,
      id: 'fn-grab',
      x: 0,
      y: 0,
      fields: { NAME: 'grab' },
      inputs: {
        DO: { block: chain([untilStalled('C', 'COUNTERCLOCKWISE', 30), print(stalled('C'))]) },
      },
    };
    const tabs = openProgram([
      {
        name: 'main',
        program: [
          {
            type: FUNCTION_BLOCKS.call,
            fields: { FUNC: 'fn-grab' },
            extraState: { name: 'grab', inputs: [] },
          },
        ],
      },
      { name: 'claw', blocks: [grab] },
    ]);
    const program = generateTabs(tabs);
    expect(program.problems).toEqual([]);
    expect(program.files.map((each) => each.name)).toEqual(['main.py', 'claw.py', 'setup.py']);
    expect(file(program, 'setup.py')).toContain(
      'motor_c_speed = motor_c.control.limits()[0] * 50 // 100',
    );
    expect(file(program, 'claw.py')).toContain(
      '\ndef grab():\n    motor_c.run_until_stalled(-setup.motor_c_speed, then=Stop.HOLD, duty_limit=30)\n    print(motor_c.stalled())\n',
    );
    await expectFilesCompile(program);
    expectRoundTrip(tabs);
  });

  it('read back into the same blocks', () => {
    expectRoundTrip(
      openProgram([
        {
          name: 'main',
          program: [
            untilStalled('C', 'CLOCKWISE'),
            untilStalled('D', 'COUNTERCLOCKWISE', 1),
            untilStalled('C', 'CLOCKWISE', 100),
            print(stalled('D')),
            {
              type: 'mp_wait_until',
              inputs: { CONDITION: { block: stalled('C') } },
            },
          ],
        },
      ]),
    );
  });

  it('say what is wrong in Python no block makes', () => {
    const program = openProgram([{ name: 'main', program: [untilStalled('C', 'CLOCKWISE')] }]);
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const line = 'motor_c.run_until_stalled(motor_c_speed, then=Stop.HOLD, duty_limit=40)';
    expect(edit.text).toContain(line);
    const problems = (other: string) =>
      readTabPython(program, MAIN_TAB_ID, edit.text.replace(line, other)).problems.map(
        (problem) => problem.message,
      );
    expect(problems(line)).toEqual([]);
    const shape =
      'The “until it stalls” block writes motor_c.run_until_stalled(motor_c_speed, then=Stop.HOLD, duty_limit=40), with -motor_c_speed to turn the other way.';
    expect(problems('motor_c.run_until_stalled(motor_c_speed)')).toEqual([shape]);
    expect(problems('motor_c.run_until_stalled(200, then=Stop.HOLD, duty_limit=40)')).toEqual([
      shape,
    ]);
    expect(
      problems('motor_c.run_until_stalled(motor_d_speed, then=Stop.HOLD, duty_limit=40)'),
    ).toEqual([shape]);
    expect(
      problems('motor_c.run_until_stalled(motor_c_speed, then=Stop.COAST, duty_limit=40)'),
    ).toEqual([shape]);
    expect(problems('motor_c.run_until_stalled(motor_c_speed, then=Stop.HOLD)')).toEqual([shape]);
    expect(
      problems('motor_c.run_until_stalled(motor_c_speed, then=Stop.HOLD, duty_limit=40, x=1)'),
    ).toEqual([shape]);
    for (const strength of ['0', '101', '40.5', 'strength']) {
      expect(
        problems(
          `motor_c.run_until_stalled(motor_c_speed, then=Stop.HOLD, duty_limit=${strength})`,
        ),
        strength,
      ).toEqual(['The strength, duty_limit=, is a whole number from 1 to 100.']);
    }
  });
});

describe('until it stalls, on a simulated mat with solid objects and stalls', () => {
  /** Facing up, its back (70 mm behind the wheels) 40 mm from the bottom wall. */
  const NEAR_WALL = { xMm: 600, yMm: 110, headingDeg: 90 };

  it('backs into the wall with a wheel’s motor, then the program goes on', async () => {
    // Motor A is the left wheel, mounted turned round, so ↻ drives it backward; ↺ on B, the
    // right wheel, does too.
    const program = generateMain([
      start('A', 'CLOCKWISE'),
      untilStalled('B', 'COUNTERCLOCKWISE'),
      stop('A'),
      print(position('B')),
      say('done'),
    ]);
    expect(program.problems).toEqual([]);
    const result = await run(program, NEAR_WALL);
    expect(result.end).toEqual({ reason: 'finished' });
    // 40 mm on a 56 mm wheel is 82 degrees, backward.
    const [angle, done] = printed(result);
    expect(Number(angle)).toBeGreaterThan(-95);
    expect(Number(angle)).toBeLessThan(-75);
    expect(done).toBe('done');
    // Its back is on the wall, square to it.
    const end = result.frames.at(-1)!.pose;
    expect(end.yMm).toBeCloseTo(70, 0);
    expect(end.headingDeg).toBeCloseTo(90, 1);
    expect(result.physics!.contacts.filter((c) => c.kind === 'stall').map((c) => c.what)).toEqual(
      expect.arrayContaining(['B']),
    );
  });

  it('waits until “is stalled” is true, while the robot pushes a box it cannot move', async () => {
    // A box between the robot and the right wall: pushed 60 mm, then pinned against the wall.
    const box: Solid = {
      id: 'b',
      name: 'Box',
      shape: 'box',
      xMm: 1300,
      yMm: 450,
      turnDeg: 0,
      lengthMm: 80,
      widthMm: 120,
      heightMm: 60,
      massG: 120,
      fixed: false,
    };
    const program = generateMain([
      start('A', 'COUNTERCLOCKWISE'),
      start('B', 'CLOCKWISE'),
      { type: 'mp_wait_until', inputs: { CONDITION: { block: stalled('B') } } },
      stop('A'),
      stop('B'),
      say('stalled'),
    ]);
    expect(program.problems).toEqual([]);
    expect(program.code).toContain('\n    while not motor_b.stalled():\n        wait(10)\n');
    const result = await run(program, { xMm: 1080, yMm: 450, headingDeg: 0 }, [box]);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed(result)).toEqual(['stalled']);
    const kinds = result.physics!.contacts.map((c) => `${c.kind} ${c.what}`);
    expect(kinds).toEqual(expect.arrayContaining(['push Box', 'stuck Box', 'stall B']));
    // The box is at the wall, and the robot's front against the box.
    const last = result.frames.at(-1)!;
    expect(last.objects![0]!.xMm).toBeCloseTo(1400 - 40, -0.5);
    expect(last.pose.xMm).toBeGreaterThan(1180);
    expect(last.pose.xMm).toBeLessThan(1195);
  });

  it('stops the run where nothing on the mat stops the motor', async () => {
    const claw = await run(generateMain([untilStalled('E', 'CLOCKWISE'), say('never')]), {
      xMm: 600,
      yMm: 450,
      headingDeg: 0,
    });
    expect(claw.end).toMatchObject({ reason: 'unsupported' });
    expect((claw.end as { what: string }).what).toContain('port E');
    expect(printed(claw)).toEqual([]);
    const off = await run(generateMain([untilStalled('B', 'COUNTERCLOCKWISE')]), NEAR_WALL, null);
    expect(off.end).toMatchObject({ reason: 'unsupported' });
    expect((off.end as { what: string }).what).toContain('physics off');
  });
});

describe('“the robot is stuck”', () => {
  const startBack: State = { type: 'mp_move_start', fields: { DIRECTION: 'BACKWARD' } };
  const stuck: State = { type: 'mp_move_stalled' };
  const waitStuck: State = { type: 'mp_wait_until', inputs: { CONDITION: { block: stuck } } };
  const stopMoving: State = { type: 'mp_move_stop' };

  it('makes robot.stalled(), compiles, and reads back', async () => {
    const program = generateMain([startBack, waitStuck, stopMoving, print(stuck)]);
    expect(program.problems).toEqual([]);
    expect(program.code).toContain('\n    while not robot.stalled():\n        wait(10)\n');
    expect(program.code).toContain('print(robot.stalled())');
    await expectFilesCompile(program);
    expectRoundTrip(openProgram([{ name: 'main', program: [startBack, waitStuck, stopMoving] }]));
  });

  it('comes in Movement after “square up on the wall”, with start moving backward and stop', () => {
    const items = movementFlyout({ hints: NO_HINTS, movement: null });
    const types = items.flatMap((item) => ('type' in item ? [item.type] : []));
    const wall = types.indexOf('mp_square_wall');
    expect(types.indexOf('mp_move_stalled')).toBeGreaterThan(wall);
    const stack = items.find(
      (item) =>
        'type' in item &&
        item.type === 'mp_move_start' &&
        JSON.stringify(item).includes('mp_move_stalled'),
    );
    expect(JSON.stringify(stack)).toContain('mp_move_stop');
  });

  it.each([90, 80])(
    'backs up until the wall stops the robot, from a start facing %i°',
    async (headingDeg) => {
      // Its back 110 mm from the bottom wall: further than “square up on the wall” would push.
      const program = generateMain([startBack, waitStuck, stopMoving, say('at the wall')]);
      const result = await run(program, { xMm: 600, yMm: 180, headingDeg });
      expect(result.end).toEqual({ reason: 'finished' });
      expect(printed(result)).toEqual(['at the wall']);
      const end = result.frames.at(-1)!.pose;
      // The back (70 mm behind the wheels) on the wall, the wall having turned the robot flat.
      expect(end.yMm).toBeCloseTo(70, 0);
      expect(end.headingDeg).toBeCloseTo(90, 0);
      // Stuck 0.2 s after the wall stops the wheels, not much later.
      const stalls = result.physics!.contacts.filter((c) => c.kind === 'stall');
      expect(stalls.map((c) => c.what)).toEqual(expect.arrayContaining(['A', 'B']));
      expect(result.timeMs - Math.max(...stalls.map((c) => c.t))).toBeLessThan(800);
    },
  );

  it('is never true with physics off: the robot drives on to the time limit', async () => {
    const program = generateMain([startBack, waitStuck, stopMoving, say('never')]);
    const result = await run(program, { xMm: 600, yMm: 180, headingDeg: 90 }, null);
    expect(printed(result)).toEqual([]);
    expect(result.end).not.toEqual({ reason: 'finished' });
  });
});
