/**
 * The marked copy of a program (ADR 0028, step 18a): every toolbox block, with and without
 * run_task, gets its marker, and the marked Python less its marker lines is the plain Python, byte
 * for byte. The shared generator is left as it was after every call, even one that throws; a
 * crafted block id changes nothing; hats with nothing under them, "repeat forever" and the line
 * table. Every marked file compiles with the real compiler, as every test program does.
 */
import { pythonGenerator } from 'blockly/python';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GenerateOptions } from './generator';
import { registerBlocks } from './register';
import { SHARED_BLOCKS, SHARED_VARIABLE_TYPE } from './shared';
import { STEP_CALL, isStepMarkerLine, plainLine, withoutStepMarkers } from './steps';
import { type ProgramTab } from './tabs';
import { TASKS_BLOCK } from './tasks';
import { WHEN_BLOCK } from './events';
import {
  HUB_LEFT,
  asStatements,
  chain,
  disposeOpened,
  num,
  openProgram,
  statementBlocks,
  toolboxGroups,
  whenHat,
  type State,
  type TabSpec,
} from './test-programs';

async function expectCompiles(name: string, code: string) {
  const outcome = await compilePython(code, { sourceName: name });
  expect(
    outcome.ok,
    outcome.ok ? '' : `${name}: ${outcome.error.message} (line ${outcome.error.line})\n${code}`,
  ).toBe(true);
}

/**
 * The rule of the marked copy, and what it must have: the same files, which less their marker
 * lines are the plain files; every block that runs, marked; numbers from 0 with no gaps; every
 * marked file compiles.
 */
async function expectMarked(program: ProgramTab[], options: GenerateOptions = {}) {
  const plain = generateTabs(program, options);
  const generated = generateTabs(program, { ...options, steps: true });
  const stepped = generated.stepped!;
  expect(stepped, 'the marked copy').toBeDefined();
  // Everything else is the plain program, as without `steps`.
  const { stepped: _stepped, ...rest } = generated;
  void _stepped;
  expect(rest).toEqual(plain);
  expect('stepped' in plain).toBe(false);
  expect(stepped.files.map((file) => file.name)).toEqual(plain.files.map((file) => file.name));
  for (const [i, file] of stepped.files.entries()) {
    expect(withoutStepMarkers(file.code), file.name).toBe(plain.files[i]!.code);
  }
  expect(stepped.blocks.map((block) => block.n)).toEqual(stepped.blocks.map((_, i) => i));
  const marked = new Set(stepped.blocks.map((block) => `${block.tabId}|${block.blockId}`));
  for (const block of statementBlocks(program)) {
    expect(marked, `${block.type} has no marker`).toContain(`${block.tabId}|${block.id}`);
  }
  // Every marker names a block of the table; each block's line is a line of its plain file.
  for (const file of stepped.files) {
    for (const line of file.code.split('\n').filter(isStepMarkerLine)) {
      const n = Number(/\((\d+)/.exec(line)![1]);
      expect(stepped.blocks[n], line).toBeDefined();
    }
  }
  for (const block of stepped.blocks) {
    const lines = plain.files.find((file) => file.name === block.file)!.code.split('\n');
    expect(block.line).toBeGreaterThanOrEqual(1);
    expect(block.line).toBeLessThanOrEqual(lines.length);
    expect(lines[block.line - 1]!.trim(), `${block.blockId}: line ${block.line}`).not.toBe('');
  }
  for (const file of stepped.files) await expectCompiles(file.name, file.code);
  return { plain, stepped };
}

/** Whether the shared generator is as it was: nothing of the marked copy left on it. */
function expectGeneratorAsBefore() {
  expect(pythonGenerator.STATEMENT_PREFIX).toBeNull();
  for (const name of ['injectId', 'statementToCode', 'addLoopTrap']) {
    expect(Object.hasOwn(pythonGenerator, name), name).toBe(false);
  }
}

beforeAll(() => registerBlocks());

// The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent
// (see src/lib/pybricks/compiler.golden.test.ts).
beforeEach(() => {
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => disposeOpened());

describe('the marked copy of every toolbox block (ADR 0028, 18a)', () => {
  it('is the plain Python less its markers, in a program without run_task', async () => {
    for (const group of toolboxGroups()) {
      await expectMarked(openProgram([{ name: 'main', program: asStatements(group) }]));
      expectGeneratorAsBefore();
    }
  });

  it('is the plain Python less its markers, in a program that runs with run_task', async () => {
    for (const group of toolboxGroups()) {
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
        const { plain } = await expectMarked(program);
        expect(plain.runsTasks).toBe(true);
      }
      // A robot of a team: every program runs with run_task (ADR 0026, D4).
      const team = openProgram([{ name: 'main', program: asStatements(group) }]);
      expect((await expectMarked(team, { runTask: true })).plain.runsTasks).toBe(true);
    }
    expectGeneratorAsBefore();
  });

  it('is the plain Python less its markers under a “when” block', async () => {
    for (const group of toolboxGroups()) {
      await expectMarked(
        openProgram([
          {
            name: 'main',
            program: [{ type: 'mp_forever' }],
            blocks: [whenHat(HUB_LEFT, asStatements(group))],
          },
        ]),
      );
    }
    expectGeneratorAsBefore();
  });

  it('is the plain Python less its markers with blocks of your own in tabs, and shared variables', async () => {
    const shared = { name: 'score', id: 'v-score', type: SHARED_VARIABLE_TYPE };
    const define = (name: string, inputs: string[], body: State[]): State => ({
      type: FUNCTION_BLOCKS.define,
      id: `def-${name}`,
      x: 0,
      y: 400,
      fields: {
        NAME: name,
        ...Object.fromEntries(inputs.map((input) => [`INPUT_${name}-${input}`, input])),
      },
      extraState: { inputs: inputs.map((input) => ({ id: `${name}-${input}`, name: input })) },
      ...(body.length > 0 ? { inputs: { DO: { block: chain(body) } } } : {}),
    });
    const call = (name: string, inputs: string[]): State => ({
      type: FUNCTION_BLOCKS.call,
      fields: { FUNC: `def-${name}` },
      extraState: {
        name,
        inputs: inputs.map((input) => ({ id: `${name}-${input}`, name: input })),
      },
      inputs: Object.fromEntries(inputs.map((input) => [`ARG_${name}-${input}`, num(3)])),
    });
    const inputGet = (name: string, input: string): State => ({
      type: FUNCTION_BLOCKS.input,
      extraState: { input: `${name}-${input}`, name: input },
    });
    const change: State = {
      type: SHARED_BLOCKS.change,
      fields: { VAR: { id: 'v-score' } },
      inputs: { DELTA: num(1) },
    };
    const specs = (runTask: boolean): TabSpec[] => [
      {
        name: 'main',
        program: [
          call('square', ['side']),
          change,
          {
            type: 'variables_set',
            fields: { VAR: { id: 'v-count' } },
            inputs: { VALUE: num(5) },
          },
          call('empty', []),
          ...(runTask ? [{ type: 'mp_wait_seconds', inputs: { SECONDS: num(1) } }] : []),
        ],
        variables: [shared, { name: 'count', id: 'v-count', type: '' }],
      },
      {
        name: 'moves',
        blocks: [
          define(
            'square',
            ['side'],
            [
              { type: 'mp_print', inputs: { VALUE: { block: inputGet('square', 'side') } } },
              change,
              {
                type: 'mp_forever',
                inputs: {
                  DO: { block: { type: 'controls_flow_statements', fields: { FLOW: 'BREAK' } } },
                },
              },
            ],
          ),
          { ...define('empty', [], []), y: 800 },
        ],
        variables: [shared],
      },
    ];
    for (const runTask of [false, true]) {
      const program = openProgram(specs(runTask));
      const { plain, stepped } = await expectMarked(program, { runTask });
      expect(plain.files.map((file) => file.name)).toEqual(['main.py', 'moves.py', 'setup.py']);
      // A marker in a block of your own passes its inputs, and every marker the shared variable.
      const moves = stepped.files.find((file) => file.name === 'moves.py')!.code;
      expect(moves).toMatch(/_mp_step\(\d+, globals\(\), 'setup\.score', side=side\)/);
      expect(moves).toMatch(/^ {4}_mp_step\(\d+, globals\(\), 'setup\.score'\)$/m);
      const main = stepped.files.find((file) => file.name === 'main.py')!.code;
      expect(main).toMatch(/_mp_step\(\d+, globals\(\), 'count', 'setup\.score'\)/);
      expect(stepped.files.find((file) => file.name === 'setup.py')!.code).not.toContain(STEP_CALL);
    }
    expectGeneratorAsBefore();
  });
});

describe('the shared generator, after making the marked copy', () => {
  it('has its STATEMENT_PREFIX and methods back, even when a block fails', () => {
    const program = openProgram([
      { name: 'main', program: [{ type: 'mp_print', inputs: { VALUE: num(1) } }] },
    ]);
    generateTabs(program, { steps: true });
    expectGeneratorAsBefore();
    const print = pythonGenerator.forBlock['mp_print']!;
    // Throws in the marked copy only: the plain copy is made first, as always.
    pythonGenerator.forBlock['mp_print'] = function (this: unknown, ...args) {
      if (pythonGenerator.STATEMENT_PREFIX) throw new Error('a block that fails');
      return print.apply(this, args);
    };
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const failed = generateTabs(program, { steps: true });
      expect(failed.problems[0]?.message).toMatch(/cannot make Python/);
      expect(failed.stepped).toBeUndefined();
      expect(String(said.mock.calls[0]?.[1])).toContain('a block that fails');
    } finally {
      pythonGenerator.forBlock['mp_print'] = print;
    }
    expectGeneratorAsBefore();
    // And the next program is made as before.
    expect(generateTabs(program).code).toContain('print(1)');
    expect(generateTabs(program).code).not.toContain(STEP_CALL);
  });

  it('makes nothing marked without `steps`', () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          {
            type: 'mp_forever',
            inputs: { DO: { block: { type: 'mp_print', inputs: { VALUE: num(1) } } } },
          },
        ],
      },
    ]);
    const generated = generateTabs(program);
    expect('stepped' in generated).toBe(false);
    expect(generated.files.some((file) => file.code.includes(STEP_CALL))).toBe(false);
  });
});

describe('markers', () => {
  it('carry numbers, never block ids: an id with a quote, a backslash or a line break changes nothing', async () => {
    const ids = ["a'b", 'c\\d', 'e\nf', '"); import os #', "x'\n_mp_step(99)\n'"];
    const program = openProgram([
      {
        name: 'main',
        program: ids.map((id, i) => ({ type: 'mp_print', id, inputs: { VALUE: num(i) } })),
      },
    ]);
    // The ids are the blocks', as a crafted file gives them.
    expect(ids.every((id) => program[0]!.workspace.getBlockById(id))).toBe(true);
    const { stepped } = await expectMarked(program);
    expect(stepped.blocks.map((block) => block.blockId)).toEqual(expect.arrayContaining(ids));
    const marked = stepped.files[0]!.code;
    for (const id of ids) expect(marked).not.toContain(id);
    expect(marked).not.toContain('import os');
    expect(marked.match(/_mp_step\(\d+\)/g)).toHaveLength(ids.length + 1);
  });

  it('give the hats with nothing under them their markers, and the same Python less them', async () => {
    // "when the program starts" with nothing under it: `pass` after its marker.
    const empty = await expectMarked(openProgram([{ name: 'main', bare: true }]));
    expect(empty.plain.code).toContain('# --- Main');
    expect(empty.plain.code.trimEnd().endsWith('\npass')).toBe(true);
    expect(empty.stepped.files[0]!.code.trimEnd().endsWith('_mp_step(0)\npass')).toBe(true);
    // A "when" block with nothing under it, and an empty block of your own.
    const hats = openProgram([
      {
        name: 'main',
        program: [{ type: 'mp_forever' }],
        blocks: [
          whenHat(HUB_LEFT, []),
          {
            type: FUNCTION_BLOCKS.define,
            id: 'def-empty',
            x: 0,
            y: 900,
            fields: { NAME: 'nothing' },
          },
        ],
        bare: true,
      },
    ]);
    const { plain, stepped } = await expectMarked(hats);
    const hatBlocks = stepped.blocks.filter((block) =>
      ['mp_program', WHEN_BLOCK, FUNCTION_BLOCKS.define].includes(
        hats[0]!.workspace.getBlockById(block.blockId)!.type,
      ),
    );
    expect(hatBlocks).toHaveLength(3);
    const lines = plain.code.split('\n');
    const lineOf = (type: string) =>
      lines[
        stepped.blocks.find(
          (block) => hats[0]!.workspace.getBlockById(block.blockId)!.type === type,
        )!.line - 1
      ];
    // Each hat's line is its function's `def` line.
    expect(lineOf('mp_program')).toBe('async def main():');
    expect(lineOf(WHEN_BLOCK)).toBe('async def when_1():');
    expect(lineOf(FUNCTION_BLOCKS.define)).toMatch(/^(?:async )?def nothing\(\):$/);
  });

  it('mark each round of “repeat forever”, as of Blockly’s own loops', async () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          {
            type: 'mp_forever',
            id: 'forever',
            inputs: { DO: { block: { type: 'mp_print', id: 'print', inputs: { VALUE: num(1) } } } },
          },
        ],
        bare: true,
      },
    ]);
    const { stepped } = await expectMarked(program);
    const n = stepped.blocks.find((block) => block.blockId === 'forever')!.n;
    const print = stepped.blocks.find((block) => block.blockId === 'print')!.n;
    const main = stepped.files[0]!.code;
    // Before the loop, and at the end of each round.
    expect(main).toContain(
      `_mp_step(${n})\nwhile True:\n    _mp_step(${print})\n    print(1)\n    _mp_step(${n})\n`,
    );
    // An empty "repeat forever": `pass`, then the marker.
    const empty = openProgram([
      { name: 'main', program: [{ type: 'mp_forever', id: 'forever' }], bare: true },
    ]);
    const marked = (await expectMarked(empty)).stepped;
    expect(marked.files[0]!.code).toContain('while True:\n    pass\n    _mp_step(1)\n');
  });

  it('give each block its first line in the plain file', async () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          {
            type: 'mp_print',
            id: 'print',
            inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: 'hi' } } } },
          },
          {
            type: 'mp_wait',
            id: 'wait',
            inputs: { TIME: num(100) },
            // A comment comes before its block's code; the line is the code's.
            icons: { comment: { text: 'a little wait', pinned: false, height: 80, width: 160 } },
          },
          {
            type: 'controls_repeat_ext',
            id: 'repeat',
            inputs: {
              TIMES: num(3),
              DO: {
                block: {
                  type: 'controls_if',
                  id: 'if',
                  inputs: {
                    IF0: { block: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } },
                    DO0: { block: { type: 'mp_hub_beep', id: 'beep' } },
                  },
                },
              },
            },
          },
          { type: 'mp_move_motors', id: 'motors', fields: { PORTS: 'AB' } },
          { type: 'mp_print', id: 'last', inputs: { VALUE: num(2) } },
        ],
      },
    ]);
    const { plain, stepped } = await expectMarked(program);
    const lines = plain.code.split('\n');
    const at = (id: string) =>
      lines[stepped.blocks.find((block) => block.blockId === id)!.line - 1]!.trim();
    expect(at('print')).toBe("print('hi')");
    expect(at('wait')).toBe('wait(100)');
    expect(at('repeat')).toMatch(/^for count in range\(3\):$/);
    expect(at('if')).toBe('if True:');
    expect(at('beep')).toMatch(/^hub\.speaker\.beep\(/);
    // A block that makes no code of its own points at the code after it.
    expect(at('motors')).toBe('print(2)');
    expect(at('last')).toBe('print(2)');
    // Without run_task, "when the program starts" points at its first block.
    expect(at(program[0]!.workspace.getBlocksByType('mp_program', false)[0]!.id)).toBe(
      "print('hi')",
    );
  });
});

describe('plainLine', () => {
  it('maps a line of the marked file, as an error reports it, to the plain file’s line', async () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          { type: 'mp_print', id: 'one', inputs: { VALUE: num(1) } },
          { type: 'mp_print', id: 'two', inputs: { VALUE: num(2) } },
        ],
        bare: true,
      },
    ]);
    const { plain, stepped } = await expectMarked(program);
    const marked = stepped.files[0]!.code.split('\n');
    const plainLines = plain.code.split('\n');
    for (const [i, line] of marked.entries()) {
      const mapped = plainLine(stepped, 'main.py', i + 1);
      // A plain line maps to itself; a marker to the code it stands before.
      const expected = isStepMarkerLine(line)
        ? marked.slice(i).find((each) => !isStepMarkerLine(each))
        : line;
      expect(plainLines[mapped - 1]).toBe(expected);
    }
    // A file that is not the program's keeps its line.
    expect(plainLine(stepped, 'pybricks/tools.py', 12)).toBe(12);
  });
});
