/**
 * Blocks of your own and their inputs named in any language (docs/adr/0046-names-in-any-language.md):
 * what Python calls them (./function-names.ts), and the child's names kept through everything a
 * program goes through.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hubDebugCopy } from '../debug/copy';
import { fromLearnData, readFromLearn } from '../learn/to-blocks';
import { move } from '../learn/blocks';
import { ALL_LEVELS } from '../learn/projects';
import { programWorkspace, type WorkspaceState } from '../learn/program';
import { compilePython } from '../pybricks/compiler';
import { newRobot } from '../robots/profile';
import { packProgram, unpackProgram } from '../share/link';
import { runFilesOnTestMat } from '../sim/expect-runs';
import { stepsOf, valuesAt } from '../sim/stepping';
import { readTabPython, pythonForEditing } from './from-python/tab';
import { functionNames } from './function-names';
import { FUNCTION_BLOCKS, collectFunctions, syncFunctionBlocks } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { examplePython } from './help/example';
import { parseProgramFile, serializeProgramFile } from './program-file';
import { loadWorkspace, registerBlocks } from './register';
import { chain, disposeOpened, num, openProgram, type State, type TabSpec } from './test-programs';
import type { ProgramTab } from './tabs';

beforeAll(() => registerBlocks());
// The compiler's loader reads the .wasm from disk only when fetch is absent.
beforeEach(() => vi.stubGlobal('fetch', undefined));
afterEach(() => disposeOpened());

const inputsOf = (id: string, names: readonly string[]) =>
  names.map((name, index) => ({ id: `${id}${index}`, name }));
const define = (id: string, name: string, inputs: string[] = [], body: State[] = []): State => ({
  type: FUNCTION_BLOCKS.define,
  id,
  x: 0,
  y: 600,
  fields: { NAME: name },
  extraState: { inputs: inputsOf(id, inputs) },
  ...(body.length > 0 ? { inputs: { DO: { block: chain(body) } } } : {}),
});
const call = (id: string, name: string, inputs: string[] = [], values: number[] = []): State => ({
  type: FUNCTION_BLOCKS.call,
  fields: { FUNC: id },
  extraState: { name, inputs: inputsOf(id, inputs) },
  inputs: Object.fromEntries(inputs.map((_, i) => [`ARG_${id}${i}`, num(values[i] ?? 1)])),
});
const input = (id: string, index: number, name: string): State => ({
  type: FUNCTION_BLOCKS.input,
  extraState: { input: `${id}${index}`, name },
});
const set = (id: string, value: State | number): State => ({
  type: 'variables_set',
  fields: { VAR: { id } },
  inputs: { VALUE: typeof value === 'number' ? num(value) : { ...num(0), block: value } },
});

/** Two tabs, everything in Thai: “ยกแขน” with two inputs in its own tab, “หมุนตัว” in main. */
const THAI: TabSpec[] = [
  {
    name: 'main',
    bare: true,
    program: [call('lift', 'ยกแขน', ['องศา', 'กี่ครั้ง'], [90, 2]), call('spin', 'หมุนตัว')],
    blocks: [define('spin', 'หมุนตัว', [], [set('m', 3)])],
    variables: [{ id: 'm', name: 'ระยะ' }],
  },
  {
    name: 'arm',
    blocks: [
      define(
        'lift',
        'ยกแขน',
        ['องศา', 'กี่ครั้ง'],
        [set('a', input('lift', 0, 'องศา')), set('b', input('lift', 1, 'กี่ครั้ง'))],
      ),
    ],
    variables: [
      { id: 'a', name: 'มุม' },
      { id: 'b', name: 'x' },
    ],
  },
];

const pythonOf = (specs: TabSpec[]) => {
  const tabs = openProgram(specs);
  const names = functionNames(tabs);
  return Object.fromEntries(
    [...collectFunctions(tabs).values()].map((info) => {
      const { name, inputs } = names.get(info.id)!;
      return [info.name, `${name}(${[...inputs.values()].join(', ')})`];
    }),
  );
};
const one = (...blocks: State[]): TabSpec[] => [{ name: 'main', bare: true, blocks }];
const codeOf = (program: GeneratedProgram) =>
  program.files.map((file) => `# ${file.name}\n${file.code}`).join('\n');
/** The names on the blocks: of each block of your own, its inputs, each call and each input block. */
const shownOn = (tabs: readonly ProgramTab[]) =>
  tabs.flatMap((tab) =>
    tab.workspace
      .getAllBlocks(true)
      .filter((block) => (Object.values(FUNCTION_BLOCKS) as string[]).includes(block.type))
      .map((block) =>
        block.inputList
          .flatMap((each) => each.fieldRow)
          .filter((field) => /^(NAME|FUNC|INPUT_|LABEL_)/.test(field.name ?? ''))
          .map((field) => field.getText())
          .join(' '),
      ),
  );
const THAI_SHOWN = ['ยกแขน องศา กี่ครั้ง', 'หมุนตัว', 'หมุนตัว', 'ยกแขน องศา กี่ครั้ง', 'องศา', 'กี่ครั้ง'];
/** Opens saved tabs, as the editor does. */
const reopen = (tabs: readonly { name: string; workspace: object }[]) => {
  const opened = openProgram(tabs.map((tab) => ({ name: tab.name, bare: true })));
  for (const [index, tab] of tabs.entries()) {
    opened[index]!.workspace.clear();
    loadWorkspace(opened[index]!.workspace, tab.workspace);
  }
  syncFunctionBlocks(opened);
  return opened;
};
const savedTabs = (tabs: readonly ProgramTab[]) =>
  tabs.map((tab) => ({
    name: tab.name,
    workspace: Blockly.serialization.workspaces.save(tab.workspace),
  }));
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('what Python calls a block of your own', () => {
  it('is its name when that is a Python name: a program from before is as it was', () => {
    expect(
      pythonOf(one(define('a', 'go_forward', ['speed', 'x']), define('b', 'Dance2', ['mm']))),
    ).toEqual({ go_forward: 'go_forward(speed, x)', Dance2: 'Dance2(mm)' });
  });

  it('is what is left of it in plain letters, or block1, block2 and x, y, z', () => {
    expect(
      pythonOf(
        one(
          define('a', 'ยกแขน', ['องศา', 'กี่ครั้ง', 'เร็ว', 'แรง', 'พัก']),
          define('b', 'my arm', ['top speed', '2']),
          define('c', 'ยก arm 2', ['long']),
          define('d', 'まえ'),
          define('e', 'long'),
          define('f', '!!'),
        ),
      ),
    ).toEqual({
      ยกแขน: 'block1(x, y, z, x2, y2)',
      'my arm': 'my_arm(top_speed, x)',
      'ยก arm 2': 'arm_2(long3)',
      まえ: 'block2()',
      long: 'long2()',
      '!!': 'block3()',
    });
  });

  it('is never another name of the program: a tab’s, a variable’s, another block’s', () => {
    const names = pythonOf([
      {
        name: 'main',
        bare: true,
        blocks: [
          define('a', 'ยก', ['องศา', 'x']),
          define('b', 'block2'),
          define('c', 'my arm'),
          define('d', 'my_arm'),
          define('e', 'grip!'),
          define('f', 'my speed'),
        ],
        variables: [
          { id: 'v1', name: 'block1' },
          { id: 'v2', name: 'y' },
          { id: 'v3', name: 'my speed' },
        ],
      },
      { name: 'grip', blocks: [define('g', 'วาง')] },
    ]);
    expect(names).toEqual({
      ยก: 'block3(z, x)',
      block2: 'block2()',
      'my arm': 'my_arm2()',
      my_arm: 'my_arm()',
      'grip!': 'grip2()',
      'my speed': 'my_speed2()',
      วาง: 'block4()',
    });
  });

  it('is short enough, and the same every time', () => {
    const [name, again] = [0, 1].map(() =>
      pythonOf(one(define('a', 'go round and round and round!'), define('b', 'ก'.repeat(30)))),
    );
    expect(name).toEqual(again);
    expect(Object.values(name!)).toEqual(['go_round_and_round_and_round()', 'block1()']);
  });
});

describe('a program with names in Thai', () => {
  const made = (specs = THAI) => {
    const program = generateTabs(openProgram(specs), { steps: true });
    expect(program.problems).toEqual([]);
    return program;
  };

  it('makes Python in plain letters, which compiles, for Run and for Debug', async () => {
    const program = made();
    const main = program.files.find((file) => file.name === 'main.py')!.code;
    const arm = program.files.find((file) => file.name === 'arm.py')!.code;
    expect(main).toContain('arm.block2(90, 2)\n');
    expect(main).toMatch(/^def block1\(\):\n {4}global /m);
    // “x” is a variable of the tab, so no input is called that.
    expect(arm).toMatch(
      /^def block2\(y, z\):\n {4}global _E0_\w+, x\n {4}_E0_\w+ = y\n {4}x = z$/m,
    );
    for (const file of [...program.files, ...hubDebugCopy(program)!.files]) {
      expect(file.code.replace(/[“”]/g, ''), file.name).toMatch(/^[\n\x20-\x7e]*$/);
      expect(await compilePython(file.code), file.name).toMatchObject({ ok: true });
    }
  });

  it('runs, and Step by step calls each value as the child does', async () => {
    const program = made();
    const run = await runFilesOnTestMat(
      program.stepped!.files.map((file, index) => ({ ...program.files[index]!, code: file.code })),
    );
    expect(run.end).toMatchObject({ reason: 'finished' });
    const steps = stepsOf(run.steps ?? [], program.stepped!.blocks);
    const seen = new Map(steps.flatMap((_, index) => [...valuesAt(steps, [], index).variables]));
    expect(Object.fromEntries(seen)).toMatchObject({ องศา: 90, กี่ครั้ง: 2, มุม: 90 });
    expect(seen.has('ระยะ')).toBe(true);
    expect([...seen.keys()].join(' ')).not.toMatch(/_E0_|\by\b|\bz\b/);
  });

  it('says what each is in the program’s map: the AI helper’s text and the editor’s help', () => {
    const program = made();
    expect(Object.fromEntries(program.names.get('main.py')!)).toMatchObject({
      block1: 'หมุนตัว',
      'arm.block2': 'ยกแขน',
      'y in arm.block2': 'องศา',
    });
    const { names } = pythonForEditing(openProgram(THAI), 'tab-arm');
    expect(names.functions).toEqual([
      {
        name: 'block2',
        own: 'ยกแขน',
        inputs: [
          { name: 'y', own: 'องศา' },
          { name: 'z', own: 'กี่ครั้ง' },
        ],
        tab: null,
      },
    ]);
  });

  it('keeps them saved and opened, in a file and on GitHub, and shared by link', async () => {
    const tabs = openProgram(THAI);
    expect(shownOn(tabs)).toEqual(THAI_SHOWN);
    const program = generateTabs(tabs);
    const text = serializeProgramFile({
      name: 'แขน',
      tabs: savedTabs(tabs),
      savedBy: '',
      savedAt: '',
      robot: null,
      python: program.files,
    });
    const opened = parseProgramFile(text, '');
    if (!opened.ok) throw new Error(opened.message);
    const fromFile = reopen(opened.tabs);
    expect(shownOn(fromFile)).toEqual(THAI_SHOWN);
    expect(codeOf(generateTabs(fromFile))).toBe(codeOf(program));
    const packed = await packProgram(text);
    if (!packed.ok) throw new Error(packed.message);
    const shared = await unpackProgram(packed.packed);
    if (!shared.ok) throw new Error(shared.message);
    const linked = parseProgramFile(shared.text, '');
    if (!linked.ok) throw new Error(linked.message);
    const fromLink = reopen(linked.tabs);
    expect(shownOn(fromLink)).toEqual(THAI_SHOWN);
    expect(codeOf(generateTabs(fromLink))).toBe(codeOf(program));
  });

  it('keeps them handed from Learn to Blocks', () => {
    const state = programWorkspace(
      [call('spin', 'หมุนตัว')] as never,
      [define('spin', 'หมุนตัว', [], [move(50) as never])] as never,
    ) as WorkspaceState;
    const handed = readFromLearn(fromLearnData(ALL_LEVELS[0]!, state, newRobot(), [], ''));
    const opened = parseProgramFile(handed!.text, '');
    if (!opened.ok) throw new Error(opened.message);
    expect(shownOn(reopen(opened.tabs))).toEqual(['หมุนตัว', 'หมุนตัว']);
  });

  it('keeps them copied to another tab, where a second one gets a number', () => {
    const tabs = openProgram(THAI);
    const [main, arm] = tabs as [ProgramTab, ProgramTab];
    const copied = Blockly.serialization.blocks.save(arm.workspace.getBlockById('lift')!, {
      saveIds: false,
    })!;
    const pasted = Blockly.serialization.blocks.append(copied, main.workspace);
    expect(pasted.getFieldValue('NAME')).toBe('ยกแขน2');
    pasted.dispose(false);
    // Cut there and pasted here, it has a new id: its call finds it by its name.
    arm.workspace.getBlockById('lift')!.dispose(false);
    const moved = Blockly.serialization.blocks.append(copied, main.workspace);
    expect(moved.getFieldValue('NAME')).toBe('ยกแขน');
    expect(syncFunctionBlocks(tabs)).toBe(true);
    const program = generateTabs(tabs);
    expect(program.problems).toEqual([]);
    expect(program.code).toMatch(/^block\d\(90, 2\)$/m);
  });

  it('goes back to the name before with Undo, everywhere, and forward with Redo', async () => {
    const tabs = openProgram(one(define('a', 'go', ['mm']), call('a', 'go', ['mm'])));
    const { workspace } = tabs[0]!;
    await settle();
    workspace.clearUndo();
    const block = workspace.getBlockById('a')!;
    const named = () => {
      syncFunctionBlocks(tabs);
      return [...shownOn(tabs), ...Object.values(Object.fromEntries(functionNames(tabs)))].map(
        (each) => (typeof each === 'string' ? each : `${each.name}(${[...each.inputs.values()]})`),
      );
    };
    block.setFieldValue('ยกแขน', 'NAME');
    await settle();
    expect(named()).toEqual(['ยกแขน mm', 'ยกแขน mm', 'block1(mm)']);
    workspace.undo(false);
    await settle();
    expect(named()).toEqual(['go mm', 'go mm', 'go(mm)']);
    workspace.undo(true);
    await settle();
    expect(named()).toEqual(['ยกแขน mm', 'ยกแขน mm', 'block1(mm)']);
  });

  it('shows the same Python on a help card as in the program', () => {
    const tabs = openProgram(THAI);
    const [main] = tabs as [ProgramTab, ProgramTab];
    const [lift] = main.workspace.getBlocksByType(FUNCTION_BLOCKS.call, true);
    expect(examplePython(lift!)).toContain('arm.block2(90, 2)');
  });
});

describe('a program with names in Thai, its Python edited by hand', () => {
  const edit = (tabId: string, change: (text: string) => string) => {
    const tabs = openProgram(THAI);
    const { text } = pythonForEditing(tabs, tabId);
    const changed = change(text);
    expect(changed).not.toBe(text);
    const read = readTabPython(tabs, tabId, changed);
    expect(read.problems.map((problem) => problem.message)).toEqual([]);
    const tab = tabs.find((each) => each.id === tabId)!;
    tab.workspace.clear();
    loadWorkspace(tab.workspace, read.state!);
    syncFunctionBlocks(tabs);
    return { tabs, changed };
  };

  it('keeps them, and the Python that was typed', () => {
    const { tabs, changed } = edit('tab-arm', (text) => text.replace('x = z\n', 'x = z + 1\n'));
    expect(shownOn(tabs)).toEqual(THAI_SHOWN);
    expect(pythonForEditing(tabs, 'tab-arm').text).toBe(changed);
    const main = edit('main', (text) => text.replace('arm.block2(90, 2)', 'arm.block2(45, 2)'));
    expect(shownOn(main.tabs)).toEqual(THAI_SHOWN);
    expect(pythonForEditing(main.tabs, 'main').text).toBe(main.changed);
  });

  it('gives a new input, or a block named again, the name typed in Python', () => {
    const { tabs } = edit('tab-arm', (text) =>
      text.replace('def block2(y, z):', 'def block2(y, z, wait_s):'),
    );
    expect(shownOn(tabs)[3]).toBe('ยกแขน องศา กี่ครั้ง wait_s');
    const renamed = edit('main', (text) => text.replaceAll('block1', 'spin'));
    expect(shownOn(renamed.tabs).slice(0, 3)).toEqual(['ยกแขน องศา กี่ครั้ง', 'spin', 'spin']);
  });

  it('says a problem by the child’s names', () => {
    const tabs = openProgram(THAI);
    const { text } = pythonForEditing(tabs, 'main');
    const read = readTabPython(tabs, 'main', text.replace('arm.block2(90, 2)', 'arm.block2(90)'));
    expect(read.problems.map((problem) => problem.message)).toEqual([
      '“ยกแขน” takes 2 values (องศา, กี่ครั้ง).',
    ]);
  });
});
