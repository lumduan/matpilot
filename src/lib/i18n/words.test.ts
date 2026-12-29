import { describe, expect, it } from 'vitest';
import { UNITS } from '../learn/course';
import { ALL_LEVELS, PROJECTS } from '../learn/projects';
import { levelIdea } from '../learn/idea';
import { EN } from './en';
import { LOCALES } from './locales';
import { TH } from './th';
import { TH_WITH_ENGLISH_BLOCKS } from './th-english-blocks';
import { slotsOf, translate } from './words';

const TABLES = { en: EN, th: TH };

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

  it('keeps the Thai words for English blocks to keys of the Thai table, with its slots', () => {
    for (const [key, text] of Object.entries(TH_WITH_ENGLISH_BLOCKS)) {
      const thai = TH[key as keyof typeof TH];
      expect(thai, key).toBeDefined();
      expect(slotsOf(text).sort(), key).toEqual(slotsOf(thai).sort());
      // Each names a category of blocks outside a quote: the English toolbox's name, not the Thai.
      expect(text, key).not.toBe(thai);
      expect(text, key).toMatch(/Controller|Functions|Sensors/);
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

  it('has one short line for every unit and project on the map, in both languages', () => {
    const keys = [
      ...UNITS.map((unit) => `unit.${unit.id}.line`),
      ...PROJECTS.map((project) => `project.${project.id}.line`),
    ];
    for (const key of keys) {
      const line = EN[key as keyof typeof EN];
      expect(line, key).toBeDefined();
      expect(TH[key as keyof typeof TH], key).toBeDefined();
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
    expect(translate('en', 'nav.home', {})).toBe('Back to {name}');
  });
});
