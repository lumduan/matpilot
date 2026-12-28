/**
 * The names a child gave, shown where a run reports Python's (./names-shown.ts): each program's
 * map, the names of the values its marked copy notes, and the Python staying exactly what it was.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hubDebugCopy } from '../debug/copy';
import { compilePython } from '../pybricks/compiler';
import { runFilesOnTestMat } from '../sim/expect-runs';
import { stepsOf, valuesAt } from '../sim/stepping';
import { readTabPython, pythonForEditing } from './from-python/tab';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { LIST_BLOCKS, LIST_VARIABLE_TYPE } from './names';
import { differentNames, hiddenNames, shownName } from './names-shown';
import { loadWorkspace, registerBlocks } from './register';
import { SHARED_BLOCKS, SHARED_VARIABLE_TYPE } from './shared';
import { disposeOpened, num, openProgram, type State, type TabSpec } from './test-programs';

beforeAll(() => registerBlocks());
// The compiler's loader reads the .wasm from disk only when fetch is absent.
beforeEach(() => vi.stubGlobal('fetch', undefined));
afterEach(() => disposeOpened());

const set = (id: string, value: number, type = 'variables_set'): State => ({
  type,
  fields: { VAR: { id } },
  inputs: { VALUE: num(value) },
});
const add = (list: string): State => ({
  type: LIST_BLOCKS.add,
  fields: { LIST: { id: list } },
  inputs: { VALUE: num(90) },
});
const define = (name: string, body: State, inputs: string[] = []): State => ({
  type: FUNCTION_BLOCKS.define,
  id: `def-${name}`,
  x: 0,
  y: 600,
  fields: { NAME: name },
  extraState: { inputs: inputs.map((input) => ({ id: input, name: input })) },
  inputs: { DO: { block: body } },
});
const call = (name: string, inputs: string[] = []): State => ({
  type: FUNCTION_BLOCKS.call,
  fields: { FUNC: `def-${name}` },
  extraState: { name, inputs: inputs.map((input) => ({ id: input, name: input })) },
  inputs: Object.fromEntries(inputs.map((input) => [`ARG_${input}`, num(1)])),
});

const LONG = 'ความเร็วของมอเตอร์ซ้ายตอนที่หุ่นวิ่ง';
/** A single file: names in Thai, two alike once cut, one Python's, one the program's own, a space. */
const ONE: TabSpec[] = [
  {
    name: 'main',
    bare: true,
    program: [
      set('v1', 1),
      set('v2', 2),
      set('v3', 3),
      set('v4', 4),
      set('v5', 5),
      set('v6', 6),
      set('v7', 7),
      add('route'),
      set('s', 8, SHARED_BLOCKS.set),
    ],
    variables: [
      { id: 'v1', name: 'ระยะ' },
      { id: 'v2', name: `${LONG}ขึ้นเนิน` },
      { id: 'v3', name: `${LONG}ลงเนิน` },
      { id: 'v4', name: 'for' },
      { id: 'v5', name: 'robot' },
      { id: 'v6', name: 'my speed' },
      { id: 'v7', name: 'count' },
      { id: 'route', name: 'เส้นทาง', type: LIST_VARIABLE_TYPE },
      { id: 's', name: 'คะแนน', type: SHARED_VARIABLE_TYPE },
    ],
  },
];
/** Two tabs: each with a “count” of its own, and one Python calls the same but the child does not. */
const TABS: TabSpec[] = [
  {
    name: 'main',
    program: [
      set('m1', 1),
      set('m2', 2),
      call('lift', ['my_speed']),
      set('s', 3, SHARED_BLOCKS.set),
    ],
    variables: [
      { id: 'm1', name: 'count' },
      { id: 'm2', name: 'my speed' },
      { id: 's', name: 'คะแนน', type: SHARED_VARIABLE_TYPE },
    ],
  },
  {
    name: 'arm',
    blocks: [define('lift', { ...set('a1', 4), next: { block: set('a2', 5) } }, ['my_speed'])],
    variables: [
      { id: 'a1', name: 'count' },
      { id: 'a2', name: 'my speed' },
      { id: 's', name: 'คะแนน', type: SHARED_VARIABLE_TYPE },
    ],
  },
];

const made = (specs: TabSpec[]) => {
  const program = generateTabs(openProgram(specs), { steps: true });
  expect(program.problems).toEqual([]);
  return program;
};
const namesOf = (program: GeneratedProgram, file = 'main.py') =>
  Object.fromEntries(program.names.get(file) ?? []);

describe('the child’s own names for the Python’s', () => {
  it('gives each variable, list and shared variable by the name on its blocks', () => {
    const program = made(ONE);
    const own = [...program.names.get('main.py')!.values()];
    expect([...own].sort()).toEqual(
      ONE[0]!.variables!.map((variable) => String(variable.name)).sort(),
    );
    // Two that Python tells apart only by a number at the end are still each the child's.
    const alike = [...program.names.get('main.py')!].filter(([, name]) => name.startsWith(LONG));
    expect(alike.map(([, name]) => name).sort()).toEqual([`${LONG}ขึ้นเนิน`, `${LONG}ลงเนิน`]);
    expect(new Set(alike.map(([python]) => python)).size).toBe(2);
    expect(namesOf(program)).toMatchObject({
      for2: 'for',
      robot2: 'robot',
      my_speed: 'my speed',
      count: 'count',
    });
    // What an explanation has to give: only the names that read differently.
    expect(differentNames(program.names.get('main.py')!).map(([python]) => python)).not.toContain(
      'count',
    );
    // Every name in it is one the Python has.
    for (const python of program.names.get('main.py')!.keys()) {
      expect(program.code).toMatch(new RegExp(`\\b${python}\\b`));
    }
  });

  it('never names what the child did not: a helper, a sensor known by its port, Python’s words', () => {
    const program = made([
      {
        name: 'main',
        bare: true,
        program: [
          {
            type: 'mp_print',
            inputs: { VALUE: { block: { type: 'mp_sensor_color', fields: { PORT: 'C' } } } },
          },
        ],
      },
    ]);
    expect(namesOf(program)).toEqual({});
    expect(program.devices.sensors).toEqual([
      { name: 'colour_sensor_c', kind: 'ColorSensor', port: 'C' },
    ]);
    // A word every JavaScript object knows is no name of the program's.
    expect(shownName('constructor', program.names.get('main.py'))).toBe('constructor');
  });

  it('keeps each tab’s own, and the shared ones and the devices in setup.py', () => {
    const program = made(TABS);
    const [shared] = [...program.names.get('main.py')!].find(([, name]) => name === 'คะแนน')!;
    expect(shared).toMatch(/^setup\._E0_/);
    expect(namesOf(program)).toEqual({
      count: 'count',
      my_speed: 'my speed',
      [shared]: 'คะแนน',
      'arm.lift': 'lift',
    });
    expect(namesOf(program, 'arm.py')).toEqual({
      lift: 'lift',
      count: 'count',
      my_speed: 'my speed',
      [shared]: 'คะแนน',
    });
    expect(namesOf(program, 'setup.py')).toMatchObject({ arm: 'arm', eye: 'eye' });
    // Inside a block of your own an input hides the variable, and is called what it is called.
    const inside = program.stepped!.blocks.filter((block) => block.file === 'arm.py');
    expect(inside.length).toBeGreaterThan(0);
    for (const block of inside) {
      expect(shownName('my_speed', block.names)).toBe('my_speed');
      expect(shownName('count', block.names)).toBe('count');
    }
  });

  it('shows the values of a run by them', async () => {
    const program = made(ONE);
    const run = await runFilesOnTestMat(
      program.stepped!.files.map((file, index) => ({ ...program.files[index]!, code: file.code })),
    );
    expect(run.end.reason).toBe('finished');
    const steps = stepsOf(run.steps ?? [], program.stepped!.blocks);
    const shown = Object.fromEntries(valuesAt(steps, [], steps.length - 1).variables);
    expect(shown).toMatchObject({
      ระยะ: 1,
      [`${LONG}ขึ้นเนิน`]: 2,
      [`${LONG}ลงเนิน`]: 3,
      for: 4,
      robot: 5,
      'my speed': 6,
      count: 7,
    });
    expect(Object.keys(shown).join(' ')).not.toMatch(/_E0_|robot2|for2/);
  });

  it('keeps them when the Python is edited by hand and read back', () => {
    const tabs = openProgram(ONE);
    const edit = pythonForEditing(tabs, tabs[0]!.id);
    const own = new Map([...edit.names.own].map(([python, name]) => [name, python]));
    // The line under Main; the one in Setup starts the variable at 0.
    const line = (value: number) => `${own.get('ระยะ')!} = ${value}\n`;
    const text = edit.text.replace(line(1), line(41));
    expect(text).not.toBe(edit.text);
    const read = readTabPython(tabs, tabs[0]!.id, text);
    expect(read.problems).toEqual([]);
    loadWorkspace(tabs[0]!.workspace, read.state!);
    const again = generateTabs(tabs);
    expect(again.code).toBe(generateTabs(openProgram(ONE)).code.replace(line(1), line(41)));
    expect([...again.names.get('main.py')!]).toEqual(
      expect.arrayContaining([...generateTabs(openProgram(ONE)).names.get('main.py')!]),
    );
  });

  it('says them in a problem, not Python’s', () => {
    const program = generateTabs(
      openProgram([
        {
          name: 'main',
          bare: true,
          program: [set('v', 1), call('go_go')],
          blocks: [define('go_go', set('v', 2))],
          variables: [{ id: 'v', name: 'go go' }],
        },
      ]),
    );
    expect(program.problems.map((problem) => problem.message)).toEqual([
      'The variable “go go” has the same name as the function “go_go”. Rename one of them.',
    ]);
  });
});

describe('the Python, which stays as it was', () => {
  it('has no name of the child’s in another alphabet: not in Run’s files, nor in Debug’s', async () => {
    for (const specs of [ONE, TABS]) {
      const program = made(specs);
      const copy = hubDebugCopy(program)!;
      const files = [...program.files, ...program.stepped!.files, ...copy.files];
      for (const file of files) {
        // The header's quotes round a tab's name are the only signs beyond ASCII.
        expect(file.code.replace(/[“”]/g, ''), file.name).toMatch(/^[\n\x20-\x7e]*$/);
      }
      for (const file of copy.files) {
        expect(await compilePython(file.code), file.name).toMatchObject({ ok: true });
      }
    }
  });

  it('is the same, byte for byte, as before the names were kept beside it', () => {
    const program = made([
      {
        name: 'main',
        bare: true,
        program: [set('v', 1), set('f', 2), set('s', 8, SHARED_BLOCKS.set)],
        variables: [
          { id: 'v', name: 'ระยะ' },
          { id: 'f', name: 'for' },
          { id: 's', name: 'my score', type: SHARED_VARIABLE_TYPE },
        ],
      },
    ]);
    // Written from the generator as it was on 2026-12-28 (#402).
    expect(program.code).toMatchInlineSnapshot(`
      "# Generated by MatPilot from blocks.

      # --- Setup ----------------------------------------------------------------
      _E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0 = 0
      for2 = 0
      my_score = 0

      # --- Main -----------------------------------------------------------------
      _E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0 = 1
      for2 = 2
      my_score = 8
      "
    `);
    expect(hubDebugCopy(program)!.files[0]!.code).toMatchInlineSnapshot(`
      "# Generated by MatPilot from blocks.

      # --- Setup ----------------------------------------------------------------
      _E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0 = 0
      for2 = 0
      my_score = 0

      from _mp_dbg import _mp_dbg, _mp_dbg_devices
      _mp_dbg_devices(None, (), ())
      # --- Main -----------------------------------------------------------------
      _mp_dbg(0, globals(), '_E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0', 'for2', 'my_score')
      _mp_dbg(1, globals(), '_E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0', 'for2', 'my_score')
      _E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0 = 1
      _mp_dbg(2, globals(), '_E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0', 'for2', 'my_score')
      for2 = 2
      _mp_dbg(3, globals(), '_E0_B8_A3_E0_B8_B0_E0_B8_A2_E0_B8_B0', 'for2', 'my_score')
      my_score = 8
      "
    `);
  });
});

describe('the names above the Python', () => {
  it('has the ones nobody could tell from it, and each input with its block', () => {
    const names = new Map([
      ['_E0_B8_A3', 'ร'],
      ['my_speed', 'my speed'],
      ['setup.score', 'score'],
      ['setup.for2', 'for'],
      ['go', 'go'],
      ['_quiet', '_quiet'],
      ['Dance', 'Dance!'],
      ['block1', 'ยกแขน'],
      ['x in block1', 'ความเร็ว'],
      ['far_away in block1', 'far away'],
    ]);
    expect(hiddenNames(names)).toEqual([
      { python: '_E0_B8_A3', block: null, own: 'ร' },
      { python: 'for2', block: null, own: 'for' },
      { python: 'block1', block: null, own: 'ยกแขน' },
      { python: 'x', block: 'block1', own: 'ความเร็ว' },
    ]);
    expect(hiddenNames(undefined)).toEqual([]);
  });
});
