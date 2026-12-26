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

/** The end of the program under "when the program starts", to join a block to; none if the
 *  workspace has no such block (another tab) or the program's last block takes nothing after it. */
export function programEnd(workspace: Blockly.Workspace): Blockly.Connection | null {
  let last = workspace
    .getTopBlocks(true)
    .find((block) => block.type === 'mp_program' && block.isEnabled());
  while (last?.getNextBlock()) last = last.getNextBlock()!;
  return last?.nextConnection ?? null;
}

/**
 * Joins a loose block to the end of the program, where it fits; whether it did. The block goes to
 * its place first as a finger would have dropped it there, so Blockly's event says "drag" and it
 * snaps on with the one sound of a block dropped there (../sound-events.ts).
 */
export function joinToProgram(block: Blockly.Block): boolean {
  const end = programEnd(block.workspace);
  const top = block.previousConnection;
  if (!end || !top || top.isConnected()) return false;
  if (!block.workspace.connectionChecker.canConnect(end, top, false)) return false;
  const last = end.getSourceBlock().getRelativeToSurfaceXY();
  const now = block.getRelativeToSurfaceXY();
  block.moveBy(last.x - now.x, last.y - now.y, ['drag']);
  end.connect(top);
  return top.targetBlock() !== null;
}
