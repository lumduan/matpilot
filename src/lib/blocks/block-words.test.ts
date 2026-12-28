import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { blockWords } from './block-words';
import { registerBlocks } from './register';

const words = (state: Blockly.serialization.blocks.State, empty?: string) => {
  const workspace = new Blockly.Workspace();
  try {
    return blockWords(Blockly.serialization.blocks.append(state, workspace), empty);
  } finally {
    workspace.dispose();
  }
};

beforeAll(() => registerBlocks());

describe('a block’s words', () => {
  it('are what it says, never the words of its ⊕ and ⊖', () => {
    const shadow = { shadow: { type: 'math_number', fields: { NUM: 2 } } };
    const run = { type: 'mp_motor_run_for', fields: { PORT: 'C' }, inputs: { AMOUNT: shadow } };
    expect(words(run)).toBe('motor C run clockwise for 2 rotations');
    // Inside another block too.
    expect(words({ type: 'mp_forever', inputs: { DO: { block: run } } })).toContain(
      'motor C run clockwise for 2 rotations',
    );
    for (const type of ['mp_at_once', 'mp_switch', 'mp_motor_start']) {
      expect(words({ type })).not.toMatch(/\b(Add a|Remove the)\b/);
    }
  });

  it('mark a place with nothing in it', () => {
    expect(words({ type: 'mp_print' })).toBe('print …');
    expect(words({ type: 'mp_print' }, '?')).toBe('print ?');
  });
});
