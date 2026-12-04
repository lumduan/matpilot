import { pythonGenerator } from 'blockly/python';
import { describe, expect, it } from 'vitest';
import { registerBlocks } from '../blocks/register';
import { isReservedName } from '../blocks/tabs';
import { FUNCTION_NAME, RESERVED_NAMES, functionNameProblem } from './own-names';

describe('the names of a made level’s blocks of your own', () => {
  it('keep every name the Python generator keeps for itself', () => {
    registerBlocks();
    const words = (pythonGenerator as unknown as { RESERVED_WORDS_: string }).RESERVED_WORDS_;
    const missing = words
      .split(',')
      .filter((word) => FUNCTION_NAME.test(word) && !RESERVED_NAMES.has(word));
    expect(missing).toEqual([]);
    for (const name of RESERVED_NAMES) expect(isReservedName(name), name).toBe(true);
  });

  it('are a Python name of the level’s own', () => {
    expect(functionNameProblem('go_round', ['count'])).toBeNull();
    expect(functionNameProblem('Go', [])).toMatch(/start with a small letter/);
    expect(functionNameProblem('line_up', [])).toMatch(/already uses/);
    expect(functionNameProblem('count', ['count'])).toMatch(/another of the level’s/);
  });
});
