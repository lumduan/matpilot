/**
 * "when ⟨something is true⟩" (ADR 0025, D1 C, step 15c): its Python beside the program, the
 * problems and warnings it gives, and runs on a mat with red stripes, where it counts each stripe
 * once and stops when the program does.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { WHEN_BLOCK as LEARN_WHEN_BLOCK, programShape } from '../learn/program';
import { testPicture } from '../mats/test-picture';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimInput, SimResult } from '../sim/runner';
import { WHEN_BLOCK } from './events';
import { generateTabs, type GeneratedProgram } from './generator';
import { loadWorkspace, registerBlocks } from './register';
import { TASKS_BLOCK } from './tasks';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });
const text = (value: string) => ({ shadow: { type: 'text', fields: { TEXT: value } } });

function chain(blocks: State[]): State | undefined {
  return blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

interface When {
  readonly condition?: State;
  readonly blocks: State[];
}

const opened: Blockly.Workspace[] = [];

/** A program: blocks under "when the program starts", "when" blocks, and other tabs' blocks. */
function program(
  start: State[],
  whens: When[],
  options: { variables?: State[]; tabs?: { name: string; blocks: State[] }[] } = {},
): ProgramTab[] {
  const specs = [{ name: 'main', blocks: [] as State[] }, ...(options.tabs ?? [])];
  const tabs: ProgramTab[] = specs.map((spec, index) => {
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    return { id: index === 0 ? MAIN_TAB_ID : `tab-${spec.name}`, name: spec.name, workspace };
  });
  for (const tab of tabs) linkTab(tab.workspace, () => tabs, null);
  const body = chain(start);
  loadWorkspace(tabs[0]!.workspace, {
    variables: options.variables ?? [],
    blocks: {
      languageVersion: 0,
      blocks: [
        { type: 'mp_program', x: 0, y: 0, ...(body ? { next: { block: body } } : {}) },
        ...whens.map((when, index) => whenState(when, 300 + index * 300)),
      ],
    },
  });
  for (const [index, spec] of specs.entries()) {
    if (index === 0) continue;
    Blockly.serialization.workspaces.load(
      { blocks: { languageVersion: 0, blocks: spec.blocks } },
      tabs[index]!.workspace,
    );
  }
  return tabs;
}

function whenState(when: When, y: number): State {
  const next = chain(when.blocks);
  return {
    type: WHEN_BLOCK,
    x: 0,
    y,
    ...(when.condition ? { inputs: { CONDITION: { block: when.condition } } } : {}),
    ...(next ? { next: { block: next } } : {}),
  };
}

/** The Main section of main.py. */
const mainSection = (made: GeneratedProgram) =>
  made.files[0]!.code.slice(made.files[0]!.code.indexOf('# --- Main'));

async function expectCompiles(made: GeneratedProgram) {
  for (const file of made.files) {
    const outcome = await compilePython(file.code);
    expect(
      outcome.ok,
      outcome.ok ? '' : `${outcome.error.message} (line ${outcome.error.line})\n${file.code}`,
    ).toBe(true);
  }
}

const RED_IS = { type: 'mp_sensor_color_is', fields: { PORT: 'C', COLOR: 'RED' } };
const BEEP = { type: 'mp_sound_beep' };
const say = (words: string): State => ({ type: 'mp_print', inputs: { VALUE: text(words) } });
const move = (mm: number): State => ({
  type: 'mp_move',
  fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});
const waitSeconds = (seconds: number): State => ({
  type: 'mp_wait_seconds',
  inputs: { SECONDS: num(seconds) },
});
const COUNT = [{ name: 'count', id: 'v-count', type: '' }];
const countUp: State = {
  type: 'math_change',
  fields: { VAR: { id: 'v-count' } },
  inputs: { DELTA: num(1) },
};

beforeAll(() => registerBlocks());

beforeEach(() => {
  // The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const workspace of opened.splice(0)) workspace.dispose();
});

describe('“when” in Python', () => {
  it('is a function beside main(), run until the program ends', async () => {
    const made = generateTabs(program([move(200)], [{ condition: RED_IS, blocks: [BEEP] }]));
    expect(made.problems).toEqual([]);
    expect(made.runsTasks).toBe(true);
    expect(mainSection(made))
      .toBe(`# --- Main -----------------------------------------------------------------
async def main():
    await robot.straight(200)


async def when_1():
    while True:
        while not await colour_sensor_c.color() == Color.RED:
            await wait(10)
        await hub.speaker.beep()
        while await colour_sensor_c.color() == Color.RED:
            await wait(10)


try:
    run_task(multitask(main(), when_1(), race=True))
finally:
    robot.stop()
    left_wheel.stop()
    right_wheel.stop()
`);
    expect(made.code).toContain('from pybricks.tools import multitask, run_task, wait\n');
    await expectCompiles(made);
  });

  it('leaves a program without one exactly as it was (D2)', () => {
    const made = generateTabs(program([move(200)], []));
    expect(made.runsTasks).toBe(false);
    expect(made.code).not.toContain('async def');
  });

  it('numbers them in order, says global for the variables they change, and compiles', async () => {
    const made = generateTabs(
      program(
        [waitSeconds(1)],
        [
          { condition: RED_IS, blocks: [countUp] },
          {
            condition: { type: 'mp_hub_button', fields: { BUTTON: 'LEFT' } },
            blocks: [say('left')],
          },
        ],
        { variables: COUNT },
      ),
    );
    expect(made.problems).toEqual([]);
    const main = mainSection(made);
    expect(main).toContain(`async def when_1():
    global count
    while True:
        while not await colour_sensor_c.color() == Color.RED:
            await wait(10)
        count += 1
`);
    // The hub's buttons are read at once: nothing to await.
    expect(main).toContain(`async def when_2():
    while True:
        while not Button.LEFT in hub.buttons.pressed():
            await wait(10)
        print('left')
        while Button.LEFT in hub.buttons.pressed():
            await wait(10)
`);
    expect(main).toContain('run_task(multitask(main(), when_1(), when_2(), race=True))');
    await expectCompiles(made);
  });

  it('takes a name of its own when a variable is called when_1', async () => {
    const made = generateTabs(
      program(
        [
          {
            type: 'math_change',
            fields: { VAR: { id: 'v-when' } },
            inputs: { DELTA: num(1) },
          },
        ],
        [{ condition: RED_IS, blocks: [BEEP] }],
        { variables: [{ name: 'when_1', id: 'v-when', type: '' }] },
      ),
    );
    // Blockly adds a number, as for the places of “at the same time”.
    expect(mainSection(made)).toContain('run_task(multitask(main(), when_12(), race=True))');
  });

  it('holds any block, “at the same time” too, and the controller', async () => {
    const made = generateTabs(
      program(
        [{ type: 'mp_ctrl_use', fields: { CONTROLLER: 'XBOX' } }, { type: 'mp_forever' }],
        [
          {
            condition: { type: 'mp_ctrl_pressed', fields: { BUTTON: 'A' } },
            blocks: [
              {
                type: TASKS_BLOCK,
                fields: { MODE: 'ALL' },
                extraState: { parts: 2 },
                inputs: { DO0: { block: BEEP }, DO1: { block: say('A') } },
              },
            ],
          },
        ],
      ),
    );
    expect(made.problems).toEqual([]);
    expect(mainSection(made)).toContain('while not controller_pressed(Button.A):');
    await expectCompiles(made);
  });
});

describe('what a “when” block says', () => {
  it('needs a question, and belongs in the main tab', () => {
    const made = generateTabs(
      program([move(100)], [{ blocks: [BEEP] }], {
        tabs: [{ name: 'other', blocks: [whenState({ condition: RED_IS, blocks: [BEEP] }, 0)] }],
      }),
    );
    expect(made.problems.map((problem) => problem.message)).toEqual(
      expect.arrayContaining([
        'Put a question in “when”, such as “colour sensor sees red”.',
        '“when …” blocks belong in the main tab, beside “when the program starts”.',
      ]),
    );
  });

  it('says when it has nothing under it, or the program ends before it gets a turn', () => {
    const made = generateTabs(program([], [{ condition: RED_IS, blocks: [] }]));
    expect(made.problems).toEqual([]);
    expect(made.warnings.map((warning) => warning.message)).toEqual([
      'Nothing is under this “when” block yet, so it does nothing.',
      'The program ends as soon as it starts, so the “when” blocks never get a turn. Put the blocks that run, or a “repeat forever”, under “when the program starts”.',
    ]);
  });

  it('is not a loose stack: its blocks run, and Learn counts them', () => {
    const tabs = program([move(100)], [{ condition: RED_IS, blocks: [BEEP] }]);
    expect(generateTabs(tabs).loose).toEqual([]);
    expect(LEARN_WHEN_BLOCK).toBe(WHEN_BLOCK);
    const shape = programShape(Blockly.serialization.workspaces.save(tabs[0]!.workspace));
    expect(shape.loose).toBe(0);
    // The move, and the "when" block with its question and beep.
    expect(shape.blocks.map((block) => block.type)).toEqual([
      'mp_move',
      WHEN_BLOCK,
      'mp_sensor_color_is',
      'mp_sound_beep',
    ]);
  });
});

// --- On the mat ---------------------------------------------------------------------------------

const MAT_W = 2000;
const MAT_H = 1000;
const RED_RGB = [230, 30, 40];
/** Three red stripes across the way, 40 mm wide, at x 600, 900 and 1200. */
const STRIPES = [600, 900, 1200].map((x) => ({ x, y: 0, w: 40, h: MAT_H, rgb: RED_RGB }));
const SENSORS: SimInput['sensors'] = [
  { type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' },
];

async function runAcross(made: GeneratedProgram, timeLimitMs = 30_000): Promise<SimResult> {
  return runFilesOnTestMat(made.files, {
    mat: {
      widthMm: MAT_W,
      heightMm: MAT_H,
      pixels: testPicture(MAT_W, MAT_H, STRIPES),
      objects: [],
    },
    sensors: SENSORS,
    start: { xMm: 300, yMm: 500, headingDeg: 0 },
    timeLimitMs,
  });
}

const printed = (result: SimResult) =>
  result.events.filter((event) => event.kind === 'print').map((event) => event.text);

describe('“when” on the mat', () => {
  it('runs once for each red stripe it crosses, while the robot drives', async () => {
    const made = generateTabs(
      program([move(1100), say('arrived')], [{ condition: RED_IS, blocks: [say('red')] }]),
    );
    const result = await runAcross(made);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed(result)).toEqual(['red', 'red', 'red', 'arrived']);
  });

  it('changes a variable the program waits for: stop after the second stripe', async () => {
    const made = generateTabs(
      program(
        [
          { type: 'mp_move_start', fields: { DIRECTION: 'FORWARD' } },
          {
            type: 'mp_wait_until',
            inputs: {
              CONDITION: {
                block: {
                  type: 'logic_compare',
                  fields: { OP: 'EQ' },
                  inputs: {
                    A: { block: { type: 'variables_get', fields: { VAR: { id: 'v-count' } } } },
                    B: num(2),
                  },
                },
              },
            },
          },
          { type: 'mp_move_stop' },
        ],
        [{ condition: RED_IS, blocks: [countUp] }],
        { variables: COUNT },
      ),
    );
    expect(made.problems).toEqual([]);
    const result = await runAcross(made);
    expect(result.end).toEqual({ reason: 'finished' });
    // Stopped just past the second stripe (x 900 to 940), the sensor 60 mm ahead of the wheels.
    const x = result.frames[result.frames.length - 1]!.pose.xMm;
    expect(x + 60).toBeGreaterThan(900);
    expect(x + 60).toBeLessThan(1150);
  });

  it('ends with the program, though its own blocks never end', async () => {
    const made = generateTabs(
      program(
        [waitSeconds(1), say('done')],
        [
          {
            condition: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } },
            blocks: [{ type: 'mp_forever', inputs: { DO: { block: waitSeconds(0.1) } } }],
          },
        ],
      ),
    );
    const result = await runAcross(made);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed(result)).toEqual(['done']);
    expect(result.timeMs).toBeLessThan(1500);
  });
});
