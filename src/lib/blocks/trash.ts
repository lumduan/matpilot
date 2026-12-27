/**
 * The bar nobody sees over the toolbox's first block (found 2026-12-27, on a phone, in every
 * browser): pressed in its upper half, the first block of a Learn level did nothing.
 *
 * Blockly's bin has a flyout of its own, for the blocks thrown away. It is made shut, but its
 * scrollbar is left shown: `Flyout.init` makes the scrollbar and calls `hide()`, which does nothing
 * for a flyout that is not open yet, and so never tells the scrollbar (Blockly 13.5.0,
 * core/flyout_base.ts; https://github.com/RaspberryPiFoundation/blockly). The bar has no length
 * until the bin is first opened, so the browser gives its `<svg>` the default size, 300 px by the
 * bar's 25 px on a touch screen, at the top left corner of the blocks and above the toolbox
 * (z-index 30). It is empty, so it cannot be seen, and a finger on it reaches no block.
 *
 * Opening the bin shows the bar and shutting it hides it again, as Blockly means it to
 * (`setVisible`): this only does what the first `hide()` left out.
 */
import type * as Blockly from 'blockly/core';

/** Hides the scrollbar of the bin's flyout while the bin is shut; called once, after `inject`. */
export function hideShutBinScrollbar(workspace: Blockly.WorkspaceSvg): void {
  const flyout = workspace.trashcan?.flyout;
  if (!flyout || flyout.isVisible()) return;
  flyout.getWorkspace().scrollbar?.setContainerVisible(false);
}
