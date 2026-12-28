import { beforeAll, describe, expect, it } from 'vitest';
import {
  FUNCTION_NAME_EXAMPLE,
  FUNCTION_NAME_MAX_LENGTH,
  INPUT_NAME_EXAMPLE,
  INPUT_NAME_MAX_LENGTH,
} from './functions';
import { checkName, type NameRules } from './name-check';
import { registerBlocks } from './register';
import { cleanPythonName, isReservedName } from './tabs';

/** Rules among `taken`: numbered as a function's, refused as an input's. */
const rules = (taken: string[], what: NameRules['taken'], maxLength = 30): NameRules => ({
  maxLength,
  free: (name) => {
    if (!taken.includes(name)) return name;
    for (let n = 2; ; n += 1) if (!taken.includes(`${name}${n}`)) return `${name}${n}`;
  },
  taken: what,
  example: 'go_forward',
});

const FUNCTION = rules(['go', 'go2', 'my_long'], 'numbered');
const INPUT = rules(['speed'], 'refused', 20);

beforeAll(() => registerBlocks());

describe('a name as it is typed', () => {
  it('is the text itself when it can be', () => {
    for (const text of ['go_forward', 'Dance', 'x', 'step2', ' turn ']) {
      expect(checkName(text, FUNCTION), text).toMatchObject({
        ok: true,
        name: text.trim(),
        why: null,
      });
    }
  });

  it('says a name needs English letters', () => {
    for (const text of ['เดินหน้า', 'まえ', 'أمام', 'вперёд', 'เดิน 2', '!', '']) {
      expect(checkName(text, FUNCTION), text).toEqual({
        ok: false,
        why: 'letters',
        wanted: '',
        offer: null,
      });
    }
  });

  it('says a name starts with a letter', () => {
    for (const text of ['2', '12 3', '_', '4-4']) {
      expect(checkName(text, FUNCTION), text).toMatchObject({ ok: false, why: 'start' });
    }
  });

  it('offers a name like one Python or the program uses, that is free', () => {
    expect(checkName('round', FUNCTION)).toEqual({
      ok: false,
      why: 'reserved',
      wanted: 'round',
      offer: 'my_round',
    });
    // my_long is another block's already.
    expect(checkName('long', FUNCTION)).toMatchObject({ why: 'reserved', offer: 'my_long2' });
    expect(checkName('robot', INPUT)).toMatchObject({ why: 'reserved', offer: 'my_robot' });
  });

  it('gives a function whose name is taken a number, and says so', () => {
    expect(checkName('go', FUNCTION)).toEqual({
      ok: true,
      name: 'go3',
      why: 'taken',
      wanted: 'go',
    });
  });

  it('refuses an input’s name the block already has, and offers one with a number', () => {
    expect(checkName('speed', INPUT)).toEqual({
      ok: false,
      why: 'taken',
      wanted: 'speed',
      offer: 'speed2',
    });
  });

  it('says what the name will be when it is not what was typed', () => {
    const cases: [string, string, string][] = [
      ['เดิน run', 'run', 'letters'],
      ['Dance!', 'Dance', 'letters'],
      ['2 steps', 'steps', 'start'],
      ['turn left', 'turn_left', 'spaces'],
      ['turn-left', 'turn_left', 'spaces'],
      ['a'.repeat(31), 'a'.repeat(30), 'long'],
    ];
    for (const [text, name, why] of cases) {
      expect(checkName(text, FUNCTION), text).toMatchObject({ ok: true, name, why });
    }
  });

  it('allows what was allowed before the note, and nothing more', () => {
    // The validators' own rule until 2026-12-27 (./functions.ts).
    const before = (text: string, by: NameRules) => {
      const name = cleanPythonName(text, by.maxLength);
      if (name === '' || isReservedName(name)) return null;
      const free = by.free(name);
      return free !== name && by.taken === 'refused' ? null : free;
    };
    const texts = [
      ...['go', 'go2', 'go!', 'speed', 'speed 2', 'long', 'Long', 'หมุน', 'หมุน go', '9', '9a'],
      ...['_a', 'for', 'for ', 'form', 'print', 'wait', 'hub', 'robot', 'stop', 'a b-c', 'é', ''],
      ...['x'.repeat(19), 'x'.repeat(21), 'x'.repeat(40), 'my_long', 'None', 'none', 'ｇｏ'],
    ];
    for (const by of [FUNCTION, INPUT]) {
      for (const text of texts) {
        const check = checkName(text, by);
        expect(check.ok ? check.name : null, text).toBe(before(text, by));
      }
    }
  });

  it('shows examples and offers that are names themselves', () => {
    const plain = (max: number) => rules([], 'numbered', max);
    for (const [name, max] of [
      [FUNCTION_NAME_EXAMPLE, FUNCTION_NAME_MAX_LENGTH],
      [INPUT_NAME_EXAMPLE, INPUT_NAME_MAX_LENGTH],
    ] as const) {
      expect(checkName(name, plain(max))).toMatchObject({ ok: true, name, why: null });
    }
    for (const word of ['long', 'controller_pressed', 'ZeroDivisionError', 'if']) {
      const check = checkName(word, plain(20));
      const offer = check.ok ? null : check.offer;
      expect(offer, word).toMatch(/^my_/);
      expect(checkName(offer!, plain(20)), word).toMatchObject({
        ok: true,
        name: offer,
        why: null,
      });
    }
  });
});
