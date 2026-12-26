/**
 * "light column … row … at …" with numbers (ADR 0010, amendment of 2026-12-26): its Python for two
 * plain numbers and for a variable or a sum, programs saved with the lists it had before, the
 * Python read back, and which lights a run of it lights.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { runFilesOnTestMat } from '../sim/expect-runs';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { generateTabs } from './generator';
import { loadWorkspace, registerBlocks } from './register';
import { SHADOW, SIMPLE_BLOCK_DEFINITIONS } from './simple-definitions';
import { LIGHT_CONTENTS } from './simple-toolbox';
import { MAIN_TAB_ID, type ProgramTab } from './tabs';
import { disposeOpened, num, openProgram, type State } from './test-programs';
import { RefusedProgram, upgradeWorkspace } from './upgrade';

const DOT = { name: 'dot', id: 'v-dot' };
const dot = { type: 'variables_get', fields: { VAR: { id: DOT.id } } };
const place = (value: number) => ({
  shadow: { type: 'mp_light_place', fields: { PLACE: String(value) } },
});
const percent = (value: number) => ({ shadow: { type: 'mp_percent', fields: { PERCENT: value } } });
const over = (value: number, block: State) => ({ ...place(value), block });
const sum = (op: string, a: State, b: State): State => ({
  type: 'math_arithmetic',
  fields: { OP: op },
  inputs: { A: a, B: b },
});

const light = (column: State, row: State, brightness: State = percent(100)): State => ({
  type: 'mp_light_pixel',
  inputs: { COLUMN: column, ROW: row, BRIGHTNESS: brightness },
});
/** The block as every page saved it before 2026-12-26. */
const oldLight = (column: unknown, row: unknown, brightness = 100): State => ({
  type: 'mp_light_pixel',
  fields: { COLUMN: column, ROW: row },
  inputs: { BRIGHTNESS: percent(brightness) },
});

const setDot = (value: number): State => ({
  type: 'variables_set',
  fields: { VAR: { id: DOT.id } },
  inputs: { VALUE: num(value) },
});
const changeDot = (value: number): State => ({
  type: 'math_change',
  fields: { VAR: { id: DOT.id } },
  inputs: { DELTA: num(value) },
});
const wait = (seconds: number): State => ({
  type: 'mp_wait_seconds',
  inputs: { SECONDS: num(seconds) },
});
const repeat = (times: number, first: State, ...rest: State[]): State => ({
  type: 'controls_repeat_ext',
  inputs: { TIMES: num(times), DO: { block: under(first, rest) } },
});
function under(first: State, rest: State[]): State {
  const [next, ...more] = rest;
  return next ? { ...first, next: { block: under(next, more) } } : first;
}

const open = (...program: State[]) =>
  openProgram([{ name: 'main', bare: true, program, variables: [DOT] }]);
const code = (tabs: ProgramTab[]) => generateTabs(tabs).files.map((file) => file.code);
/** The lines under Main. */
const mainOf = (tabs: ProgramTab[]) =>
  code(tabs)[0]!
    .split(/# --- Main -+\n/)[1]!
    .trimEnd();
async function expectCompiles(tabs: ProgramTab[]) {
  for (const file of generateTabs(tabs).files) {
    const outcome = await compilePython(file.code, { sourceName: file.name });
    expect(outcome.ok, `${file.name}\n${file.code}`).toBe(true);
  }
}
/** The lights a run of the program lights, with their times in ms. */
async function lights(tabs: ProgramTab[]) {
  const files = generateTabs(tabs).files.map(({ name, code }) => ({ name, code }));
  const result = await runFilesOnTestMat(files);
  expect(result.end).toEqual({ reason: 'finished' });
  return result.events
    .filter((event) => event.kind === 'display')
    .map((event) => [event.t, event.text.replace(/^light /, '')] as const);
}

const LIGHT_AT = [
  'def light_at(column, row, brightness):',
  '    # Column 1 is on the left, row 1 at the top. Outside 1 to 5, nothing lights.',
  '    column = round(column)',
  '    row = round(row)',
  '    if 1 <= column <= 5 and 1 <= row <= 5:',
  '        hub.display.pixel(row - 1, column - 1, brightness)',
].join('\n');

beforeAll(() => registerBlocks());
// The compiler loads its file with fetch when there is one, which Node's cannot do.
beforeEach(() => void vi.stubGlobal('fetch', undefined));
afterEach(() => {
  vi.unstubAllGlobals();
  disposeOpened();
});

describe('“light column … row … at …” takes numbers (2026-12-26)', () => {
  it('is in the toolbox with 3, 3 and 100 %, each place in a list of 1 to 5', () => {
    const item = LIGHT_CONTENTS.find((each) => each.type === 'mp_light_pixel')!;
    expect(item.fields).toBeUndefined();
    expect(item.inputs).toEqual({ COLUMN: place(3), ROW: place(3), BRIGHTNESS: percent(100) });
    const shadow = SIMPLE_BLOCK_DEFINITIONS.find((each) => each.type === SHADOW.place)!;
    expect(shadow.args0).toEqual([
      {
        type: 'field_dropdown',
        name: 'PLACE',
        options: ['1', '2', '3', '4', '5'].map((n) => [n, n]),
      },
    ]);
  });

  it('makes the one line it always made for two plain numbers', () => {
    expect(mainOf(open(light(place(3), place(3)), light(place(1), place(5), percent(40))))).toBe(
      'hub.display.pixel(2, 2, 100)\nhub.display.pixel(4, 0, 40)',
    );
    // Number blocks, and the numbers film programs and other pages may put there.
    const tabs = open(light(num(2), over(3, { type: 'math_number', fields: { NUM: 4 } })));
    expect(mainOf(tabs)).toBe('hub.display.pixel(3, 1, 100)');
    expect(code(tabs)[0]).not.toContain('light_at');
    // The brightness was already an input: a variable there changes nothing else.
    expect(mainOf(open(light(place(2), place(1), { ...percent(100), block: dot })))).toBe(
      'hub.display.pixel(0, 1, dot)',
    );
  });

  it('calls light_at(column, row, brightness) for a variable, a sum or a number of no light', async () => {
    const tabs = open(
      setDot(1),
      light(over(3, dot), place(3)),
      light(place(2), over(3, sum('MINUS', num(6), { ...num(0), block: dot })), percent(50)),
      light(num(6), place(1)),
      light(place(1), num(2.7)),
    );
    expect(mainOf(tabs)).toBe(
      [
        'dot = 1',
        'light_at(dot, 3, 100)',
        'light_at(2, 6 - dot, 50)',
        'light_at(6, 1, 100)',
        'light_at(1, 2.7, 100)',
      ].join('\n'),
    );
    const [made] = code(tabs);
    expect(made).toContain(LIGHT_AT);
    expect(made!.split('def light_at').length).toBe(2);
    await expectCompiles(tabs);
  });

  it('keeps light_at in setup.py in a program of several files', async () => {
    const tabs = openProgram([
      {
        name: 'main',
        bare: true,
        variables: [DOT],
        program: [setDot(2), light(over(3, dot), place(1))],
      },
      {
        name: 'show',
        bare: true,
        blocks: [
          {
            type: 'mp_func_define',
            id: 'f-show',
            x: 0,
            y: 0,
            fields: { NAME: 'glow' },
            inputs: { DO: { block: light(place(1), place(1)) } },
          },
        ],
      },
    ]);
    const files = Object.fromEntries(generateTabs(tabs).files.map((f) => [f.name, f.code]));
    expect(files['setup.py']).toContain(LIGHT_AT);
    expect(files['main.py']).toMatch(/from setup import light_at\b/);
    await expectCompiles(tabs);
  });

  it('lights a row one light after another, and runs off the edge without a stop', async () => {
    expect(
      await lights(
        open(setDot(1), repeat(7, light(over(3, dot), place(3)), wait(0.2), changeDot(1))),
      ),
    ).toEqual([1, 2, 3, 4, 5].map((n) => [(n - 1) * 200, `column ${n} row 3 at 100 %`]));
  });

  it('works beside other blocks at the same time, where a sensor’s value is awaited', async () => {
    const distance = { type: 'mp_sensor_distance', fields: { PORT: 'F' } };
    const far = sum('DIVIDE', { ...num(0), block: distance }, num(100));
    const tabs = open(setDot(1), {
      type: 'mp_at_once',
      extraState: { parts: 2 },
      inputs: {
        DO0: { block: repeat(3, light(over(3, dot), place(1)), changeDot(1), wait(0.1)) },
        DO1: { block: light(place(5), over(3, far)) },
      },
    });
    const [made] = code(tabs);
    expect(made).toContain(LIGHT_AT);
    expect(made).toContain('light_at(5, await distance_sensor_f.distance() / 100, 100)');
    await expectCompiles(tabs);
    // Without a distance sensor on the mat it sees nothing: 2000 mm, far outside the lights.
    expect((await lights(tabs)).map(([, text]) => text)).toEqual(
      [1, 2, 3].map((n) => `column ${n} row 1 at 100 %`),
    );
  });

  it('rounds a fraction, and lights nothing for any place outside, however far', async () => {
    const at = (value: number) => light(num(value), num(1));
    // On the hub, pixel() alone would light column 1 for 0.5, 257 and -255 (./pybricks.ts).
    const places = [0.4, 0.5, 0.6, 2.5, 2.7, 5.4, 5.6, 0, 6, -1, 256, 257, 259, 2000, -255];
    expect((await lights(open(...places.map(at)))).map(([, text]) => text)).toEqual([
      'column 1 row 1 at 100 %',
      'column 2 row 1 at 100 %',
      'column 3 row 1 at 100 %',
      'column 5 row 1 at 100 %',
    ]);
  });
});

describe('programs saved before the change', () => {
  const saved = (...blocks: State[]) => ({ blocks: { languageVersion: 0, blocks } });

  it('open with the same lights, and make the same Python', () => {
    const tabs = open(
      { ...oldLight('2', '4', 80), id: 'first' },
      repeat(2, oldLight('5', '1'), oldLight('1', '5', 0)),
    );
    expect(mainOf(tabs)).toBe(
      [
        'hub.display.pixel(3, 1, 80)',
        'for count in range(2):',
        '    hub.display.pixel(0, 4, 100)',
        '    hub.display.pixel(4, 0, 0)',
      ].join('\n'),
    );
    const first = tabs[0]!.workspace.getBlockById('first')!;
    expect(first.toString()).toBe('light column 2 row 4 at 80 %');
    // Saved again, it is the new form, and opens as itself.
    const again = Blockly.serialization.workspaces.save(tabs[0]!.workspace);
    expect(JSON.stringify(again)).toContain('"COLUMN":{"shadow":{"type":"mp_light_place"');
    expect(upgradeWorkspace(again)).toEqual(again);
  });

  it('change only the block’s two fields', () => {
    const block = {
      ...oldLight('2', '4', 80),
      id: 'light',
      x: 5,
      y: 6,
      icons: { comment: { text: 'the middle', pinned: false, height: 80, width: 160 } },
      next: { block: oldLight('1', '1') },
    };
    expect(upgradeWorkspace(saved(block))).toEqual(
      saved({
        type: 'mp_light_pixel',
        id: 'light',
        x: 5,
        y: 6,
        icons: block.icons,
        inputs: { COLUMN: place(2), ROW: place(4), BRIGHTNESS: percent(80) },
        next: { block: light(place(1), place(1)) },
      }),
    );
  });

  it('take 1, as the lists did, where a file says a place there never was', () => {
    for (const odd of ['9', '0', '2.5', '', null, { id: 'x' }, ['3', '4']]) {
      const made = upgradeWorkspace(saved(oldLight(odd, '2'))) as ReturnType<typeof saved>;
      expect(made.blocks.blocks[0]!.inputs, JSON.stringify(odd)).toMatchObject({
        COLUMN: place(1),
        ROW: place(2),
      });
    }
    // An input the block already has stays; and a block with neither is left alone.
    const both = { ...light(over(3, dot), place(4)), fields: { COLUMN: '1', ROW: '1' } };
    expect(upgradeWorkspace(saved(both))).toEqual(saved(light(over(3, dot), place(4))));
    expect(upgradeWorkspace(saved({ type: 'mp_light_pixel' }))).toEqual(
      saved({ type: 'mp_light_pixel' }),
    );
    expect(() => upgradeWorkspace(saved({ type: 'controls_if_if' }))).toThrow(RefusedProgram);
  });

  it('load into a workspace with nothing left out', () => {
    const workspace = new Blockly.Workspace();
    try {
      loadWorkspace(workspace, saved({ type: 'mp_program', next: { block: oldLight('4', '2') } }));
      const block = workspace.getBlocksByType('mp_light_pixel', false)[0]!;
      expect(block.getInputTargetBlock('COLUMN')!.getFieldValue('PLACE')).toBe('4');
      expect(block.getInputTargetBlock('ROW')!.getFieldValue('PLACE')).toBe('2');
      expect(block.getInputTargetBlock('ROW')!.isShadow()).toBe(true);
    } finally {
      workspace.dispose();
    }
  });
});

describe('the Python read back into the block', () => {
  /** Main's program replaced by `python`, read back. */
  function read(tabs: ProgramTab[], python: string) {
    const edit = pythonForEditing(tabs, MAIN_TAB_ID);
    const range = edit.editable[edit.editable.length - 1]!;
    return readTabPython(
      tabs,
      MAIN_TAB_ID,
      `${edit.text.slice(0, range.from)}${python}\n${edit.text.slice(range.to)}`,
    );
  }
  const start = () => open(setDot(1), light(over(3, dot), place(3)));

  it('gives the same Python for both forms', () => {
    const tabs = start();
    const python = [
      'dot = 1',
      'hub.display.pixel(2, 2, 100)',
      'light_at(dot, 3, 100)',
      'light_at(dot + 1, 6 - dot, dot * 20)',
      'light_at(6, 1, 100)',
      'light_at(1, 2.7, 100)',
    ].join('\n');
    const result = read(tabs, python);
    expect(result.problems).toEqual([]);
    Blockly.serialization.workspaces.load(result.state!, tabs[0]!.workspace);
    expect(mainOf(tabs)).toBe(python);
    const words = tabs[0]!.workspace
      .getBlocksByType('mp_light_pixel', true)
      .map((block) => block.toString());
    expect(words.slice(0, 2)).toEqual([
      'light column 3 row 3 at 100 %',
      'light column dot row 3 at 100 %',
    ]);
  });

  it('reads light_at with two plain numbers as the plain block', () => {
    const tabs = start();
    const result = read(tabs, 'dot = 1\nlight_at(4, 1, 100)');
    expect(result.problems).toEqual([]);
    expect(JSON.stringify(result.state)).toContain('"fields":{"PLACE":"4"}');
    Blockly.serialization.workspaces.load(result.state!, tabs[0]!.workspace);
    expect(mainOf(tabs)).toBe('dot = 1\nhub.display.pixel(0, 3, 100)');
  });

  it('says what to write instead when it cannot be the block', () => {
    const problem = (python: string) =>
      read(start(), `dot = 1\n${python}`).problems.map((each) => each.message);
    expect(problem('hub.display.pixel(0, dot, 100)')).toEqual([
      'With a variable or a sum, write light_at(column, row, brightness): the column comes first, and both count from 1.',
    ]);
    expect(problem('hub.display.pixel(5, 0, 100)')).toEqual([
      'The row is a number from 0 (top) to 4.',
    ]);
    expect(problem('light_at(1, 2)')).toEqual([
      '“light column … row … at …” writes light_at(column, row, brightness): for example light_at(3, 1, 100).',
    ]);
  });
});
