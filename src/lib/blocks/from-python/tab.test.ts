import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { NO_HINTS } from '../fields/hints';
import { FUNCTION_BLOCKS } from '../functions';
import { generateTabs } from '../generator';
import { DEVICES, type DeviceType, type PortName } from '../pybricks';
import { motorsState } from '../more-motors';
import { loadWorkspace, registerBlocks } from '../register';
import { LIST_VARIABLE_TYPE } from '../names';
import { SHARED_BLOCKS, SHARED_VARIABLE_TYPE } from '../shared';
import {
  CONTROL_CONTENTS,
  LIGHT_CONTENTS,
  OPERATOR_CONTENTS,
  SOUND_CONTENTS,
  conditionsFlyout,
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  sensorsFlyout,
} from '../simple-toolbox';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../tabs';
import { TASKS_BLOCK } from '../tasks';
import { WHEN_BLOCK } from '../events';
import {
  inputFlyout,
  outputFlyout,
  staticToolboxBlocks,
  type FlyoutItem,
  type ToolboxState,
} from '../toolbox';
import { editableRanges, programNames, pythonForEditing, readTabPython } from './tab';
import { wordFor, wordsAfter } from './vocabulary';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });
const lightPlace = (value: number) => ({
  shadow: { type: 'mp_light_place', fields: { PLACE: String(value) } },
});

function chain(blocks: State[]): State | undefined {
  return blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

const DEVICE_LIST: { type: DeviceType; id: string; name: string; port: PortName }[] = [
  { type: 'Motor', id: 'd-arm', name: 'arm', port: 'C' },
  { type: 'ColorSensor', id: 'd-eye', name: 'eye', port: 'D' },
  { type: 'UltrasonicSensor', id: 'd-sonar', name: 'sonar', port: 'E' },
  { type: 'ForceSensor', id: 'd-button', name: 'button', port: 'F' },
];

const TOOLBOX_STATE: ToolboxState = {
  devices: DEVICE_LIST.map((device) => ({
    type: device.type,
    variableId: device.id,
    name: device.name,
    port: device.port,
  })),
  variableNames: {
    Motor: ['arm'],
    ColorSensor: ['eye'],
    UltrasonicSensor: ['sonar'],
    ForceSensor: ['button'],
  },
  hasSetupBlock: true,
};

const SETUP: State = {
  type: 'mp_setup',
  x: 400,
  y: 0,
  inputs: {
    DEVICES: {
      block: chain(
        DEVICE_LIST.map((device) => ({
          type: DEVICES[device.type].setupBlock,
          fields: { VAR: { id: device.id }, PORT: device.port },
        })),
      ),
    },
  },
};

const DEVICE_VARIABLES = DEVICE_LIST.map((device) => ({
  name: device.name,
  id: device.id,
  type: device.type,
}));

interface TabSpec {
  readonly name: string;
  readonly program?: State[];
  readonly blocks?: State[];
  readonly variables?: State[];
  /** Main without the "set up" block and its devices. */
  readonly bare?: boolean;
}

const opened: Blockly.Workspace[] = [];

function openProgram(specs: TabSpec[]): ProgramTab[] {
  const program: ProgramTab[] = [];
  for (const [index, spec] of specs.entries()) {
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    program.push({
      id: index === 0 ? MAIN_TAB_ID : `tab-${spec.name}`,
      name: spec.name,
      workspace,
    });
    linkTab(workspace, () => program, null);
  }
  for (const [index, spec] of specs.entries()) {
    const body = chain(spec.program ?? []);
    const blocks = [
      ...(index === 0
        ? [
            { type: 'mp_program', x: 0, y: 0, ...(body ? { next: { block: body } } : {}) },
            ...(spec.bare ? [] : [SETUP]),
          ]
        : []),
      ...(spec.blocks ?? []),
    ];
    const state = {
      blocks: { languageVersion: 0, blocks },
      variables: [...DEVICE_VARIABLES, ...(spec.variables ?? [])],
    };
    if (index === 0) loadWorkspace(program[index]!.workspace, state);
    else Blockly.serialization.workspaces.load(state, program[index]!.workspace);
  }
  return program;
}

const files = (program: ProgramTab[]) =>
  Object.fromEntries(generateTabs(program).files.map((file) => [file.name, file.code]));

/** Reads every tab's Python back into blocks, then checks the program makes the same Python. */
function expectRoundTrip(program: ProgramTab[]) {
  const before = files(program);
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
  expect(files(program)).toEqual(before);
}

/** The problems of reading `text` as the given tab. */
function problemsOf(program: ProgramTab[], tabId: string, text: string) {
  return readTabPython(program, tabId, text).problems.map(
    (problem) => `${text.slice(problem.from, problem.to)} | ${problem.message}`,
  );
}

/** The main tab's file with its Main section's body replaced by `body` (indented). */
function withMain(program: ProgramTab[], body: string): string {
  const edit = pythonForEditing(program, MAIN_TAB_ID);
  const [range] = edit.editable.slice(-1);
  const indent = edit.text.slice(range!.from - 5, range!.from) === 'try:\n' ? '    ' : '';
  const lines = body
    .split('\n')
    .map((line) => (line ? `${indent}${line}` : line))
    .join('\n');
  return `${edit.text.slice(0, range!.from)}${lines}\n${edit.text.slice(range!.to)}`;
}

const inIf = (block: State): State => ({
  type: 'controls_if',
  inputs: {
    IF0: { block: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } },
    DO0: { block },
  },
});

/** Statement blocks from a flyout; value blocks are printed. */
function asStatements(items: readonly FlyoutItem[]): State[] {
  const out: State[] = [];
  for (const item of items) {
    if (item.kind !== 'block') continue;
    const { kind: _kind, ...state } = item;
    void _kind;
    const type = String(state.type);
    // A "when" block starts a stack of its own: the test below puts every block under one.
    if (
      ['mp_setup', 'mp_program', WHEN_BLOCK, FUNCTION_BLOCKS.define, FUNCTION_BLOCKS.call].includes(
        type,
      ) ||
      type.startsWith('mp_setup_')
    ) {
      continue;
    }
    const block = Blockly.Blocks[type] as { init?: () => void } | undefined;
    if (!block) continue;
    const probe = new Blockly.Workspace();
    const made = probe.newBlock(type);
    const output = made.outputConnection !== null;
    const last = !output && made.nextConnection === null;
    probe.dispose();
    if (output) out.push({ type: 'mp_print', inputs: { VALUE: { block: state } } });
    // "break out of loop" belongs in a loop.
    else if (type === 'controls_flow_statements') {
      out.push({ type: 'controls_repeat_ext', inputs: { TIMES: num(2), DO: { block: state } } });
    }
    // A block nothing follows (repeat forever, stop) goes inside an "if" so the list goes on.
    else if (last) out.push(inIf(state));
    else out.push(state);
  }
  return out;
}

beforeAll(() => registerBlocks());

afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

/** A "when" block with this question and these blocks under it, at (0, y). */
const whenHat = (condition: State | null, blocks: State[], y = 600): State => {
  const next = chain(blocks);
  return {
    type: WHEN_BLOCK,
    x: 0,
    y,
    ...(condition ? { inputs: { CONDITION: { block: condition } } } : {}),
    ...(next ? { next: { block: next } } : {}),
  };
};
const HUB_LEFT: State = { type: 'mp_hub_button', fields: { BUTTON: 'LEFT' } };

describe('Python back to blocks', () => {
  it('reads every character of a text back, control characters too', async () => {
    // The compiler's loader reads the .wasm from disk only when fetch is absent.
    vi.stubGlobal('fetch', undefined);
    // Every control character, a character of each length, both quotes and a backslash.
    const controls = [...Array(32).keys(), 127].map((code) => String.fromCharCode(code)).join('|');
    const texts = [controls, '\r', '\n', 'a\r\nb', '\\r \\n \\', `it's "all" \\'\r`, 'é ไทย 🚀'];
    for (const text of texts) {
      const print = {
        type: 'mp_print',
        inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: text } } } },
      };
      const program = openProgram([{ name: 'main', program: [print] }]);
      const [file] = generateTabs(program).files;
      expect(file!.code).not.toMatch(/[^\P{Cc}\n]/u);
      expect((await compilePython(file!.code, { sourceName: 'main.py' })).ok, text).toBe(true);
      const read = readTabPython(program, MAIN_TAB_ID, pythonForEditing(program, MAIN_TAB_ID).text);
      expect(read.problems).toEqual([]);
      expect(JSON.stringify(read.state)).toContain(`"TEXT":${JSON.stringify(text)}`);
      expectRoundTrip(program);
    }
  });

  it('reads every toolbox block back to the same Python', () => {
    const NO_HUB = { hints: NO_HINTS, movement: null };
    const groups: FlyoutItem[][] = [
      outputFlyout(TOOLBOX_STATE),
      inputFlyout(TOOLBOX_STATE),
      movementFlyout(NO_HUB),
      motorsFlyout(NO_HUB),
      sensorsFlyout(NO_HUB),
      conditionsFlyout(NO_HUB),
      controllerFlyout(NO_HUB),
      [...LIGHT_CONTENTS],
      [...SOUND_CONTENTS],
      [...CONTROL_CONTENTS],
      [...OPERATOR_CONTENTS],
      staticToolboxBlocks(),
    ];
    for (const group of groups) {
      const program = openProgram([{ name: 'main', program: asStatements(group) }]);
      expectRoundTrip(program);
    }
  });

  it('reads every toolbox block back in a program that runs with run_task (ADR 0025)', () => {
    const NO_HUB = { hints: NO_HINTS, movement: null };
    const groups: FlyoutItem[][] = [
      outputFlyout(TOOLBOX_STATE),
      inputFlyout(TOOLBOX_STATE),
      movementFlyout(NO_HUB),
      motorsFlyout(NO_HUB),
      sensorsFlyout(NO_HUB),
      conditionsFlyout(NO_HUB),
      controllerFlyout(NO_HUB),
      [...LIGHT_CONTENTS],
      [...SOUND_CONTENTS],
      [...CONTROL_CONTENTS],
      [...OPERATOR_CONTENTS],
      staticToolboxBlocks(),
    ];
    for (const group of groups) {
      for (const mode of ['ALL', 'RACE']) {
        const program = openProgram([
          {
            name: 'main',
            program: [
              {
                type: TASKS_BLOCK,
                fields: { MODE: mode },
                extraState: { parts: 2 },
                inputs: {
                  DO0: { block: chain(asStatements(group)) },
                  DO1: { block: { type: 'mp_wait_seconds', inputs: { SECONDS: num(1) } } },
                },
              },
            ],
          },
        ]);
        expect(generateTabs(program).runsTasks).toBe(true);
        expectRoundTrip(program);
      }
    }
  });

  it('reads every toolbox block back under a “when” block (ADR 0025, D1 C)', () => {
    const NO_HUB = { hints: NO_HINTS, movement: null };
    const groups: FlyoutItem[][] = [
      outputFlyout(TOOLBOX_STATE),
      inputFlyout(TOOLBOX_STATE),
      movementFlyout(NO_HUB),
      motorsFlyout(NO_HUB),
      sensorsFlyout(NO_HUB),
      conditionsFlyout(NO_HUB),
      controllerFlyout(NO_HUB),
      [...LIGHT_CONTENTS],
      [...SOUND_CONTENTS],
      [...CONTROL_CONTENTS],
      [...OPERATOR_CONTENTS],
      staticToolboxBlocks(),
    ];
    for (const group of groups) {
      const program = openProgram([
        {
          name: 'main',
          program: [{ type: 'mp_forever' }],
          blocks: [whenHat(HUB_LEFT, asStatements(group))],
        },
      ]);
      expect(generateTabs(program).runsTasks).toBe(true);
      expectRoundTrip(program);
    }
  });

  it('reads the toolbox’s ready-made “when” blocks back, each with its question', () => {
    const NO_HUB = { hints: NO_HINTS, movement: null };
    const hats = [
      ...conditionsFlyout(NO_HUB),
      ...controllerFlyout(NO_HUB),
      ...CONTROL_CONTENTS,
      ...staticToolboxBlocks(),
    ].filter((item) => item.kind === 'block' && item.type === WHEN_BLOCK);
    expect(hats.length).toBeGreaterThanOrEqual(5);
    const program = openProgram([
      {
        name: 'main',
        program: [{ type: 'mp_forever' }],
        blocks: hats.map((item, index) => {
          const { kind: _kind, ...state } = item;
          void _kind;
          return { ...state, x: 0, y: 600 + index * 200 };
        }),
      },
    ]);
    expectRoundTrip(program);
  });
});

describe('Python back to “when” blocks (ADR 0025, D1 C)', () => {
  const BEEP: State = { type: 'mp_sound_beep' };

  function whenProgram(): ProgramTab[] {
    return openProgram([
      {
        name: 'main',
        program: [{ type: 'mp_wait_seconds', inputs: { SECONDS: num(5) } }],
        blocks: [whenHat(HUB_LEFT, [BEEP], 700)],
      },
    ]);
  }

  function readBack(program: ProgramTab[], text: string) {
    const read = readTabPython(program, MAIN_TAB_ID, text);
    expect(read.problems).toEqual([]);
    Blockly.Events.disable();
    try {
      Blockly.serialization.workspaces.load(read.state!, program[0]!.workspace);
    } finally {
      Blockly.Events.enable();
    }
    return read;
  }

  it('lets the “when” functions be edited, and reads a changed question and blocks', () => {
    const program = whenProgram();
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const range = edit.editable[edit.editable.length - 1]!;
    expect(edit.text.slice(range.from, range.to)).toContain('async def when_1():');
    const text = edit.text
      .replaceAll('Button.LEFT in hub.buttons.pressed()', 'Button.RIGHT in hub.buttons.pressed()')
      .replace('        await hub.speaker.beep()\n', '        print("right")\n');
    const read = readBack(program, text);
    expect(read.unplaced).toEqual([]);
    const hat = program[0]!.workspace.getBlocksByType(WHEN_BLOCK, false)[0]!;
    // Where it was.
    expect(hat.getRelativeToSurfaceXY().y).toBe(700);
    const code = generateTabs(program).code;
    expect(code).toContain(`async def when_1():
    while True:
        while not Button.RIGHT in hub.buttons.pressed():
            await wait(10)
        print('right')
        while Button.RIGHT in hub.buttons.pressed():
            await wait(10)
`);
  });

  it('makes a “when” block from a new function, and removes one whose function is gone', () => {
    const program = whenProgram();
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const added = edit.text.replace(
      '\n\ntry:\n',
      `

async def when_2():
    while True:
        while not Button.RIGHT in hub.buttons.pressed():
            await wait(10)
        print("right")
        while Button.RIGHT in hub.buttons.pressed():
            await wait(10)


try:
`,
    );
    const read = readBack(program, added);
    expect(read.unplaced).toHaveLength(1);
    expect(program[0]!.workspace.getBlocksByType(WHEN_BLOCK, false)).toHaveLength(2);
    expect(generateTabs(program).code).toContain(
      'run_task(multitask(main(), when_1(), when_2(), race=True))',
    );

    // The new block has no place yet, so it is first: when_1. Delete the other one's function.
    const again = pythonForEditing(program, MAIN_TAB_ID).text;
    const start = again.indexOf('async def when_2():');
    const end = again.indexOf('\n\n\ntry:') + 3;
    expect(again.slice(start, end)).toContain('Button.LEFT');
    readBack(program, again.slice(0, start) + again.slice(end));
    expect(program[0]!.workspace.getBlocksByType(WHEN_BLOCK, false)).toHaveLength(1);
    expect(generateTabs(program).code).toContain('Button.RIGHT in hub.buttons.pressed()');
  });

  it('says what is wrong with a “when” function of another shape', () => {
    const program = whenProgram();
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const broken = edit.text.replace(
      '        while Button.LEFT in hub.buttons.pressed():\n            await wait(10)\n',
      '',
    );
    expect(problemsOf(program, MAIN_TAB_ID, broken).join('\n')).toContain(
      'A “when” block is async def when_1(): with while True: in it',
    );
    const other = edit.text.replace(
      '        while Button.LEFT in hub.buttons.pressed():\n',
      '        while Button.RIGHT in hub.buttons.pressed():\n',
    );
    expect(problemsOf(program, MAIN_TAB_ID, other)).toEqual([
      'Button.RIGHT in hub.buttons.pressed() | The last loop of a “when” block waits while its question is still true: while Button.LEFT in hub.buttons.pressed():',
    ]);
  });
});

const txt = (value: string) => ({ shadow: { type: 'text', fields: { TEXT: value } } });
const get = (id: string) => ({ block: { type: 'variables_get', fields: { VAR: { id } } } });
const turn = (value: number) => ({ shadow: { type: 'mp_turn_angle', fields: { ANGLE: value } } });
const percent = (value: number) => ({ shadow: { type: 'mp_percent', fields: { PERCENT: value } } });
const COUNT = [{ name: 'count', id: 'v-count', type: '' }];
const LAPS = [{ name: 'laps', id: 's-laps', type: SHARED_VARIABLE_TYPE }];

const square = (name = 'square'): State => ({
  type: FUNCTION_BLOCKS.define,
  id: `def-${name}`,
  x: 0,
  y: 300,
  fields: { NAME: name, [`INPUT_${name}-side`]: 'side' },
  extraState: { inputs: [{ id: `${name}-side`, name: 'side' }] },
  inputs: {
    DO: {
      block: chain([
        {
          type: 'controls_repeat_ext',
          inputs: {
            TIMES: num(4),
            DO: {
              block: chain([
                {
                  type: 'mp_move',
                  fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
                  inputs: {
                    AMOUNT: {
                      ...num(0),
                      block: {
                        type: FUNCTION_BLOCKS.input,
                        extraState: { input: `${name}-side`, name: 'side' },
                      },
                    },
                  },
                },
                { type: 'mp_move_turn', inputs: { ANGLE: turn(90) } },
              ]),
            },
          },
        },
        {
          type: SHARED_BLOCKS.change,
          fields: { VAR: { id: 's-laps' } },
          inputs: { DELTA: num(1) },
        },
      ]),
    },
  },
});

const callSquare = (side: number, name = 'square'): State => ({
  type: FUNCTION_BLOCKS.call,
  fields: { FUNC: `def-${name}` },
  extraState: { name, inputs: [{ id: `${name}-side`, name: 'side' }] },
  inputs: { [`ARG_${name}-side`]: num(side) },
});

describe('Python back to blocks: shapes the generator varies', () => {
  it('keeps directions, units, signs and expressions', () => {
    const amount = (value: State) => ({ ...num(1), block: value });
    const sum = {
      type: 'math_arithmetic',
      fields: { OP: 'ADD' },
      inputs: { A: get('v-count'), B: num(1) },
    };
    const statements: State[] = [];
    for (const direction of ['FORWARD', 'BACKWARD']) {
      for (const unit of ['ROTATIONS', 'MM', 'SECONDS']) {
        statements.push({
          type: 'mp_move',
          fields: { DIRECTION: direction, UNIT: unit },
          inputs: { AMOUNT: num(2.5) },
        });
        statements.push({
          type: 'mp_move',
          fields: { DIRECTION: direction, UNIT: unit },
          inputs: { AMOUNT: amount(sum) },
        });
      }
      statements.push({ type: 'mp_move_start', fields: { DIRECTION: direction } });
    }
    for (const direction of ['CLOCKWISE', 'COUNTERCLOCKWISE']) {
      for (const unit of ['ROTATIONS', 'DEGREES', 'SECONDS']) {
        statements.push({
          type: 'mp_motor_run_for',
          fields: { PORT: 'C', DIRECTION: direction, UNIT: unit },
          inputs: { AMOUNT: num(3) },
        });
        statements.push({
          type: 'mp_motor_run_for',
          fields: { PORT: 'C', DIRECTION: direction, UNIT: unit },
          inputs: { AMOUNT: amount(sum) },
        });
      }
      statements.push({ type: 'mp_motor_start', fields: { PORT: 'D', DIRECTION: direction } });
    }
    statements.push(
      { type: 'mp_motor_set_speed', fields: { PORT: 'C' }, inputs: { SPEED: percent(75) } },
      {
        type: 'mp_motor_set_speed',
        fields: { PORT: 'D' },
        inputs: { SPEED: { ...percent(10), block: sum } },
      },
      { type: 'mp_wait_seconds', inputs: { SECONDS: amount(sum) } },
      { type: 'mp_wait', inputs: { TIME: amount(sum) } },
      { type: 'mp_sound_note', fields: { NOTE: '440' }, inputs: { SECONDS: num(0.25) } },
      { type: 'mp_hub_beep', inputs: { FREQUENCY: num(1000), DURATION: num(50) } },
      {
        type: 'mp_light_pixel',
        inputs: { COLUMN: lightPlace(2), ROW: lightPlace(5), BRIGHTNESS: num(40) },
      },
      {
        type: 'mp_light_pixel',
        inputs: {
          COLUMN: { ...lightPlace(3), block: sum },
          ROW: { ...lightPlace(3), block: { type: 'math_number', fields: { NUM: 7 } } },
          BRIGHTNESS: num(40),
        },
      },
      {
        type: 'mp_move_start_steering',
        inputs: { STEERING: { shadow: { type: 'mp_steering', fields: { STEERING: -40 } } } },
      },
      { type: 'mp_move_turn', inputs: { ANGLE: { ...turn(90), block: sum } } },
      { type: 'mp_hub_display_text', inputs: { TEXT: { ...txt('x'), block: sum } } },
      { type: 'math_change', fields: { VAR: { id: 'v-count' } }, inputs: { DELTA: num(-2) } },
      {
        type: 'controls_if',
        extraState: { elseIfCount: 2, hasElse: true },
        inputs: {
          IF0: {
            block: {
              type: 'logic_compare',
              fields: { OP: 'GTE' },
              inputs: { A: get('v-count'), B: num(3) },
            },
          },
          DO0: { block: { type: 'mp_print', inputs: { VALUE: txt('big') } } },
          IF1: {
            block: {
              type: 'logic_negate',
              inputs: { BOOL: { block: { type: 'mp_sensor_pressed', fields: { PORT: 'F' } } } },
            },
          },
          IF2: {
            block: {
              type: 'mp_sensor_closer',
              fields: { PORT: 'E' },
              inputs: { DISTANCE: num(80) },
            },
          },
          DO2: { block: { type: 'controls_flow_statements', fields: { FLOW: 'BREAK' } } },
          ELSE: {
            block: {
              type: 'mp_plot',
              fields: { LABEL: 'count' },
              inputs: { VALUE: get('v-count') },
            },
          },
        },
      },
    );
    const texts: State[] = [0, 1, 2, 3].map((items): State => ({
      type: 'mp_print',
      inputs: {
        VALUE: {
          block: {
            type: 'text_join',
            extraState: { itemCount: items },
            inputs: Object.fromEntries(
              [txt('a'), get('v-count'), num(3)].slice(0, items).map((value, index) => [
                `ADD${index}`,
                {
                  block:
                    (value as { shadow?: State; block?: State }).shadow ??
                    (value as { block: State }).block,
                },
              ]),
            ),
          },
        },
      },
    }));
    for (const op of ['ROUND', 'ROUNDUP', 'ROUNDDOWN']) {
      texts.push({
        type: 'mp_print',
        inputs: {
          VALUE: {
            block: { type: 'math_round', fields: { OP: op }, inputs: { NUM: get('v-count') } },
          },
        },
      });
    }
    for (const op of ['ADD', 'MINUS', 'MULTIPLY', 'DIVIDE', 'POWER']) {
      texts.push({
        type: 'mp_print',
        inputs: {
          VALUE: {
            block: {
              type: 'math_arithmetic',
              fields: { OP: op },
              inputs: { A: { block: sum }, B: num(-2) },
            },
          },
        },
      });
    }
    const program = openProgram([
      {
        name: 'main',
        variables: COUNT,
        program: [
          {
            type: 'controls_repeat_ext',
            inputs: { TIMES: get('v-count'), DO: { block: chain([...statements, ...texts]) } },
          },
        ],
      },
    ]);
    expectRoundTrip(program);
  });

  it('reads the controller blocks: several motors, a stick, the buttons, the styles', () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          { type: 'mp_ctrl_use', fields: { CONTROLLER: 'XBOX' } },
          {
            type: 'mp_forever',
            inputs: {
              DO: {
                block: chain([
                  ...['ONE_STICK', 'TANK', 'RACING'].map((style) => ({
                    type: 'mp_ctrl_drive',
                    fields: { STYLE: style },
                  })),
                  { type: 'mp_ctrl_motor', fields: { SOURCE: 'A_B', MOTORS: 'C+D-' } },
                  { type: 'mp_ctrl_motor', fields: { SOURCE: 'RIGHT_Y', MOTORS: 'E-' } },
                  { type: 'mp_ctrl_motor', fields: { SOURCE: 'TRIGGERS', MOTORS: 'F+' } },
                  ...['SHORT', 'LONG', 'TWICE'].map((kind) => ({
                    type: 'mp_ctrl_rumble',
                    fields: { KIND: kind },
                  })),
                  {
                    type: 'controls_if',
                    inputs: {
                      IF0: {
                        block: {
                          type: 'logic_operation',
                          fields: { OP: 'OR' },
                          inputs: {
                            A: { block: { type: 'mp_ctrl_pressed', fields: { BUTTON: 'X' } } },
                            B: { block: { type: 'mp_ctrl_clicked', fields: { BUTTON: 'UP' } } },
                          },
                        },
                      },
                      DO0: {
                        block: {
                          type: 'mp_print',
                          inputs: {
                            VALUE: { block: { type: 'mp_ctrl_value', fields: { VALUE: 'RT' } } },
                          },
                        },
                      },
                    },
                  },
                ]),
              },
            },
          },
        ],
      },
    ]);
    expectRoundTrip(program);
    // "use the controller" makes no Python of its own; it stays first in the program.
    expect(program[0]!.workspace.getBlocksByType('mp_ctrl_use', false)).toHaveLength(1);
  });

  it('reads functions in tabs, calls between tabs, and shared variables (several files)', () => {
    const program = openProgram([
      {
        name: 'main',
        variables: [...COUNT, ...LAPS],
        program: [
          { type: SHARED_BLOCKS.set, fields: { VAR: { id: 's-laps' } }, inputs: { VALUE: num(0) } },
          callSquare(200),
          {
            type: 'mp_print',
            inputs: {
              VALUE: { block: { type: SHARED_BLOCKS.get, fields: { VAR: { id: 's-laps' } } } },
            },
          },
          { type: 'mp_motor_set_speed', fields: { PORT: 'D' }, inputs: { SPEED: percent(30) } },
        ],
        blocks: [
          {
            type: FUNCTION_BLOCKS.define,
            id: 'def-hello',
            x: 0,
            y: 600,
            fields: { NAME: 'hello' },
            inputs: {
              DO: {
                block: {
                  type: 'variables_set',
                  fields: { VAR: { id: 'v-count' } },
                  inputs: { VALUE: num(5) },
                },
              },
            },
          },
        ],
      },
      { name: 'shapes', variables: LAPS, blocks: [square()] },
    ]);
    expect(generateTabs(program).files.map((file) => file.name)).toEqual([
      'main.py',
      'shapes.py',
      'setup.py',
    ]);
    expectRoundTrip(program);
    // The define block kept its id, so main's call still finds it.
    expect(program[1]!.workspace.getBlockById('def-square')).not.toBeNull();
  });

  it('reads shared variables and functions in a program of one file', () => {
    const program = openProgram([
      {
        name: 'main',
        variables: [...COUNT, ...LAPS],
        program: [
          callSquare(150),
          { type: 'mp_motor_set_speed', fields: { PORT: 'C' }, inputs: { SPEED: percent(30) } },
        ],
        blocks: [square()],
      },
    ]);
    expect(generateTabs(program).files).toHaveLength(1);
    expectRoundTrip(program);
  });

  it('keeps the kind of block the tab used when two make the same Python', () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          { type: 'mp_hub_light_on', fields: { COLOR: 'BLUE' } },
          { type: 'mp_wait', inputs: { TIME: num(1500) } },
          {
            type: 'mp_motor_run_for',
            fields: { PORT: 'C', DIRECTION: 'CLOCKWISE', UNIT: 'DEGREES' },
            inputs: { AMOUNT: num(720) },
          },
        ],
      },
    ]);
    expectRoundTrip(program);
    const types = program[0]!.workspace.getAllBlocks(true).map((block) => block.type);
    expect(types).toContain('mp_hub_light_on');
    expect(types).toContain('mp_wait');
    expect(types).not.toContain('mp_light_button');
    const run = program[0]!.workspace.getBlocksByType('mp_motor_run_for', false)[0]!;
    expect(run.getFieldValue('UNIT')).toBe('DEGREES');
  });
});

describe('Python back to blocks: motor blocks with ⊕ motors', () => {
  /** A motor block with more motors: `'C+D-'` is motor C ↻, then D ↺, in that order. */
  const motors = (type: string, list: string, extra: State = {}): State => {
    const made = motorsState(
      type,
      (list.match(/[A-F][+-]/g) ?? []).map((m) => ({
        port: m[0] as PortName,
        reverse: m[1] === '-',
      })),
      type !== 'mp_motor_stop_simple',
    );
    return {
      ...made,
      ...extra,
      fields: { ...made.fields, ...((extra.fields as State | undefined) ?? {}) },
    };
  };
  const runFor = (list: string, UNIT: string, amount: State) =>
    motors('mp_motor_run_for', list, { fields: { UNIT }, inputs: { AMOUNT: amount } });
  const added = (program: ProgramTab[], type: string) =>
    program[0]!.workspace
      .getBlocksByType(type, false)
      .map((block) =>
        [block.getFieldValue('PORT'), block.getFieldValue('PORT1'), block.getFieldValue('PORT2')]
          .filter(Boolean)
          .join(''),
      );

  it('reads each block with ⊕ motors back as one block, with its motors, unit and amount', () => {
    const random = {
      ...num(1),
      block: { type: 'math_random_int', inputs: { FROM: num(1), TO: num(3) } },
    };
    const sum = {
      ...num(1),
      block: {
        type: 'math_arithmetic',
        fields: { OP: 'ADD' },
        inputs: { A: num(2), B: num(1) },
      },
    };
    const program = openProgram([
      {
        name: 'main',
        bare: true,
        program: [
          runFor('C+D-', 'ROTATIONS', num(2)),
          runFor('E-C+', 'SECONDS', num(1.5)),
          runFor('D+E+F-', 'DEGREES', num(720)),
          runFor('C-D+', 'ROTATIONS', random),
          runFor('C+E-', 'ROTATIONS', sum),
          motors('mp_motor_start', 'C-D+'),
          motors('mp_motor_stop_simple', 'C+D+'),
        ],
      },
    ]);
    expectRoundTrip(program);
    expect(added(program, 'mp_motor_run_for')).toEqual(['CD', 'EC', 'DEF', 'CD', 'CE']);
    const read = program[0]!.workspace.getBlocksByType('mp_motor_run_for', false);
    expect(read.map((block) => block.getFieldValue('UNIT'))).toEqual([
      'ROTATIONS',
      'SECONDS',
      'DEGREES',
      'ROTATIONS',
      'ROTATIONS',
    ]);
    expect(read[2]!.getFieldValue('DIRECTION2')).toBe('COUNTERCLOCKWISE');
    expect(files(program)['main.py']).toContain(
      'motor_e.run_angle(motor_e_speed, -motors_amount, wait=False)',
    );
    expect(added(program, 'mp_motor_start')).toEqual(['CD']);
    expect(added(program, 'mp_motor_stop_simple')).toEqual(['CD']);
  });

  it('keeps blocks of one motor as they were: the same lines are also one block with ⊕', () => {
    const program = openProgram([
      {
        name: 'main',
        bare: true,
        program: [
          { type: 'mp_motor_start', fields: { PORT: 'C', DIRECTION: 'CLOCKWISE' } },
          { type: 'mp_motor_start', fields: { PORT: 'D', DIRECTION: 'COUNTERCLOCKWISE' } },
          { type: 'mp_motor_stop_simple', fields: { PORT: 'C' } },
          { type: 'mp_motor_stop_simple', fields: { PORT: 'D' } },
        ],
      },
    ]);
    expectRoundTrip(program);
    expect(added(program, 'mp_motor_start')).toEqual(['C', 'D']);
    expect(added(program, 'mp_motor_stop_simple')).toEqual(['C', 'D']);
  });

  it('reads motors started with wait=False, then waited for, as one “motor … run for”', () => {
    const program = openProgram([
      { name: 'main', bare: true, program: [{ type: 'mp_light_off' }] },
    ]);
    const read = readTabPython(
      program,
      MAIN_TAB_ID,
      withMain(
        program,
        [
          'motor_c.run_angle(motor_c_speed, 180, wait=False)',
          'motor_d.run_angle(motor_d_speed, -180, wait=False)',
          'wait_for_motors(motor_d, motor_c)',
        ].join('\n'),
      ),
    );
    expect(read.problems).toEqual([]);
    const text = JSON.stringify(read.state);
    expect(text).toContain(
      '"type":"mp_motor_run_for","fields":{"PORT":"C","DIRECTION":"CLOCKWISE","PORT1":"D","DIRECTION1":"COUNTERCLOCKWISE","UNIT":"DEGREES"}',
    );
    expect(text).toContain('"extraState":{"more":[{"port":"D","direction":"COUNTERCLOCKWISE"}]}');
  });

  it('says what is wrong with lines that are not a whole block with ⊕ motors', () => {
    const program = openProgram([
      { name: 'main', bare: true, program: [{ type: 'mp_light_off' }] },
    ]);
    const lines = (...body: string[]) =>
      problemsOf(program, MAIN_TAB_ID, withMain(program, body.join('\n')));
    const whole =
      'A motor block with more motors (⊕) writes one run_angle(…, wait=False) or run_time(…, wait=False) for each motor, with the same amount, then wait_for_motors(…) with the same motors.';
    // wait_for_motors names other motors than the lines start
    expect(
      lines(
        'motor_c.run_angle(motor_c_speed, 180, wait=False)',
        'motor_d.run_angle(motor_d_speed, 180, wait=False)',
        'wait_for_motors(motor_c)',
      )[0],
    ).toBe(`motor_c.run_angle(motor_c_speed, 180, wait=False) | ${whole}`);
    // different amounts
    expect(
      lines(
        'motor_c.run_angle(motor_c_speed, 180, wait=False)',
        'motor_d.run_angle(motor_d_speed, 90, wait=False)',
        'wait_for_motors(motor_c, motor_d)',
      )[0],
    ).toBe(`motor_c.run_angle(motor_c_speed, 180, wait=False) | ${whole}`);
    // no wait at the end
    expect(lines('motor_c.run_angle(motor_c_speed, 180, wait=False)')[0]).toBe(
      `motor_c.run_angle(motor_c_speed, 180, wait=False) | ${whole}`,
    );
    expect(lines('wait_for_motors(motor_c)')).toEqual([
      'wait_for_motors(motor_c) | wait_for_motors(…) ends a “motor … run for” block with more motors (⊕): it comes after one run_angle(…, wait=False) or run_time(…, wait=False) for each of its motors.',
    ]);
  });
});

const colourCase = (value: string) => ({ shadow: { type: 'mp_color', fields: { COLOR: value } } });
const light = (color: string): State => ({ type: 'mp_light_button', fields: { COLOR: color } });

describe('Python back to blocks: switch on', () => {
  const colourSwitch = (inner?: State): State => ({
    type: 'mp_switch',
    extraState: { cases: 3 },
    inputs: {
      VALUE: { block: { type: 'mp_sensor_color', fields: { PORT: 'D' } } },
      CASE0: colourCase('RED'),
      CASE1: colourCase('BLUE'),
      CASE2: colourCase('NONE'),
      DO0: { block: light('RED') },
      DO1: { block: inner ?? light('BLUE') },
      ELSE: { block: light('WHITE') },
    },
  });

  it('makes an if … elif … else on a value read once, and reads it back', () => {
    const numbers: State = {
      type: 'mp_switch',
      extraState: { cases: 2 },
      inputs: { CASE0: num(1), DO1: { block: { type: 'mp_light_button_off' } } },
    };
    const program = openProgram([
      { name: 'main', program: [colourSwitch(numbers), { ...numbers, id: 'second' }] },
    ]);
    const main = generateTabs(program).files.find((file) => file.name === 'main.py')!.code;
    expect(main).toContain(
      [
        '    switch_value = colour_sensor_d.color()',
        '    if switch_value == Color.RED:',
        '        hub.light.on(Color.RED)',
        '    elif switch_value == Color.BLUE:',
        '        switch_value = None',
        '        if switch_value == 1:',
        '            pass',
        '        elif switch_value == None:',
        '            hub.light.off()',
        '    elif switch_value == Color.NONE:',
        '        pass',
        '    else:',
        '        hub.light.on(Color.WHITE)',
      ].join('\n'),
    );
    expectRoundTrip(program);
  });

  it('keeps the case blocks and comments, and reads a switch typed in Python', () => {
    const program = openProgram([{ name: 'main', program: [{ type: 'mp_light_off' }] }]);
    const text = withMain(
      program,
      [
        '# Which line is it?',
        'switch_value = colour_sensor_d.reflection()',
        'if switch_value == 10 + 5:',
        '    hub.light.on(Color.RED)',
        'elif switch_value == "far":',
        '    hub.light.on(Color.GREEN)',
      ].join('\n'),
    );
    const read = readTabPython(program, MAIN_TAB_ID, text);
    expect(read.problems).toEqual([]);
    const json = JSON.stringify(read.state);
    expect(json).toContain('"type":"mp_switch","extraState":{"cases":2}');
    expect(json).toContain('"CASE1":{"shadow":{"type":"text","fields":{"TEXT":"far"}}}');
    expect(json).toContain('"type":"math_arithmetic"');
    expect(json).toContain('Which line is it?');
  });

  it('says what is wrong with a switch_value that is not a switch', () => {
    const program = openProgram([{ name: 'main', program: [{ type: 'mp_light_off' }] }]);
    expect(problemsOf(program, MAIN_TAB_ID, withMain(program, 'switch_value = 3'))).toEqual([
      'switch_value = 3 | switch_value is set by the “switch on” block, just before its if … elif.',
    ]);
    expect(
      problemsOf(
        program,
        MAIN_TAB_ID,
        withMain(program, 'switch_value = 3\nif switch_value > 2:\n    hub.light.off()'),
      ),
    ).toEqual([
      'switch_value = 3 | switch_value is set by the “switch on” block, just before its if … elif.',
      'switch_value | Blocks cannot use “switch_value” on its own here.',
    ]);
    expect(problemsOf(program, MAIN_TAB_ID, withMain(program, 'print(Color.ORANGE)'))).toEqual([
      'Color.ORANGE | The colour sensor blocks know Color.RED, YELLOW, GREEN, BLUE, WHITE and NONE.',
    ]);
  });
});

describe('Python back to blocks: changes', () => {
  it('changes a number, adds lines and a variable, and adds a function', () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          {
            type: 'mp_move',
            fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
            inputs: { AMOUNT: num(200) },
          },
        ],
      },
    ]);
    const text = withMain(
      program,
      [
        'robot.straight(300)',
        'speed = 3',
        'for count in range(speed):',
        '    robot.turn(90)',
        'wiggle()',
      ].join('\n'),
    ).replace(/(# --- Functions -+\n)\n/, '$1\ndef wiggle():\n    hub.light.on(Color.RED)\n');
    const read = readTabPython(program, MAIN_TAB_ID, text);
    expect(read.problems).toEqual([]);
    Blockly.serialization.workspaces.load(read.state!, program[0]!.workspace);
    expect(read.unplaced).toHaveLength(1);
    const main = generateTabs(program).code;
    expect(main).toContain(
      '    robot.straight(300)\n    speed = 3\n    for count in range(int(speed)):\n        robot.turn(90)\n    wiggle()\n',
    );
    expect(main).toContain('def wiggle():\n    hub.light.on(Color.RED)\n');
    expect(main).toContain('speed = 0');
  });

  it('marks what it cannot read, where it is, and changes nothing', () => {
    const program = openProgram([
      {
        name: 'main',
        variables: COUNT,
        program: [{ type: 'mp_print', inputs: { VALUE: txt('hi') } }],
      },
    ]);
    const check = (body: string) => problemsOf(program, MAIN_TAB_ID, withMain(program, body));
    expect(check('robot.straight(300')[0]).toMatch(/syntax error/);
    expect(check('x = [1, 2]')).toEqual([
      'x = [1, 2] | A list starts empty, and list_add(x, 90) puts a thing in it. x.clear() empties it again.',
    ]);
    expect(check('print(speed)')).toEqual([
      'speed | There is no variable called “speed”. Set it first, for example speed = 0.',
    ]);
    expect(check('dance()')).toEqual(['dance() | There is no block or function called “dance”.']);
    expect(check('robot.straigt(300)')).toEqual([
      'robot.straigt(300) | There is no block for robot.straigt(). Did you mean robot.straight()?',
    ]);
    expect(check('prnt(1)')).toEqual([
      'prnt(1) | There is no block for prnt(). Did you mean print()?',
    ]);
    expect(check('return')).toEqual([
      'return | Function blocks do not give back a value, so there is no block for return.',
    ]);
    expect(check('break')).toEqual(['break | “break” only works inside a loop.']);
    expect(check('robot = 5')).toEqual([
      'robot | “robot” is a name the program uses itself. Choose another name.',
    ]);
    expect(check('count -= count')[0]).toMatch(/change by/);
    expect(check('motor_a.run(500)')[0]).toMatch(/motor_a_speed/);
    expect(check('print("a b:", 1)')[0]).toMatch(/plot name/);
    expect(check('hub.display.icon([[0, 5, 0, 0, 0]] * 5)')[0]).toMatch(/5 rows/);
  });

  it('only takes functions in the Functions part, and checks their names', () => {
    const program = openProgram([{ name: 'main' }, { name: 'moves', blocks: [square('hop')] }]);
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    const functionsAt = edit.editable[0]!.from;
    const put = (code: string) =>
      `${edit.text.slice(0, functionsAt)}${code}\n${edit.text.slice(functionsAt)}`;
    const problems = (code: string) => problemsOf(program, MAIN_TAB_ID, put(code));
    expect(problems('x = 1')).toEqual([
      'x = 1 | Only functions (def …) go in the “Functions” part. Put this under Main.',
    ]);
    expect(problems('def hop():\n    pass')).toEqual([
      'hop | The tab “moves” already has a function “hop”.',
    ]);
    expect(problems('def moves():\n    pass')).toEqual([
      'moves | “moves” is already a name the program uses. Choose another name.',
    ]);
    expect(problems('def go(a, a):\n    pass')).toEqual(['a | Two inputs are called “a”.']);
    expect(problems('def go(a=1):\n    pass')[0]).toMatch(/without default values/);
  });
});

describe('the parts of a file that can be edited', () => {
  it('are the Functions section and, in main, the program inside try', () => {
    const program = openProgram([{ name: 'main', program: [{ type: 'mp_move_stop' }] }]);
    const edit = pythonForEditing(program, MAIN_TAB_ID);
    expect(edit.fileName).toBe('main.py');
    expect(edit.editable.map((range) => edit.text.slice(range.from, range.to))).toEqual([
      '\n\n',
      '    robot.brake()\n',
    ]);
  });

  it('is everything under Main when there is no motor, and a tab gets a Functions section', () => {
    const program = openProgram([
      { name: 'main', bare: true, program: [{ type: 'mp_print', inputs: { VALUE: txt('hi') } }] },
      { name: 'empty' },
    ]);
    const main = pythonForEditing(program, MAIN_TAB_ID);
    expect(main.editable.map((range) => main.text.slice(range.from, range.to))).toEqual([
      '\n\n',
      "print('hi')\n",
    ]);
    const tab = pythonForEditing(program, 'tab-empty');
    expect(tab.fileName).toBe('empty.py');
    expect(tab.editable.map((range) => tab.text.slice(range.from, range.to))).toEqual(['\n\n']);
    expect(editableRanges(tab.text, false)).toEqual(tab.editable);
  });
});

describe('Python back to blocks: comments', () => {
  const note = (text: string) => ({ comment: { text, pinned: false, height: 80, width: 160 } });

  it('keeps the comments of blocks, which the Python shows as # lines', () => {
    const program = openProgram([
      {
        name: 'main',
        variables: [...COUNT, ...LAPS],
        program: [
          { type: 'mp_move_stop', icons: note('stop first\nthen go on') },
          {
            type: 'controls_repeat_ext',
            icons: note('three times'),
            inputs: {
              TIMES: num(3),
              DO: {
                block: { type: 'mp_print', icons: note('inside'), inputs: { VALUE: txt('hi') } },
              },
            },
          },
          callSquare(100),
        ],
        blocks: [{ ...square(), icons: note('a square of any size') }],
      },
    ]);
    expect(generateTabs(program).code).toContain('# a square of any size\ndef square(side):');
    expectRoundTrip(program);
  });

  it('turns # lines in Python into the comments of the blocks they are about', () => {
    const program = openProgram([
      { name: 'main', bare: true, program: [{ type: 'mp_light_off' }] },
    ]);
    const text = withMain(
      program,
      [
        '# start with the light',
        'hub.light.on(Color.GREEN)  # green means go',
        'for count in range(2):',
        '    # say it twice',
        "    print('go')",
        '    # end of the loop',
        '# the last line',
        'hub.display.off()',
        '# nothing after this',
      ].join('\n'),
    ).replace(
      /(# --- Functions -+\n)\n/,
      "$1\n# says hello\ndef hello():\n    print('hello')  # once\n",
    );
    const read = readTabPython(program, MAIN_TAB_ID, text);
    expect(read.problems).toEqual([]);
    Blockly.serialization.workspaces.load(read.state!, program[0]!.workspace);
    const code = generateTabs(program).code;
    expect(code).toContain("# says hello\ndef hello():\n    # once\n    print('hello')\n");
    expect(code).toContain(
      [
        '# start with the light',
        '# green means go',
        'hub.light.on(Color.GREEN)',
        'for count in range(2):',
        '    # say it twice',
        '    # end of the loop',
        "    print('go')",
        '# the last line',
        '# nothing after this',
        'hub.display.off()',
      ].join('\n'),
    );
    const light = program[0]!.workspace.getBlocksByType('mp_light_button', false)[0]!;
    expect(light.getCommentText()).toBe('start with the light\ngreen means go');
    // Read again, the Python stays the same.
    expectRoundTrip(program);
  });
});

describe('the editor’s suggestions and help', () => {
  it('know this program’s names', () => {
    const program = openProgram([
      { name: 'main', variables: [...COUNT, ...LAPS], program: [callSquare(10)] },
      { name: 'shapes', variables: LAPS, blocks: [square()] },
    ]);
    expect(programNames(program, program[0]!)).toEqual({
      variables: ['count'],
      lists: [],
      shared: ['laps'],
      devices: [
        { name: 'arm', type: 'Motor' },
        { name: 'eye', type: 'ColorSensor' },
        { name: 'sonar', type: 'UltrasonicSensor' },
        { name: 'button', type: 'ForceSensor' },
      ],
      functions: [
        {
          name: 'square',
          own: 'square',
          inputs: [{ name: 'side', own: 'side' }],
          tab: 'shapes',
        },
      ],
      tabs: ['shapes'],
      own: new Map(['laps', 'arm', 'eye', 'sonar', 'button', 'count'].map((name) => [name, name])),
    });
    expect(
      wordsAfter('shapes', programNames(program, program[0]!)).map((word) => word.insert),
    ).toEqual(['square(${side})']);
  });

  it('give examples that become the blocks they name', () => {
    const program = openProgram([
      { name: 'main', variables: [...COUNT, ...LAPS], program: [{ type: 'mp_light_off' }] },
    ]);
    const names = programNames(program, program[0]!);
    const contexts = [
      ...['', 'robot', 'hub', 'hub.light', 'hub.display', 'hub.speaker', 'hub.imu', 'hub.buttons'],
      ...['timer', 'random', 'math', 'motor_c', 'colour_sensor_d', 'distance_sensor_e'],
      ...['touch_sensor_f', 'arm', 'eye', 'sonar', 'button', 'radio'],
    ];
    let checked = 0;
    for (const context of contexts) {
      for (const word of wordsAfter(context, names)) {
        if (!word.example || !word.blockType) continue;
        const read = readTabPython(program, MAIN_TAB_ID, withMain(program, word.example));
        expect(read.problems, `${context}.${word.label}: ${word.example}`).toEqual([]);
        expect(JSON.stringify(read.state), `${context}.${word.label}`).toContain(
          `"type":"${word.blockType}"`,
        );
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(80);
  });

  it('explain the name under the pointer', () => {
    const names = {
      variables: [],
      lists: [],
      shared: [],
      devices: [{ name: 'arm', type: 'Motor' as const }],
      functions: [],
      tabs: [],
      own: new Map<string, string>(),
    };
    expect(wordFor(['robot', 'straight'])?.blockType).toBe('mp_move');
    expect(wordFor(['hub', 'display', 'icon'])?.blockType).toBe('mp_hub_display_icon');
    expect(wordFor(['motor_a', 'run_angle'])?.blockType).toBe('mp_motor_run_for');
    expect(wordFor(['arm', 'run_target'], names)?.blockType).toBe('mp_motor_run_target');
    expect(wordFor(['print'])?.blockType).toBe('mp_print');
    expect(wordFor(['Color', 'RED'])?.info).toMatch(/hub light.*colour sensor/);
    expect(wordFor(['robot', 'nothing'])).toBeNull();
  });
});

describe('names in the child’s own language (../names-shown.ts)', () => {
  const NAMES: State[] = [
    { id: 'v', name: 'ระยะ' },
    { id: 'l', name: 'เส้นทาง', type: LIST_VARIABLE_TYPE },
    { id: 's', name: 'คะแนน', type: SHARED_VARIABLE_TYPE },
    { id: 'e', name: 'ตาขวา', type: 'ColorSensor' },
  ];
  const open = () =>
    openProgram([
      {
        name: 'main',
        bare: true,
        program: [
          {
            type: 'variables_set',
            fields: { VAR: { id: 'v' } },
            inputs: { VALUE: num(1) },
          },
        ],
        variables: NAMES,
      },
    ]);

  it('are in the suggestions, beside Python’s and in the block’s words', () => {
    const program = open();
    const names = programNames(program, program[0]!);
    const [variable] = names.variables;
    const [list] = names.lists;
    const [shared] = names.shared;
    expect(variable).toMatch(/^_E0_/);
    expect(wordFor([variable!], names)).toMatchObject({
      label: variable,
      detail: '“ระยะ”',
      block: 'set ระยะ to …',
      example: `${variable} = 0`,
    });
    expect(wordFor([list!], names)).toMatchObject({
      detail: '“เส้นทาง”',
      block: 'add … to เส้นทาง',
    });
    expect(wordFor([shared!], names)).toMatchObject({
      detail: '“คะแนน”',
      block: 'set shared คะแนน to …',
    });
    expect(wordFor(['setup', shared!], names)?.detail).toBe('“คะแนน”');
    const device = names.devices.find((each) => each.name.startsWith('_E0_'))!;
    expect(wordFor([device.name], names)?.info).toContain('set up as “ตาขวา”');
    // A name that reads the same is said once.
    expect(wordFor(['arm'], names)?.info).toContain('set up as “arm”');
  });

  it('are in what is said of a mistake, with Python’s in the code to type', () => {
    const program = open();
    const names = programNames(program, program[0]!);
    const [list] = names.lists;
    const eye = names.devices.find((each) => each.name.startsWith('_E0_'))!.name;
    const { text } = pythonForEditing(program, program[0]!.id);
    const say = (line: string) =>
      readTabPython(program, program[0]!.id, `${text.trimEnd()}\n${line}\n`).problems.map(
        (problem) => problem.message,
      );
    expect(say(`${list} = 3`)[0]).toMatch(
      new RegExp(`^“เส้นทาง” is a list\\. list_add\\(${list}, 90\\) adds to it`),
    );
    expect(say(`${eye} = 3`)).toEqual([
      '“ตาขวา” is a device. Blocks use it, but cannot change it.',
    ]);
    expect(say(`${eye}.run(100)`)).toEqual(['“ตาขวา” is a colour sensor, not a motor.']);
    expect(say(`list_add(${names.variables[0]!}, 90)`)).toEqual([
      '“ระยะ” holds one thing: it is not a list. Use a list’s name here.',
    ]);
  });
});
