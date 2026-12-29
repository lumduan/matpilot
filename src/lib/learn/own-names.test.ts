import { describe, expect, it } from 'vitest';
import {
  functionNameProblem,
  isFunctionName,
  isVariableName,
  variableNameProblemSaid,
} from './own-names';

describe('the names of a made level’s blocks of your own and variables', () => {
  it('are any text, in any language, Python’s own words too', () => {
    for (const name of [
      'go_round',
      'go round',
      'Go',
      'เลี้ยวกลับ',
      'まわる',
      'line_up',
      'for',
      '2 x',
    ]) {
      expect(functionNameProblem(name, ['count']), name).toBeNull();
    }
    expect(isVariableName('ระยะทาง')).toBe(true);
  });

  it('are one line, not too long, with something to read', () => {
    expect(functionNameProblem('', [])).toMatch(/at most 20 letters/);
    expect(isFunctionName('ก'.repeat(20))).toBe(true);
    expect(isFunctionName('ก'.repeat(21))).toBe(false);
    expect(isVariableName('ก'.repeat(17))).toBe(false);
    for (const name of [' go', 'go\nround', 'go\u202eback', '\u200b', 'a  b']) {
      expect(isFunctionName(name), JSON.stringify(name)).toBe(false);
    }
  });

  it('are each of their own in a level, capital letters or not', () => {
    expect(functionNameProblem('ระยะ', ['ระยะ'])).toMatch(/another of the level’s/);
    expect(functionNameProblem('Count', ['count'])).toMatch(/another of the level’s/);
    expect(variableNameProblemSaid('count', ['Count'])).toMatchObject({ key: 'own.name.taken' });
  });
});
