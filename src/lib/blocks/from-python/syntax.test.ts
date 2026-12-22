/** Texts in quotes: read and written as MicroPython reads them (the simulation's, in Node). */
import { describe, expect, it } from 'vitest';
import { runResultOnTestMat } from '../../sim/expect-runs';
import { quoteText } from '../generator';
import { decodeString } from './syntax';

/** The characters MicroPython finds in each of these strings. */
async function charactersOf(literals: readonly string[]): Promise<number[][]> {
  const code = literals.map((each) => `print([ord(c) for c in ${each}])\n`).join('');
  const { events, end } = await runResultOnTestMat(code);
  expect(end).toEqual({ reason: 'finished' });
  return events.map((event) => JSON.parse(event.text) as number[]);
}
const codes = (text: string | null) => [...(text ?? '')].map((char) => char.codePointAt(0));

describe('a text in quotes', () => {
  it('is read as MicroPython reads it, every escape', async () => {
    const literals = [
      String.raw`'\a\b\t\n\v\f\r'`,
      String.raw`'\0|\7|\07|\101|\1012|\778'`,
      String.raw`"\x41\x7f\u0e01\U0001f680"`,
      String.raw`'\'\"\\ \q \8'`,
      String.raw`r'\n\x41'`,
      "'one\\\ntwo'",
      "'''two\nlines'''",
    ];
    expect(await charactersOf(literals)).toEqual(literals.map((each) => codes(decodeString(each))));
  });

  it('is written so that MicroPython reads the same text', async () => {
    const texts = [
      [...Array(32).keys(), 127].map((code) => String.fromCharCode(code)).join('1'),
      `\\\r\\\n\\`,
      `it's "all" \\'\r"`,
      'é ไทย 🚀',
      '',
    ];
    const literals = texts.map(quoteText);
    for (const each of literals) expect(each).not.toMatch(/\p{Cc}/u);
    expect(await charactersOf(literals)).toEqual(texts.map(codes));
    expect(literals.map(decodeString)).toEqual(texts);
  });

  it('is not read when it is no text', () => {
    for (const each of [
      String.raw`'\x4'`,
      String.raw`'\u12'`,
      String.raw`'\U00110000'`,
      String.raw`'\ud83d'`,
      String.raw`'\N{DASH}'`,
      `b'x'`,
      `f'x'`,
    ]) {
      expect(decodeString(each), each).toBeNull();
    }
  });
});
