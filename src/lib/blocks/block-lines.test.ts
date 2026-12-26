/**
 * Which lines of the Python each block made (ADR 0045, ./block-lines.ts and ./block-edges.ts):
 * for every toolbox block, in every place a program can have it, the lines are the block's own,
 * with those of the blocks inside it, no more and no fewer; they nest as the blocks do and never
 * overlap otherwise; the copy less its comment lines is the plain Python; and the shared
 * generator is left as it was.
 */
import type * as Blockly from 'blockly/core';
import { pythonGenerator } from 'blockly/python';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  blockKey,
  blockOfLine,
  firstLines,
  linesOfBlock,
  ownPython,
  type BlockLines,
} from './block-lines';
import { FUNCTION_BLOCKS } from './functions';
import { blockLinesOf, generateTabs, type GenerateOptions } from './generator';
import { registerBlocks } from './register';
import { SHARED_BLOCKS, SHARED_VARIABLE_TYPE } from './shared';
import type { ProgramTab } from './tabs';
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
} from './test-programs';

beforeAll(() => registerBlocks());
afterEach(() => disposeOpened());

/** Blocks whose Python is in Config or Setup, wherever they stand. */
const ELSEWHERE = (type: string) =>
  ['mp_move_motors', 'mp_move_wheels', 'mp_ctrl_use'].includes(type) || type.startsWith('mp_setup');

const SECTION = /^# --- (\w+(?: \w+)*) -*$/;

/** The section heading each line is under, "" above the first. */
function sections(code: string): string[] {
  let at = '';
  return code.split('\n').map((line) => {
    const heading = SECTION.exec(line);
    if (heading) at = heading[1]!;
    return heading ? '' : at;
  });
}

/** Whether `inner` is inside `outer` in the program, as blocks are drawn. */
function isInside(inner: Blockly.Block, outer: Blockly.Block): boolean {
  if (inner.getRootBlock() === outer) return true;
  for (let each = inner.getSurroundParent(); each; each = each.getSurroundParent()) {
    if (each === outer) return true;
  }
  return false;
}

/** Checks the rules in the header for a program, and gives its lines. */
function expectLines(program: ProgramTab[], options: GenerateOptions = {}): BlockLines {
  const plain = generateTabs(program, options);
  const scrub = Object.getOwnPropertyDescriptor(pythonGenerator, 'scrub_');
  const lines = blockLinesOf(program, options, plain)!;
  expect(lines, plain.code).not.toBeNull();
  expect(Object.getOwnPropertyDescriptor(pythonGenerator, 'scrub_')).toEqual(scrub);
  expect(lines.files.map(({ name, code }) => ({ name, code }))).toEqual(
    plain.files.map(({ name, code }) => ({ name, code })),
  );
  const blockOf = (tabId: string, id: string) =>
    program.find((tab) => tab.id === tabId)!.workspace.getBlockById(id)!;
  const of = lines.blocks.map((each) => ({
    ...each,
    block: blockOf(each.tabId, each.blockId),
    set: new Set(each.ranges.flatMap(({ from, to }) => span(from, to))),
  }));

  // Every block that runs has its lines, but for one that makes none in this program.
  const has = new Set(of.map(({ block }) => block));
  const stepped = generateTabs(program, { ...options, steps: true }).stepped!;
  for (const { tabId, id, type } of statementBlocks(program)) {
    if (ELSEWHERE(type)) continue;
    expect(has.has(blockOf(tabId, id)), `${type} has lines`).toBe(true);
  }

  for (const each of of) {
    const file = lines.files.find(({ name }) => name === each.file)!;
    const code = file.code.split('\n');
    const label = `${each.block.type} ${JSON.stringify(each.ranges)}\n${file.code}`;
    let last = 0;
    for (const { from, to } of each.ranges) {
      // In order, apart, inside the file, with no blank line at an end.
      expect(from, label).toBeGreaterThan(last === 0 ? 0 : last + 1);
      expect(to, label).toBeGreaterThanOrEqual(from);
      expect(code[from - 1]?.trim(), label).toBeTruthy();
      expect(code[to - 1]?.trim(), label).toBeTruthy();
      last = to;
    }
    if (ELSEWHERE(each.block.type)) continue;
    // The first line is the one a step through a run stops at (ADR 0028), worked out on its own
    // (a block's comment comes first).
    const step = stepped.blocks.find(
      (one) => one.tabId === each.tabId && one.blockId === each.blockId,
    );
    let first = each.ranges[0]!.from;
    while (code[first - 1]!.trim().startsWith('# ')) first += 1;
    if (step && each.block.type !== 'mp_program' && each.block.type !== WHEN_BLOCK) {
      expect(first, label).toBe(step.line);
    }
    // The next block's Python starts right after this one's: nothing is left out between them.
    let next = each.block.getNextBlock();
    while (next && !has.has(next)) next = next.getNextBlock();
    const after = next && of.find(({ block }) => block === next)!;
    if (after && !ELSEWHERE(after.block.type) && each.block.previousConnection) {
      expect(each.ranges, label).toHaveLength(1);
      expect(after.ranges[0]!.from, label).toBe(each.ranges[0]!.to + 1);
    }
  }

  // A value block's Python, for its help card, is a piece of its statement's lines (but a number a
  // block has worked with: 1 rotation is written 360).
  for (const tab of program) {
    for (const block of tab.workspace.getAllBlocks(false)) {
      const value = lines.values.get(blockKey({ tabId: tab.id, blockId: block.id }));
      if (!block.outputConnection || value === undefined || /^-?\d/.test(value)) continue;
      let holder = block.getParent();
      while (holder?.outputConnection) holder = holder.getParent();
      const own = holder && linesOfBlock(lines, tab.id, [holder.id]);
      if (!own) continue;
      expect(ownPython(lines, own), `${block.type} in ${holder!.type}`).toContain(value);
    }
  }

  // A block's lines are all of them its holder's too (two blocks that share a line are checked
  // below: one is inside the other).
  for (const each of of) {
    if (ELSEWHERE(each.block.type)) continue;
    const root = each.block.getRootBlock();
    const holder = each.block.getSurroundParent() ?? (root === each.block ? null : root);
    const outer = holder && of.find(({ block }) => block === holder);
    if (!outer) continue;
    const label = `${each.block.type} in ${outer.block.type}`;
    expect(
      [...each.set].filter((line) => !outer.set.has(line)),
      label,
    ).toEqual([]);
  }

  // Each line's block is the innermost that has it; no line of Main or Functions is left out, and
  // the lines of the other sections are a block's only when it makes them itself.
  for (const file of lines.files) {
    const heading = sections(file.code);
    const holders = new Map<number, typeof of>();
    for (const each of of) {
      if (each.file !== file.name) continue;
      for (const line of each.set) holders.set(line, [...(holders.get(line) ?? []), each]);
    }
    for (const [i, line] of file.code.split('\n').entries()) {
      const holding = holders.get(i + 1) ?? [];
      const found = blockOfLine(lines, file.name, i + 1);
      if (holding.length === 0) {
        expect(found, line).toBeNull();
        if (line.trim() !== '') expect(['Main', 'Functions'], line).not.toContain(heading[i]);
        continue;
      }
      const owner = holding.find((each) => each.blockId === found!.blockId)!;
      expect(owner, line).toBeDefined();
      for (const other of holding) {
        if (other !== owner) expect(isInside(owner.block, other.block), line).toBe(true);
      }
      if (heading[i] !== 'Main' && heading[i] !== 'Functions') {
        expect(['Config', 'Setup'], line).toContain(heading[i]);
        expect(ELSEWHERE(owner.block.type), line).toBe(true);
      }
    }
  }
  return lines;
}

const span = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const print = (id: string, value: number): State => ({
  type: 'mp_print',
  id,
  inputs: { VALUE: num(value) },
});

const define = (name: string, inputs: string[], body: State[], y = 400): State => ({
  type: FUNCTION_BLOCKS.define,
  id: `def-${name}`,
  x: 0,
  y,
  fields: {
    NAME: name,
    ...Object.fromEntries(inputs.map((input) => [`INPUT_${name}-${input}`, input])),
  },
  extraState: { inputs: inputs.map((input) => ({ id: `${name}-${input}`, name: input })) },
  ...(body.length > 0 ? { inputs: { DO: { block: chain(body) } } } : {}),
});

const call = (name: string, inputs: string[] = []): State => ({
  type: FUNCTION_BLOCKS.call,
  id: `call-${name}`,
  fields: { FUNC: `def-${name}` },
  extraState: { name, inputs: inputs.map((input) => ({ id: `${name}-${input}`, name: input })) },
  inputs: Object.fromEntries(inputs.map((input) => [`ARG_${name}-${input}`, num(3)])),
});

/** The Python of a block, as `ownPython` gives it. */
function pythonOf(lines: BlockLines, blockId: string, tabId = 'main'): string | null {
  const found = linesOfBlock(lines, tabId, [blockId]);
  return found && ownPython(lines, found);
}

describe('the lines of every toolbox block', () => {
  it('under “when the program starts”, and in a program that runs with run_task', () => {
    for (const group of toolboxGroups()) {
      const program = openProgram([{ name: 'main', program: asStatements(group) }]);
      expectLines(program);
      expectLines(program, { runTask: true });
    }
  });

  it('in “repeat”, “if … else” and “repeat forever”', () => {
    for (const group of toolboxGroups()) {
      const inside = () => ({ block: chain(asStatements(group)) });
      const yes = { block: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } };
      const body: State[] = [
        { type: 'controls_repeat_ext', inputs: { TIMES: num(3), DO: inside() } },
        {
          type: 'controls_if',
          extraState: { elseIfCount: 1, hasElse: true },
          inputs: { IF0: yes, DO0: inside(), IF1: yes, DO1: inside(), ELSE: inside() },
        },
        { type: 'mp_forever', inputs: { DO: inside() } },
      ];
      expectLines(openProgram([{ name: 'main', program: body }]));
      expectLines(openProgram([{ name: 'main', program: body }]), { runTask: true });
    }
  });

  it('in “at the same time”, both ways to end', () => {
    for (const group of toolboxGroups()) {
      for (const mode of ['ALL', 'RACE']) {
        expectLines(
          openProgram([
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
                print('after', 1),
              ],
            },
          ]),
        );
      }
    }
  });

  it('under “when …”, whose own lines come after its blocks’ at the same indent', () => {
    for (const group of toolboxGroups()) {
      expectLines(
        openProgram([
          {
            name: 'main',
            program: [{ type: 'mp_forever' }],
            blocks: [whenHat(HUB_LEFT, asStatements(group)), whenHat(HUB_LEFT, [], 2000)],
          },
        ]),
      );
    }
  });

  it('in a block of your own, in main and in another tab', () => {
    for (const group of toolboxGroups()) {
      const body = asStatements(group);
      expectLines(
        openProgram([
          { name: 'main', program: [call('dance')], blocks: [define('dance', [], body)] },
        ]),
      );
      const tabs = openProgram([
        { name: 'main', program: [call('dance')] },
        { name: 'moves', blocks: [define('dance', [], body)] },
      ]);
      expect(expectLines(tabs).files.map((file) => file.name)).toEqual(
        expect.arrayContaining(['main.py', 'moves.py', 'setup.py']),
      );
      expectLines(tabs, { runTask: true });
    }
  });
});

describe('which lines, by example', () => {
  it('a loop has the lines of the blocks inside it, and each of those its own', () => {
    const program = openProgram([
      {
        name: 'main',
        bare: true,
        program: [
          print('before', 1),
          {
            type: 'controls_repeat_ext',
            id: 'loop',
            inputs: { TIMES: num(4), DO: { block: chain([print('a', 2), print('b', 3)]) } },
          },
          print('after', 4),
        ],
      },
    ]);
    const lines = expectLines(program);
    expect(pythonOf(lines, 'before')).toBe('print(1)');
    expect(pythonOf(lines, 'loop')).toBe('for count in range(4):\n    print(2)\n    print(3)');
    expect(pythonOf(lines, 'b')).toBe('print(3)');
    const loop = linesOfBlock(lines, 'main', ['loop'])!.ranges[0]!;
    expect(blockOfLine(lines, 'main.py', loop.from)?.blockId).toBe('loop');
    expect(blockOfLine(lines, 'main.py', loop.from + 1)?.blockId).toBe('a');
    expect(blockOfLine(lines, 'main.py', loop.to + 1)?.blockId).toBe('after');
    // Above Main, and past the end: no block.
    expect(blockOfLine(lines, 'main.py', 1)).toBeNull();
    expect(blockOfLine(lines, 'main.py', 999)).toBeNull();
    expect(blockOfLine(lines, 'setup.py', 1)).toBeNull();
  });

  it('“else” is its “if”’s, and “break out of loop” is not its loop’s', () => {
    const program = openProgram([
      {
        name: 'main',
        bare: true,
        program: [
          {
            type: 'mp_forever',
            id: 'loop',
            inputs: {
              DO: {
                block: {
                  type: 'controls_if',
                  id: 'if',
                  extraState: { hasElse: true },
                  inputs: {
                    IF0: { block: { type: 'logic_boolean', id: 'yes', fields: { BOOL: 'TRUE' } } },
                    DO0: {
                      block: {
                        type: 'controls_flow_statements',
                        id: 'break',
                        fields: { FLOW: 'BREAK' },
                      },
                    },
                    ELSE: { block: print('other', 5) },
                  },
                },
              },
            },
          },
        ],
      },
    ]);
    const lines = expectLines(program);
    expect(pythonOf(lines, 'if')).toBe('if True:\n    break\nelse:\n    print(5)');
    expect(pythonOf(lines, 'break')).toBe('break');
    const { from } = linesOfBlock(lines, 'main', ['if'])!.ranges[0]!;
    expect([0, 1, 2, 3].map((i) => blockOfLine(lines, 'main.py', from + i)?.blockId)).toEqual([
      'if',
      'break',
      'if',
      'other',
    ]);
    // A value block has no lines of its own; those of the blocks it sits in are found for it.
    expect(linesOfBlock(lines, 'main', ['yes'])).toBeNull();
    expect(linesOfBlock(lines, 'main', ['yes', 'if'])?.blockId).toBe('if');
    expect(lines.values.get('main\u0000yes')).toBe('True');
  });

  it('a hat has its whole function; the start hat has Main, less the other hats’', () => {
    const program = openProgram([
      {
        name: 'main',
        bare: true,
        program: [{ type: 'mp_move', id: 'move', inputs: { AMOUNT: num(1) } }],
        blocks: [
          { ...whenHat(HUB_LEFT, [print('red', 1)]), id: 'when' },
          define('dance', ['size'], [print('step', 2)]),
        ],
      },
    ]);
    const lines = expectLines(program);
    const start = program[0]!.workspace.getBlocksByType('mp_program', false)[0]!.id;
    expect(pythonOf(lines, 'when')).toBe(
      [
        'async def when_1():',
        '    while True:',
        '        while not Button.LEFT in hub.buttons.pressed():',
        '            await wait(10)',
        '        print(1)',
        '        while Button.LEFT in hub.buttons.pressed():',
        '            await wait(10)',
      ].join('\n'),
    );
    expect(pythonOf(lines, 'red')).toBe('print(1)');
    expect(pythonOf(lines, 'def-dance')).toBe('def dance(size):\n    print(2)');
    expect(pythonOf(lines, start)).toBe(
      [
        'async def main():',
        '    await robot.straight(1 * math.pi * WHEEL_DIAMETER_MM)',
        '…',
        'try:',
        '    run_task(multitask(main(), when_1(), race=True))',
        'finally:',
        '    robot.stop()',
        '    left_wheel.stop()',
        '    right_wheel.stop()',
      ].join('\n'),
    );
  });

  it('the “set up” blocks and the wheels’ blocks have their lines in Config and Setup', () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          { type: 'mp_move_motors', id: 'motors', fields: { PORTS: 'AB' } },
          { type: 'mp_move_wheels', id: 'wheels', fields: { WHEEL: 88, TRACK: 120 } },
          { type: 'mp_move', id: 'move', inputs: { AMOUNT: num(1) } },
        ],
      },
    ]);
    const lines = expectLines(program);
    expect(pythonOf(lines, 'motors')).toBe('LEFT_WHEEL_PORT = Port.A\nRIGHT_WHEEL_PORT = Port.B');
    expect(pythonOf(lines, 'wheels')).toBe('WHEEL_DIAMETER_MM = 88\nAXLE_TRACK_MM = 120');
    const [arm] = program[0]!.workspace.getBlocksByType('mp_setup_motor', false);
    expect(pythonOf(lines, arm!.id)).toBe('ARM_PORT = Port.C\n…\narm = Motor(ARM_PORT)');
    const [setup] = program[0]!.workspace.getBlocksByType('mp_setup', false);
    expect(linesOfBlock(lines, 'main', [setup!.id])!.ranges).toHaveLength(2);
    // In a program that does not drive, the wheels' blocks make no Python at all.
    const still = openProgram([
      { name: 'main', program: [{ type: 'mp_move_motors', id: 'motors' }, print('one', 1)] },
    ]);
    expect(pythonOf(expectLines(still), 'motors')).toBeNull();
  });

  it('a block’s comment is its own, and so are the blank lines inside it, not after it', () => {
    const comment = (text: string) => ({
      icons: { comment: { text, pinned: false, height: 80, width: 160 } },
    });
    const program = openProgram([
      {
        name: 'main',
        bare: true,
        program: [
          { ...print('one', 1), ...comment('the first\nof two') },
          { ...print('two', 2), ...comment('#<0') },
          {
            type: TASKS_BLOCK,
            id: 'both',
            fields: { MODE: 'ALL' },
            extraState: { parts: 2 },
            inputs: { DO0: { block: print('left', 3) }, DO1: { block: print('right', 4) } },
          },
        ],
      },
    ]);
    const lines = expectLines(program);
    expect(pythonOf(lines, 'one')).toBe('# the first\n# of two\nprint(1)');
    expect(pythonOf(lines, 'two')).toBe('# #<0\nprint(2)');
    expect(pythonOf(lines, 'both')).toBe(
      [
        'async def part_1():',
        '    print(3)',
        '',
        'async def part_2():',
        '    print(4)',
        '',
        'await multitask(part_1(), part_2())',
      ].join('\n'),
    );
  });

  it('shared variables and calls in two tabs belong to the tab they stand in', () => {
    const shared = { name: 'score', id: 'v-score', type: SHARED_VARIABLE_TYPE };
    const change = (id: string): State => ({
      type: SHARED_BLOCKS.change,
      id,
      fields: { VAR: { id: 'v-score' } },
      inputs: { DELTA: num(1) },
    });
    const program = openProgram([
      { name: 'main', program: [change('here'), call('dance')], variables: [shared] },
      { name: 'moves', blocks: [define('dance', [], [change('there')])], variables: [shared] },
    ]);
    const lines = expectLines(program);
    expect(linesOfBlock(lines, 'main', ['here'])!.file).toBe('main.py');
    expect(linesOfBlock(lines, 'tab-moves', ['there'])!.file).toBe('moves.py');
    expect(linesOfBlock(lines, 'main', ['there'])).toBeNull();
    expect(pythonOf(lines, 'call-dance')).toBe('moves.dance()');
  });
});

describe('when it cannot be known', () => {
  it('gives nothing for a program that is no longer the blocks’', () => {
    const program = openProgram([{ name: 'main', bare: true, program: [print('one', 1)] }]);
    const before = generateTabs(program);
    program[0]!.workspace.getBlockById('one')!.dispose(true);
    expect(blockLinesOf(program, {}, before)).toBeNull();
    expect(blockLinesOf(program, {}, generateTabs(program))).not.toBeNull();
  });

  it('gives nothing when a block’s Python cannot be made, and leaves the generator as it was', () => {
    const program = openProgram([{ name: 'main', bare: true, program: [print('one', 1)] }]);
    const plain = generateTabs(program);
    const scrub = pythonGenerator['scrub_'];
    const forPrint = pythonGenerator.forBlock['mp_print']!;
    const said = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    pythonGenerator.forBlock['mp_print'] = () => {
      throw new Error('a block that fails');
    };
    try {
      expect(blockLinesOf(program, {}, plain)).toBeNull();
      expect(said).toHaveBeenCalledOnce();
    } finally {
      pythonGenerator.forBlock['mp_print'] = forPrint;
      said.mockRestore();
    }
    expect(pythonGenerator['scrub_']).toBe(scrub);
    expect(generateTabs(program).code).toBe(plain.code);
  });
});

describe('firstLines', () => {
  it('keeps so many lines, then “…”', () => {
    expect(firstLines('a\nb', 2)).toBe('a\nb');
    expect(firstLines('a\nb\nc', 2)).toBe('a\nb\n…');
    expect(firstLines(`print("${'a'.repeat(500)}")`, 2)).toMatch(/^print\("a{113}…$/);
  });
});
