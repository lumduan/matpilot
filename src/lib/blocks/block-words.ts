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

/**
 * A block's own line: its words up to the blocks inside it ("repeat 4 times do"). A block that holds
 * no blocks has only that one line, and says what `blockWords` says.
 */
export function blockLine(block: Blockly.Block, empty = '…'): string {
  const mouth = block.inputList.findIndex(
    (input) => input.type === Blockly.inputs.inputTypes.STATEMENT,
  );
  if (mouth < 0) return blockWords(block, empty);
  return (
    block.inputList
      .slice(0, mouth + 1)
      .flatMap((input) => {
        const inside = input.type === Blockly.inputs.inputTypes.STATEMENT ? null : input.connection;
        const value = inside?.targetBlock();
        return [
          ...input.fieldRow
            .filter((field) => !(field instanceof Blockly.FieldImage && field.isClickable()))
            .map((field) => field.getText()),
          ...(inside ? [value ? blockWords(value, empty) : empty] : []),
        ];
      })
      .join(' ')
      // The marks of writing direction that a comparison's sign has around it.
      .replace(/[\u200e\u200f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  );
}
