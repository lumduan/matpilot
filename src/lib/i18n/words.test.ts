import { describe, expect, it } from 'vitest';
import { LEVELS, UNITS } from '../learn/course';
import { levelIdea } from '../learn/idea';
import { EN } from './en';
import { LOCALES } from './locales';
import { slotsOf, TABLES_FOR_TESTS, translate } from './words';

describe('the words’ tables (ADR 0029)', () => {
  it('has every English key in every language, and no other', () => {
    for (const locale of LOCALES) {
      expect(Object.keys(TABLES_FOR_TESTS[locale]).sort(), locale).toEqual(Object.keys(EN).sort());
    }
  });

  it('keeps each text’s slots, by name, in every language', () => {
    for (const locale of LOCALES) {
      for (const [key, text] of Object.entries(EN)) {
        const words = TABLES_FOR_TESTS[locale][key as keyof typeof EN];
        expect(slotsOf(words).sort(), `${locale} ${key}`).toEqual(slotsOf(text).sort());
        expect(words.trim(), `${locale} ${key}`).not.toBe('');
      }
    }
  });

  it('names every Learn unit and says what it teaches', () => {
    for (const unit of UNITS) {
      expect(Object.keys(EN), unit.id).toContain(`unit.${unit.id}.title`);
      expect(Object.keys(EN), unit.id).toContain(`unit.${unit.id}.about`);
      // English is the course's own words.
      expect(EN[`unit.${unit.id}.title` as keyof typeof EN]).toBe(unit.title);
      expect(EN[`unit.${unit.id}.about` as keyof typeof EN]).toBe(unit.about);
    }
  });

  it('has the words of every idea on the map’s pictures', () => {
    for (const level of LEVELS) {
      expect(Object.keys(EN), level.id).toContain(`idea:${levelIdea(level)}`);
    }
  });

  it('fills the slots', () => {
    expect(translate('en', 'learn.unitProgress', { done: 3, of: 7 })).toBe('3 of 7');
    expect(translate('th', 'learn.unitProgress', { done: 3, of: 7 })).toBe('3 จาก 7');
    expect(translate('en', 'nav.home', {})).toBe('Back to {name}');
  });
});
