import { describe, expect, it } from 'vitest';
import { checkName, type NameRules } from './name-check';
import { cleanOwnName, isOwnName } from './own-name';

/** Rules among `taken`: numbered as a function's, refused as an input's. */
const rules = (taken: string[], what: NameRules['taken'], maxLength = 30): NameRules => ({
  maxLength,
  free: (name) => {
    if (!taken.includes(name)) return name;
    for (let n = 2; ; n += 1) if (!taken.includes(`${name}${n}`)) return `${name}${n}`;
  },
  taken: what,
  example: 'names.exampleBlock',
});

const FUNCTION = rules(['go', 'go2', 'หมุน'], 'numbered');
const INPUT = rules(['speed'], 'refused', 20);

describe('a name as it is typed', () => {
  it('is the text itself, in any language, with spaces and signs, Python’s own words too', () => {
    for (const text of [
      ...['go_forward', 'Dance!', 'x', 'step 2', '2 steps', 'long', 'robot', 'print'],
      ...['เดินหน้า', 'ยก แขน 2', 'まえ', 'أمام', 'вперёд', '🤖', 'नमस्ते'],
    ]) {
      expect(checkName(` ${text} `, FUNCTION), text).toEqual({
        ok: true,
        name: text,
        why: null,
        wanted: text,
      });
    }
  });

  it('is none when there is nothing to read', () => {
    for (const text of ['', '   ', '\n', '\u200b', '\u202e', '\u200d', '\ufe0f \u200c']) {
      expect(checkName(text, FUNCTION), JSON.stringify(text)).toEqual({
        ok: false,
        why: 'empty',
        wanted: '',
        offer: null,
      });
    }
  });

  it('gives a function whose name is taken a number, and says so', () => {
    expect(checkName('go', FUNCTION)).toEqual({
      ok: true,
      name: 'go3',
      why: 'taken',
      wanted: 'go',
    });
    expect(checkName('หมุน', FUNCTION)).toMatchObject({ name: 'หมุน2', why: 'taken' });
  });

  it('refuses an input’s name the block already has, and offers one with a number', () => {
    expect(checkName('speed', INPUT)).toEqual({
      ok: false,
      why: 'taken',
      wanted: 'speed',
      offer: 'speed2',
    });
  });

  it('is cut at the longest a name may be, and says so', () => {
    expect(checkName('ก'.repeat(31), FUNCTION)).toMatchObject({
      name: 'ก'.repeat(30),
      why: 'long',
    });
    expect(checkName('ก'.repeat(30), FUNCTION)).toMatchObject({ why: null });
  });
});

describe('a name’s letters', () => {
  it('are kept whole, in one form, on one line, and none of them hidden', () => {
    // A letter of two parts in the computer is never cut in the middle.
    expect(cleanOwnName('🤖'.repeat(5), 3)).toBe('🤖🤖🤖');
    expect(cleanOwnName('cafe\u0301', 20)).toBe('caf\u00e9');
    expect(cleanOwnName('a\t b\r\nc\u0000d', 20)).toBe('a b c d');
    expect(cleanOwnName('ab\u202ecd\u2066\ufeff', 20)).toBe('abcd');
    // The marks that join letters are part of some languages' words, and of some pictures.
    expect(cleanOwnName('क्\u200dष 👩\u200d🔧', 20)).toBe('क्\u200dष 👩\u200d🔧');
    expect(isOwnName('ยก แขน', 20)).toBe(true);
    for (const text of ['', ' a', 'a  b', 'ab\u202e', 'abc'.repeat(7)]) {
      expect(isOwnName(text, 20), JSON.stringify(text)).toBe(false);
    }
  });
});
