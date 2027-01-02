import { describe, expect, it } from 'vitest';
import { hasProgram, solutionWorkspace } from '../learn/level';
import { ALL_LEVELS } from '../learn/projects';
import { SHARE_LIMITS } from '../share/part';
import { FILE_BLOCKS, countBlocks } from './count-blocks';
import { LOAD_LIMITS } from './upgrade';

const tab = (...blocks: object[]) => ({ workspace: { blocks: { blocks } } });

describe('the blocks of a saved program', () => {
  it('are counted in every tab, under, inside and as values, with the parts of an if or a list', () => {
    const wait = {
      type: 'mp_wait_seconds',
      inputs: { SECONDS: { shadow: { type: 'math_number' } } },
    };
    const choice = {
      type: 'controls_if',
      extraState: { elseIfCount: 2 },
      inputs: { DO0: { block: wait } },
      next: { block: wait },
    };
    expect(countBlocks([tab(choice), tab(wait, wait)], 100)).toBe(1 + 2 + 2 + 2 + 4);
    expect(countBlocks([{ workspace: {} }, tab()], 100)).toBe(0);
  });

  it('are counted under a shadow too, which Blockly makes as it makes a block', () => {
    let stack: object = { type: 'mp_sound_beep' };
    for (let n = 0; n < 99; n += 1) stack = { type: 'mp_sound_beep', next: { shadow: stack } };
    expect(countBlocks([tab(stack)], 1000)).toBe(100);
  });

  it('stop being counted past the limit, and no state of a file breaks the counting', () => {
    const many = tab(...Array.from({ length: 9000 }, () => ({ type: 'mp_beep' })));
    expect(countBlocks([many], 10)).toBe(11);
    const odd = [
      { workspace: { blocks: { blocks: [null, 3, 'x', [], { next: 7, inputs: [null, 4] }] } } },
      { workspace: { blocks: { blocks: 'x' } } },
      { workspace: { blocks: null } },
    ];
    expect(countBlocks(odd as never, 100)).toBe(1);
  });

  it('are far fewer in the biggest program of the course than a link or a file may hold', () => {
    expect(FILE_BLOCKS).toBe(LOAD_LIMITS.blocks);
    const most = Math.max(
      ...ALL_LEVELS.map((level) =>
        hasProgram(level) ? countBlocks([{ workspace: solutionWorkspace(level) }], FILE_BLOCKS) : 0,
      ),
    );
    expect(most).toBeGreaterThan(20);
    expect(most).toBeLessThan(SHARE_LIMITS.blocks / 4);
  });
});
