/**
 * The Python a block makes, for its help card, when the block is not part of a program that runs:
 * a block in the toolbox, or one lying loose beside the program (ADR 0045). Until then the card
 * showed Every block's example (../reference.ts) for all of them, so "move forward for 100 mm"
 * showed the Python of one turn of the wheels.
 *
 * The block is copied into a small program of its own, in workspaces with no page that are thrown
 * away again: nothing is added to the program, no variable is made in it, nothing is in Undo. A
 * place for another block that is empty reads "…", as in Every block.
 */
import * as Blockly from 'blockly/core';
import { pythonGenerator } from 'blockly/python';
import { blockKey, linesOfBlock, ownPython } from '../block-lines';
import { WHEN_BLOCK } from '../events';
import { functionNames, withFunctionNames } from '../function-names';
import { FUNCTION_BLOCKS, collectFunctions } from '../functions';
import { blockLinesOf } from '../generator';
import { MAIN_TAB_ID, linkTab, programTabsOf, tabOf, type ProgramTab } from '../tabs';

type State = Blockly.serialization.blocks.State;

/** Hats whose Python is mostly that of the blocks under them: Every block's example says it. */
const HATS = new Set(['mp_program', WHEN_BLOCK]);

/** Blocks that put lines in Config, which are there only when the program drives. */
const NEEDS_A_MOVE = new Set(['mp_move_motors', 'mp_move_wheels']);

/** Blockly's reason for a block that is off because it is loose (`Events.disableOrphans`). */
const ORPHANED = 'ORPHANED_BLOCK';

/** Where a block goes in the small program: with the others, or in a stack of its own. */
function mainBlocks(state: State, isValue: boolean): State[] {
  if (state.type === 'mp_setup' || state.type === FUNCTION_BLOCKS.define) return [state];
  if (state.type.startsWith('mp_setup_')) {
    return [{ type: 'mp_setup', inputs: { DEVICES: { block: state } } }];
  }
  const step: State = isValue ? { type: 'mp_print', inputs: { VALUE: { block: state } } } : state;
  const next: State | null = NEEDS_A_MOVE.has(state.type) ? { type: 'mp_move' } : null;
  return [
    { type: 'mp_program', next: { block: next ? { ...step, next: { block: next } } : step } },
  ];
}

/** Runs `make` with "…" for every place for a block that is empty. */
function withHoles<T>(make: () => T): T {
  const g = pythonGenerator;
  const saved = (['valueToCode', 'statementToCode'] as const).map(
    (name) => [name, Object.getOwnPropertyDescriptor(g, name)] as const,
  );
  const { valueToCode, statementToCode } = g;
  try {
    g.valueToCode = function (this: typeof g, ...args) {
      return valueToCode.apply(this, args) || '…';
    };
    g.statementToCode = function (this: typeof g, ...args) {
      return statementToCode.apply(this, args) || `${this.INDENT}…\n`;
    };
    return make();
  } finally {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(g, name, descriptor);
      else Reflect.deleteProperty(g, name);
    }
  }
}

/** The Python `block` makes on its own, or null when that cannot be shown. */
export function examplePython(block: Blockly.Block): string | null {
  if (HATS.has(block.type)) return null;
  const workspaces: Blockly.Workspace[] = [];
  const wasEnabled = Blockly.Events.isEnabled();
  if (wasEnabled) Blockly.Events.disable();
  try {
    const state = Blockly.serialization.blocks.save(block, {
      addNextBlocks: false,
      doFullSerialization: true,
    });
    if (!state) return null;
    // Loose blocks are off; in the small program the block is on.
    delete state.disabledReasons;
    const names = functionNames(programTabsOf(block.workspace));
    // The tabs of the program, empty but for the block of your own this one calls.
    const tabs: ProgramTab[] = programTabsOf(block.workspace).map(({ id, name }) => {
      const workspace = new Blockly.Workspace();
      workspaces.push(workspace);
      return { id, name, workspace };
    });
    for (const tab of tabs) linkTab(tab.workspace, () => tabs, null);
    const load = (blocks: State[], workspace: Blockly.Workspace) => {
      for (const each of blocks) {
        const made = Blockly.serialization.blocks.append(each, workspace);
        for (const inside of made.getDescendants(false)) {
          for (const reason of inside.getDisabledReasons()) {
            if (reason === ORPHANED) inside.setDisabledReason(false, reason);
          }
        }
      }
    };
    if (block.type === FUNCTION_BLOCKS.call) {
      const called = collectFunctions(programTabsOf(block.workspace)).get(
        String(block.getFieldValue('FUNC')),
      );
      const define = called?.tab.workspace.getBlockById(called.id);
      const head = define && Blockly.serialization.blocks.save(define, { addInputBlocks: false });
      // From another tab it is `moves.square(200)`; from its own, `square(200)`.
      const own = called?.tab.id === tabOf(block.workspace).id;
      const target = own ? tabs[0] : tabs.find((tab) => tab.id === called?.tab.id);
      if (!head || !target) return null;
      load([head], target.workspace);
    }
    const isValue = block.outputConnection !== null;
    const main = tabs[0]!.workspace;
    load(mainBlocks(state, isValue), main);
    // A block of your own is called as the child's whole program calls it (`block2`).
    const lines = withFunctionNames(names, () => withHoles(() => blockLinesOf(tabs, {}, null)));
    if (!lines) return null;
    if (isValue) {
      return lines.values.get(blockKey({ tabId: MAIN_TAB_ID, blockId: block.id })) ?? null;
    }
    const own = linesOfBlock(lines, MAIN_TAB_ID, [block.id]);
    return own && ownPython(lines, own);
  } catch (error) {
    console.warn('The block’s example could not be made.', error);
    return null;
  } finally {
    for (const workspace of workspaces) workspace.dispose();
    if (wasEnabled) Blockly.Events.enable();
  }
}
