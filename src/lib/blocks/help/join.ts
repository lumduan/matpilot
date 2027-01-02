/**
 * Where "Add to the program" on a touch screen's help card puts a block (./sheet.ts): at the end
 * of the program under "when the program starts", joined, as a child means it (proposed
 * 2026-12-26). Before, the block landed below all the others, loose, and a program
 * with a loose block does not run it: a beginner on a phone then had to find out how to drag it
 * on. A block that nothing joins on top of (another "when …", a value, a block of your own's
 * definition), or a program that ends for good (repeat forever), leaves it loose as before.
 *
 * No DOM here, so tests run it without a page.
 */
import * as Blockly from 'blockly/core';

/** The last block under "when the program starts" (that block itself, when nothing is). */
function lastOfProgram(workspace: Blockly.Workspace): Blockly.Block | undefined {
  let last = workspace
    .getTopBlocks(true)
    .find((block) => block.type === 'mp_program' && block.isEnabled());
  while (last?.getNextBlock()) last = last.getNextBlock()!;
  return last;
}

/** The end of the program under "when the program starts", to join a block to; none if the
 *  workspace has no such block (another tab) or the program's last block takes nothing after it. */
export const programEnd = (workspace: Blockly.Workspace): Blockly.Connection | null =>
  lastOfProgram(workspace)?.nextConnection ?? null;

/** Where the next block goes inside `block`: its first empty place, else after what is in its last
 *  one, or inside that when it has an empty place of its own. None for a block that holds no others. */
function insideOf(block: Blockly.Block): { at: Blockly.Connection; empty: boolean } | null {
  const mouths = block.inputList.flatMap(({ type, connection }) =>
    type === Blockly.inputs.inputTypes.STATEMENT && connection ? [connection] : [],
  );
  const empty = mouths.find((mouth) => !mouth.targetBlock());
  if (empty) return { at: empty, empty: true };
  let last = mouths.at(-1)?.targetBlock();
  if (!last) return null;
  while (last.getNextBlock()) last = last.getNextBlock()!;
  const deeper = insideOf(last);
  if (deeper?.empty) return deeper;
  return last.nextConnection ? { at: last.nextConnection, empty: false } : null;
}

/**
 * Inside the block the program ends with, when that one holds others ("repeat", "if"): a child who
 * has just added a "repeat" by touch means the next block to go in it as often as under it, so the
 * card asks (proposed 2027-01-02). Before, every block went under it, and the loop stayed empty.
 */
export function programInside(workspace: Blockly.Workspace): Blockly.Connection | null {
  const last = lastOfProgram(workspace);
  return (last && insideOf(last)?.at) ?? null;
}

/** Whether a toolbox block, still in the toolbox, would fit at `at`. */
export const fitsAt = (at: Blockly.Connection | null, block: Blockly.Block): boolean =>
  at !== null &&
  block.previousConnection !== null &&
  at.getSourceBlock().workspace.connectionChecker.doTypeChecks(at, block.previousConnection);

/**
 * Joins a loose block to the end of the program, or inside the block that ends it, where it fits;
 * whether it did. The block goes to
 * its place first as a finger would have dropped it there, so Blockly's event says "drag" and it
 * snaps on with the one sound of a block dropped there (../sound-events.ts).
 */
export function joinToProgram(block: Blockly.Block, inside = false): boolean {
  const end = (inside ? programInside : programEnd)(block.workspace);
  const top = block.previousConnection;
  if (!end || !top || top.isConnected()) return false;
  if (!block.workspace.connectionChecker.canConnect(end, top, false)) return false;
  const last = end.getSourceBlock().getRelativeToSurfaceXY();
  const now = block.getRelativeToSurfaceXY();
  block.moveBy(last.x - now.x, last.y - now.y, ['drag']);
  end.connect(top);
  return top.targetBlock() !== null;
}
