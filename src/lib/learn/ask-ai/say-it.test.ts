import { describe, expect, it } from 'vitest';
import { LOCALES } from '../../i18n/locales';
import { wordsFor } from '../../i18n/words';
import { MAX_THOUGHT_LENGTH } from './prompt';
import { SAW, sayIt, saysIt } from './say-it';

describe('a sentence for what the learner saw', () => {
  it('goes in, and comes out again, and leaves their own words alone', () => {
    const one = sayIt('', 'It went too far.');
    expect(one).toBe('It went too far.');
    expect(saysIt(one, 'It went too far.')).toBe(true);
    const both = sayIt('Mine. ', 'It went too far.');
    expect(both).toBe('Mine.\nIt went too far.');
    expect(sayIt(both, 'It went too far.')).toBe('Mine.');
    const three = sayIt(both, 'It turned the wrong way.');
    expect(sayIt(three, 'It went too far.')).toBe('Mine.\nIt turned the wrong way.');
  });

  it('is the learner’s own once they changed it: pressing adds it again', () => {
    expect(saysIt('It went far.', 'It went too far.')).toBe(false);
  });

  it('never makes the thinking longer than its box', () => {
    const full = 'x'.repeat(MAX_THOUGHT_LENGTH - 3);
    expect(sayIt(full, 'It went too far.')).toBe(full);
  });

  it.each(LOCALES)('has five short sentences that all fit together: %s', (locale) => {
    const words = wordsFor(locale, true);
    const said = SAW.map((each) => words(`askAi.saw.${each}.say`));
    expect(new Set(said).size).toBe(SAW.length);
    // One in another would be pressed in with it.
    for (const a of said) expect(said.filter((b) => b.includes(a))).toEqual([a]);
    expect(said.reduce(sayIt, '').split('\n')).toEqual(said);
  });
});
