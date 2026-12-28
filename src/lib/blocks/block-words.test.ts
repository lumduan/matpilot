import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { blockLine, blockWords } from './block-words';
import { registerBlocks } from './register';

const words = (
  state: Blockly.serialization.blocks.State,
  empty?: string,
  say: typeof blockWords = blockWords,
) => {
  const workspace = new Blockly.Workspace();
  try {
    return say(Blockly.serialization.blocks.append(state, workspace), empty);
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

  it('stop at the blocks inside it, for its own line', () => {
    const two = { shadow: { type: 'math_number', fields: { NUM: 2 } } };
    const run = { type: 'mp_motor_run_for', fields: { PORT: 'C' }, inputs: { AMOUNT: two } };
    const repeat = { type: 'controls_repeat_ext', inputs: { TIMES: two, DO: { block: run } } };
    expect(words(repeat, undefined, blockLine)).toBe('repeat 2 times do');
    const compare = {
      type: 'logic_compare',
      fields: { OP: 'LT' },
      inputs: { A: two, B: { block: { type: 'math_number', fields: { NUM: 5 } } } },
    };
    const both = {
      type: 'controls_ifelse',
      inputs: { IF0: { block: compare }, DO0: { block: run } },
    };
    expect(words(both, undefined, blockLine)).toBe('if 2 < 5 do');
    expect(words({ type: 'mp_forever' }, undefined, blockLine)).toBe('repeat forever');
    // A block with nothing inside it, and a place in it with nothing in it.
    expect(words(run, undefined, blockLine)).toBe(words(run));
    expect(words({ type: 'controls_if' }, undefined, blockLine)).toBe('if … do');
  });
});
