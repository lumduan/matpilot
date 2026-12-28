/** A block named by what it says, for a message about it. */
import * as Blockly from 'blockly/core';

/**
 * A block's words as it shows them, in one line ("move ↑ for 100 mm"), `empty` where a place in it
 * has nothing. Its ⊕ and ⊖ are buttons, with words of their own for a screen reader ("Add a motor:
 * they turn at the same time"): they are no part of what the block says.
 */
export function blockWords(block: Blockly.Block, empty = '…'): string {
  let text = block.toString(undefined, empty);
  for (const each of block.getDescendants(false)) {
    for (const field of each.inputList.flatMap((input) => input.fieldRow)) {
      if (field instanceof Blockly.FieldImage) text = text.replace(field.getText(), '');
    }
  }
  // Blockly puts a value block's words in brackets, with spaces inside them: "( go )".
  return text.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();
}
