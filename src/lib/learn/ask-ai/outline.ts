/**
 * A level's program in the words on its blocks, for the text a learner takes to an AI app of their
 * own (./prompt.ts): one line for each block, the blocks inside another one step further in.
 *
 * Why the blocks' words and not the Python: they are what the learner sees, so they can check the
 * text before they copy it and find the block the AI talks about; they are a third to a half of
 * the Python's length, which has imports, ports, setup and try/finally that no block shows; and an
 * AI reads an indented list of steps as easily as code. The words are in the language the blocks
 * are shown in, as the editor set it (../../blocks/register.ts `applyBlockLanguage`).
 *
 * Blockly is imported here, so the page loads this module only when the text is asked for.
 */
import * as Blockly from 'blockly/core';
import { loadWorkspace, registerBlocks } from '../../blocks/register';
import { linkTab, MAIN_TAB_ID, type ProgramTab } from '../../blocks/tabs';
import { MAIN_TAB_NAME } from '../../blocks/program-file';
import { DEFINE_BLOCK, PROGRAM_BLOCK, WHEN_BLOCK, type WorkspaceState } from '../program';
import type { OutlineLine, OutlinePart } from './prompt';

/** A value block's words in one line, in brackets when it holds other values, to keep the sums. */
function valueWords(block: Blockly.Block): string {
  const words = inlineWords(block);
  const holds = block.inputList.some((input) => {
    const target = input.connection?.targetBlock();
    return target && !target.isShadow();
  });
  return !block.isShadow() && (holds || block.inputList.filter((i) => i.connection).length > 1)
    ? `(${words})`
    : words;
}

/** A picture that is a button (⊕, ⊖): it changes the block, and says nothing of the program. */
const isButton = (field: Blockly.Field) =>
  field instanceof Blockly.FieldImage && field.isClickable();

/** An input's own words: its fields as the block shows them. */
const fieldWords = (input: Blockly.Input): string[] =>
  input.fieldRow
    .filter((field) => !isButton(field))
    .map((field) => field.getText())
    .filter((text) => text.trim() !== '');

/** Words joined with single spaces, none inside a quote's marks, no marks of writing direction. */
const joined = (words: readonly string[]): string =>
  words
    .join(' ')
    .replace(/[\u200e\u200f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/“ /g, '“')
    .replace(/ ”/g, '”')
    .trim();

/** Everything a block says, its values in their places. */
function inlineWords(block: Blockly.Block): string {
  return joined(
    block.inputList.flatMap((input) => {
      const target = input.connection?.targetBlock();
      const value = target ? [valueWords(target)] : input.connection ? ['…'] : [];
      return [...fieldWords(input), ...value];
    }),
  );
}

/** A block, and the blocks under it, as lines. A "C" of a block starts a line of its own. */
function stackLines(first: Blockly.Block | null, depth: number): OutlineLine[] {
  const lines: OutlineLine[] = [];
  for (let block = first; block; block = block.getNextBlock()) {
    const off = !block.isEnabled();
    let words: string[] = [];
    let said = false;
    const flush = () => {
      const text = joined(words);
      words = [];
      if (text === '' && said) return;
      lines.push({ depth, text, off });
      said = true;
    };
    for (const input of block.inputList) {
      words.push(...fieldWords(input));
      if (input.type === Blockly.inputs.inputTypes.STATEMENT) {
        flush();
        lines.push(...stackLines(input.connection?.targetBlock() ?? null, depth + 1));
      } else if (input.connection) {
        const target = input.connection.targetBlock();
        words.push(target ? valueWords(target) : '…');
      }
    }
    flush();
  }
  return lines;
}

/** Which part of a program a stack is: only the first three run. */
const partOf = (block: Blockly.Block): OutlinePart['kind'] =>
  block.type === PROGRAM_BLOCK
    ? 'start'
    : block.type === DEFINE_BLOCK
      ? 'define'
      : block.type === WHEN_BLOCK && block.isEnabled()
        ? 'when'
        : 'loose';

const ORDER: readonly OutlinePart['kind'][] = ['start', 'when', 'define', 'loose'];

/** A saved program as its blocks read, the program's own stack first; blocks that do not run last. */
export function programOutline(state: WorkspaceState): OutlinePart[] {
  registerBlocks();
  const workspace = new Blockly.Workspace();
  const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: MAIN_TAB_NAME, workspace }];
  const wasEnabled = Blockly.Events.isEnabled();
  if (wasEnabled) Blockly.Events.disable();
  try {
    linkTab(workspace, () => tabs);
    loadWorkspace(workspace, state);
    return workspace
      .getTopBlocks(true)
      .map((block) => ({ kind: partOf(block), lines: stackLines(block, 0) }))
      .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  } finally {
    if (wasEnabled) Blockly.Events.enable();
    workspace.dispose();
  }
}
