// @vitest-environment jsdom
/**
 * The Python on a block's help card (ADR 0045): a toolbox block shows what it itself makes, with
 * its own values, as Every block says it for the block it describes; a block of the program shows
 * its own lines; making an example changes nothing in the program.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { linesOfBlock, ownPython } from '../block-lines';
import { FUNCTION_BLOCKS } from '../functions';
import { blockLinesOf, generateTabs } from '../generator';
import { registerBlocks } from '../register';
import { referenceEntries, type BlockReference } from '../reference';
import { blockWords, normalise } from '../search';
import { linkTab, type ProgramTab } from '../tabs';
import { setupFlyout, type FlyoutItem } from '../toolbox';
import {
  chain,
  disposeOpened,
  num,
  openProgram,
  toolboxGroups,
  type State,
} from '../test-programs';
import { MESSAGES_CONTENTS, NAVIGATOR_CONTENTS } from '../simple-toolbox';
import { cardPython, entryOf, helpCard } from './card';
import { examplePython } from './example';
import { referenceOf } from './texts';

beforeAll(() => registerBlocks());
afterEach(() => disposeOpened());

const HATS = ['mp_program', 'mp_when'];

function toolboxItems(): FlyoutItem[] {
  return [
    ...toolboxGroups().flat(),
    ...([...NAVIGATOR_CONTENTS, ...MESSAGES_CONTENTS] as FlyoutItem[]),
    ...setupFlyout({
      devices: [],
      variableNames: { Motor: [], ColorSensor: [], UltrasonicSensor: [], ForceSensor: [] },
      hasSetupBlock: false,
    }),
  ].filter((item) => item.kind === 'block');
}

/** A program with nothing in it but its start block and the devices, and a block lying in it. */
function loose(state: State): { program: ProgramTab[]; block: Blockly.Block } {
  const program = openProgram([{ name: 'main' }]);
  const { kind: _kind, next: _next, ...own } = state;
  void [_kind, _next];
  const block = Blockly.serialization.blocks.append(
    own as unknown as Blockly.serialization.blocks.State,
    program[0]!.workspace,
  );
  return { program, block };
}

const saved = (program: ProgramTab[]) =>
  JSON.stringify(program.map((tab) => Blockly.serialization.workspaces.save(tab.workspace)));

/** The Python an entry shows, as a pattern: "…" is anything, spaces are any spaces. */
function pattern(python: string): RegExp {
  const parts = python
    .split('…')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  return new RegExp(parts.join('[\\s\\S]*?'));
}

/** Every block's names for devices, as the test program calls them (../test-programs.ts). */
const NAMES = {
  motor: 'arm',
  colour_sensor: 'eye',
  distance_sensor: 'sonar',
  touch_sensor: 'button',
};
const withDevices = (python: string) =>
  Object.entries(NAMES).reduce(
    (text, [from, to]) => text.replace(new RegExp(`\\b${from}\\b`, 'g'), to),
    python,
  );

const wordList = (text: string) => normalise(text).split(' ').filter(Boolean);

function inOrder(words: string, text: string): boolean {
  const have = wordList(text);
  let at = 0;
  for (const word of wordList(words)) {
    const found = have.indexOf(word, at);
    if (found < 0) return false;
    at = found + 1;
  }
  return true;
}

/** The toolbox block an entry describes, as ../reference.test.ts finds it. */
const itemFor = (entry: BlockReference, items: readonly FlyoutItem[]) =>
  items
    .filter((item) => item.type === entry.type && inOrder(entry.words, blockWords(item)))
    .sort((a, b) => wordList(blockWords(a)).length - wordList(blockWords(b)).length)[0];

describe('the example of a toolbox block', () => {
  it('is made for every one of them, and is Every block’s for the block it describes', () => {
    const items = toolboxItems();
    const missing: string[] = [];
    const different: string[] = [];
    let checked = 0;
    for (const { block: entry } of referenceEntries()) {
      const item = itemFor(entry, items);
      if (!item || HATS.includes(entry.type) || entry.type === 'mp_setup') continue;
      const { program, block } = loose(item as unknown as State);
      const before = saved(program);
      const python = examplePython(block);
      if (python === null) missing.push(entry.type);
      else {
        // Every block writes its two empty places as empty texts; the card as places to fill.
        const shown = entry.type === 'text_join' ? 'str(…) + str(…)' : entry.python;
        const same = [shown, withDevices(shown)].some((each) => pattern(each).test(python));
        if (!same) different.push(`${entry.type}: ${python} | ${shown}`);
        expect(python).not.toMatch(/#[<>]\d|_mp_step/);
        checked += 1;
      }
      expect(saved(program), entry.type).toBe(before);
    }
    expect(missing).toEqual([]);
    expect(different).toEqual([]);
    expect(checked).toBeGreaterThan(100);
  });

  it('has the block’s own values, not Every block’s', () => {
    const move = (fields: State, amount: number) =>
      examplePython(loose({ type: 'mp_move', fields, inputs: { AMOUNT: num(amount) } }).block);
    expect(move({ DIRECTION: 'FORWARD', UNIT: 'MM' }, 100)).toBe('robot.straight(100)');
    expect(move({ DIRECTION: 'BACKWARD', UNIT: 'MM' }, 80)).toBe('robot.straight(-80)');
    expect(move({ DIRECTION: 'FORWARD', UNIT: 'ROTATIONS' }, 1)).toBe(
      'robot.straight(1 * math.pi * WHEEL_DIAMETER_MM)',
    );
    expect(examplePython(loose({ type: 'mp_move_motors', fields: { PORTS: 'CD' } }).block)).toBe(
      'LEFT_WHEEL_PORT = Port.C\nRIGHT_WHEEL_PORT = Port.D',
    );
  });

  it('says “…” for an empty place', () => {
    expect(examplePython(loose({ type: 'mp_forever' }).block)).toBe('while True:\n    …');
    const both = { type: 'controls_if', extraState: { hasElse: true } };
    expect(examplePython(loose(both).block)).toBe('if …:\n    …\nelse:\n    …');
    expect(examplePython(loose({ type: 'mp_wait_until' }).block)).toBe(
      'while not …:\n    wait(10)',
    );
    expect(examplePython(loose({ type: 'logic_compare', fields: { OP: 'LT' } }).block)).toBe(
      '… < …',
    );
  });

  it('calls a block of your own by its name, with its tab’s from another tab', () => {
    const define = (id: string): State => ({
      type: FUNCTION_BLOCKS.define,
      id,
      fields: { NAME: 'square', [`INPUT_${id}-side`]: 'side' },
      extraState: { inputs: [{ id: `${id}-side`, name: 'side' }] },
      inputs: { DO: { block: { type: 'mp_print', inputs: { VALUE: num(1) } } } },
    });
    const call = (id: string): State => ({
      type: FUNCTION_BLOCKS.call,
      fields: { FUNC: id },
      extraState: { name: 'square', inputs: [{ id: `${id}-side`, name: 'side' }] },
      inputs: { [`ARG_${id}-side`]: num(150) },
    });
    const here = openProgram([{ name: 'main', blocks: [define('d1'), call('d1')] }]);
    const [own] = here[0]!.workspace.getBlocksByType(FUNCTION_BLOCKS.call, false);
    expect(examplePython(own!)).toBe('square(150)');
    const tabs = openProgram([
      { name: 'main', blocks: [call('d2')] },
      { name: 'moves', blocks: [define('d2')] },
    ]);
    const [from] = tabs[0]!.workspace.getBlocksByType(FUNCTION_BLOCKS.call, false);
    expect(examplePython(from!)).toBe('moves.square(150)');
    // The block of your own itself, with its real blocks.
    const [made] = here[0]!.workspace.getBlocksByType(FUNCTION_BLOCKS.define, false);
    expect(examplePython(made!)).toBe('def square(side):\n    print(1)');
  });

  it('leaves the program, its variables, its events and the generator as they were', () => {
    const { program, block } = loose({ type: 'variables_set', inputs: { VALUE: num(3) } });
    const map = program[0]!.workspace.getVariableMap();
    const variables = map.getAllVariables().length;
    const code = generateTabs(program).code;
    const events: string[] = [];
    program[0]!.workspace.addChangeListener((event) => void events.push(event.type));
    const workspaces = Blockly.common.getAllWorkspaces().length;
    expect(examplePython(block)).toMatch(/^\w+ = 3$/);
    expect(map.getAllVariables()).toHaveLength(variables);
    expect(Blockly.common.getAllWorkspaces()).toHaveLength(workspaces);
    expect(Blockly.Events.isEnabled()).toBe(true);
    expect(events).toEqual([]);
    expect(generateTabs(program).code).toBe(code);
  });
});

describe('the card of a block', () => {
  const program = () => {
    const tabs = openProgram([
      {
        name: 'main',
        bare: true,
        program: [
          {
            type: 'mp_forever',
            id: 'loop',
            inputs: {
              DO: {
                block: chain(
                  Array.from({ length: 9 }, (_, i) => ({
                    type: 'mp_print',
                    id: `p${i}`,
                    inputs: {
                      VALUE: { block: { type: 'math_number', id: `n${i}`, fields: { NUM: i } } },
                    },
                  })),
                ),
              },
            },
          },
        ],
        blocks: [{ type: 'mp_print', id: 'loose', x: 300, y: 300, inputs: { VALUE: num(7) } }],
      },
    ]);
    const plain = generateTabs(tabs);
    const lines = blockLinesOf(tabs, {}, plain)!;
    for (const tab of tabs) {
      linkTab(tab.workspace, () => tabs, {
        moveToTab: () => undefined,
        deleteSharedVariable: () => undefined,
        blockPython: (block) => {
          const own = linesOfBlock(lines, 'main', [block.id]);
          return own && ownPython(lines, own);
        },
      });
    }
    return tabs[0]!.workspace;
  };

  it('shows the lines a block of the program made, at most 8, then “…”', () => {
    const workspace = program();
    expect(cardPython(workspace.getBlockById('p3')!, 'print(…)')).toBe('print(3)');
    const loop = cardPython(workspace.getBlockById('loop')!, 'while True:\n    …').split('\n');
    expect(loop).toHaveLength(9);
    expect(loop[0]).toBe('while True:');
    expect(loop[7]).toBe('    print(6)');
    expect(loop[8]).toBe('…');
  });

  it('shows what a loose block would make', () => {
    expect(cardPython(program().getBlockById('loose')!, '')).toBe('print(7)');
  });

  it('writes names and texts as text, never as HTML', () => {
    const text = '<img src=x onerror=alert(1)>';
    const { block } = loose({
      type: 'mp_print',
      inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: text } } } },
    });
    // No pictures here: jsdom has no Element.animate.
    Element.prototype.animate ??= (() => ({})) as unknown as typeof Element.prototype.animate;
    const card = helpCard(block)!;
    expect(card.querySelector('.block-help-python')!.textContent).toContain(text);
    expect(card.querySelector('img')).toBeNull();
  });

  it('takes the entry of Every block that is the block’s own shape of “if”', () => {
    const python = (extraState?: State) => {
      const { block } = loose({ type: 'controls_if', ...(extraState ? { extraState } : {}) });
      return referenceOf('controls_if', entryOf(block))!.block.python;
    };
    expect(python()).toBe('if …:\n    …');
    expect(python({ hasElse: true })).toBe('if …:\n    …\nelse:\n    …');
    expect(python({ elseIfCount: 1, hasElse: true })).toContain('elif …');
    // Every other type has one entry.
    const types = referenceEntries().map(({ block }) => block.type);
    expect(types.filter((type, i) => types.indexOf(type) !== i)).toEqual([
      'controls_if',
      'controls_if',
    ]);
  });
});
