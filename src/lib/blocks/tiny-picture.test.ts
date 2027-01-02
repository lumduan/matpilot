import { describe, expect, it } from 'vitest';
import { tinyPicture } from './tiny-picture';

const LOOP = {
  blocks: {
    blocks: [
      { type: 'mp_move', x: 0, y: 0 },
      {
        type: 'mp_program',
        next: {
          block: {
            type: 'controls_repeat_ext',
            inputs: {
              TIMES: { shadow: { type: 'math_number', fields: { NUM: 4 } } },
              DO: {
                block: {
                  type: 'mp_move',
                  fields: { A: 1, B: 2 },
                  next: { block: { type: 'mp_turn' } },
                },
              },
            },
            next: { block: { type: 'mp_print' } },
          },
        },
      },
    ],
  },
};

describe('a program seen from far away', () => {
  it('has a bar for each block, what is inside a loop set in, loose blocks last', () => {
    expect(tinyPicture(LOOP)).toEqual([
      { type: 'mp_program', deep: 0, long: 1 },
      { type: 'controls_repeat_ext', deep: 0, long: 2 },
      { type: 'mp_move', deep: 1, long: 3 },
      { type: 'mp_turn', deep: 1, long: 1 },
      { type: 'mp_print', deep: 0, long: 1 },
      { type: 'mp_move', deep: 0, long: 1 },
    ]);
  });

  it('stops at the edge of the card', () => {
    expect(tinyPicture(LOOP, 3)).toHaveLength(3);
  });

  it('is empty for what is no program', () => {
    for (const nothing of [null, {}, { blocks: 1 }, { blocks: { blocks: [null, 1] } }])
      expect(tinyPicture(nothing)).toEqual([]);
  });
});
