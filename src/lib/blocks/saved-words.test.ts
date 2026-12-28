import { describe, expect, it } from 'vitest';
import { applyBlockLanguage, ENGLISH_BLOCKS } from './register';
import { savedBlocks, savedBlocksIn } from './saved-words';

const PROGRAM = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: 'mp_program',
        id: 'start',
        next: {
          block: {
            type: 'mp_move',
            id: 'go',
            fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
            inputs: { AMOUNT: { shadow: { type: 'math_number', fields: { NUM: 300 } } } },
          },
        },
      },
    ],
  },
};

describe('the blocks of a program that is not in the editor', () => {
  it('says what each block is, by its id, and nothing of the numbers in them', () => {
    const blocks = savedBlocks(PROGRAM);
    expect([...blocks.keys()]).toEqual(['start', 'go']);
    expect(blocks.get('go')).toEqual({ type: 'mp_move', words: 'move forward for 300 mm' });
  });

  it('says it in the language the blocks are shown in', async () => {
    const [thai] = (await savedBlocksIn([PROGRAM], 'th', () => true))!;
    expect(thai!.get('go')!.words).toMatch(/[ก-๙].*300/);
    applyBlockLanguage(ENGLISH_BLOCKS);
  });

  it('leaves the language alone when it is no longer wanted', async () => {
    expect(await savedBlocksIn([PROGRAM], 'th', () => false)).toBeNull();
    expect(savedBlocks(PROGRAM).get('go')!.words).toBe('move forward for 300 mm');
  });
});
