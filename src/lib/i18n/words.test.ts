import { describe, expect, it } from 'vitest';
import { UNITS } from '../learn/course';
import { ALL_LEVELS, PROJECTS } from '../learn/projects';
import { levelIdea } from '../learn/idea';
import { EN } from './en';
import { ES } from './es';
import { ES_WITH_ENGLISH_BLOCKS } from './es-english-blocks';
import { LOCALES } from './locales';
import { TH } from './th';
import { TH_WITH_ENGLISH_BLOCKS } from './th-english-blocks';
import { slotsOf, translate } from './words';

const TABLES = { en: EN, th: TH, es: ES };

describe('the words’ tables (ADR 0029)', () => {
  it('has every English key in every language, and no other', () => {
    for (const locale of LOCALES) {
      expect(Object.keys(TABLES[locale]).sort(), locale).toEqual(Object.keys(EN).sort());
    }
  });

  it('keeps each text’s slots, by name, in every language', () => {
    for (const locale of LOCALES) {
      for (const [key, text] of Object.entries(EN)) {
        const words = TABLES[locale][key as keyof typeof EN];
        expect(slotsOf(words).sort(), `${locale} ${key}`).toEqual(slotsOf(text).sort());
        expect(words.trim(), `${locale} ${key}`).not.toBe('');
      }
    }
  });

  it.each([
    ['Thai', TH_WITH_ENGLISH_BLOCKS, TH],
    ['Spanish', ES_WITH_ENGLISH_BLOCKS, ES],
  ] as const)(
    'keeps the %s words for English blocks to keys of its table, with its slots',
    (_, english, table) => {
      for (const [key, text] of Object.entries(english)) {
        const words = table[key as keyof typeof EN];
        expect(words, key).toBeDefined();
        expect(slotsOf(text).sort(), key).toEqual(slotsOf(words).sort());
        // Each names a category of blocks outside a quote: the English toolbox's name, not its own.
        expect(text, key).not.toBe(words);
        expect(text, key).toMatch(/Controller|Functions|Sensors/);
      }
    },
  );

  it('names a category in English in every language that does so in another', () => {
    // A text that needs its English-blocks wording in Thai needs one in Spanish too.
    expect(Object.keys(ES_WITH_ENGLISH_BLOCKS).sort()).toEqual(
      Object.keys(TH_WITH_ENGLISH_BLOCKS).sort(),
    );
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

  it('has one short line for every unit and project on the map, in every language', () => {
    const keys = [
      ...UNITS.map((unit) => `unit.${unit.id}.line`),
      ...PROJECTS.map((project) => `project.${project.id}.line`),
    ];
    for (const key of keys) {
      const line = EN[key as keyof typeof EN];
      expect(line, key).toBeDefined();
      for (const locale of LOCALES) {
        expect(TABLES[locale][key as keyof typeof EN], `${locale} ${key}`).toBeDefined();
      }
      // One line on a phone or two: what a child reads at a glance (2026-12-29).
      expect(line.length, key).toBeLessThanOrEqual(48);
    }
  });

  it('has the words of every idea on the map’s pictures', () => {
    for (const level of ALL_LEVELS) {
      expect(Object.keys(EN), level.id).toContain(`idea:${levelIdea(level)}`);
    }
  });

  it('keeps a name in English letters apart from the Thai around it, and a Thai one not', () => {
    const inside = (zone: string) => translate('th', 'own.goal.robotInside', { zone });
    expect(inside('Green area')).toBe('หยุดให้หุ่นอยู่ใน Green area ทั้งคัน');
    expect(inside('บ้าน')).toBe('หยุดให้หุ่นอยู่ในบ้านทั้งคัน');
    expect(translate('en', 'own.goal.robotIn', { zone: 'Green area' })).not.toContain('  ');
  });

  it('fills the slots', () => {
    expect(translate('en', 'learn.unitProgress', { done: 3, of: 7 })).toBe('3 of 7');
    expect(translate('th', 'learn.unitProgress', { done: 3, of: 7 })).toBe('3 จาก 7');
    expect(translate('es', 'learn.unitProgress', { done: 3, of: 7 })).toBe('3 de 7');
    expect(translate('en', 'nav.home', {})).toBe('Back to {name}');
  });
});
