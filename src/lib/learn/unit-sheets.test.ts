import { describe, expect, it } from 'vitest';
import ES_SHEETS from '@/components/docs/es/unit-sheets.json';
import { fingerprint } from '@/components/docs/th/every-block-texts';
import TH_SHEETS from '@/components/docs/th/unit-sheets.json';
import EN_SHEETS from '@/components/docs/unit-sheets.json';
import { EN } from '@/lib/i18n/en';
import { ES } from '@/lib/i18n/es';
import { TH } from '@/lib/i18n/th';
import { UNITS as CARDS } from './cards';
import { UNITS, levelNumber } from './course';
import type { Level } from './level';
import { UNIT_SHEETS, isBonus, sheetFacts, type SlipIn } from './unit-sheets';

/**
 * The sheets for the teacher of each unit (ADR 0058) are true for the levels as they are. What a
 * new unit needs: its facts in ./unit-sheets.ts, its words in src/components/docs/unit-sheets.json,
 * and their Thai and Spanish in the unit-sheets.json of src/components/docs/th/ and es/.
 */
const FIELDS = ['play', 'before', 'wrong', 'slip', 'today'] as const;
const THAI = /[฀-๿]/;

type Sheet = Readonly<Record<(typeof FIELDS)[number], string>>;
const english: Readonly<Record<string, Sheet>> = EN_SHEETS;
type Translated = Readonly<Record<string, Sheet & { readonly from: string }>>;
const thai: Translated = TH_SHEETS;
const spanish: Translated = ES_SHEETS;

const ids = UNITS.map((unit) => unit.id);

/** What a level says and gives, by which a sheet's mistake is known. */
const levelAsRead = (level: Level) =>
  JSON.stringify([
    level.title,
    level.kind,
    level.story,
    level.goal,
    level.hints,
    level.program,
    level.blind ?? null,
    level.naive ?? null,
    level.steps?.map((step) => step.text) ?? null,
  ]);

/** Whether a level has the thing a mistake is said to be read from. */
const HAS: Readonly<Record<SlipIn, (level: Level) => boolean>> = {
  program: (level) => level.kind === 'fix' && level.program.length > 0,
  blind: (level) => Boolean(level.blind?.length),
  naive: (level) => Boolean(level.naive?.length),
  hint: (level) => level.hints.length > 0,
  step: (level) => Boolean(level.steps?.length),
};

describe('the sheets for the teacher of each unit (ADR 0058)', () => {
  it('has a sheet for every unit, in every language', () => {
    const missing = (sheets: object) => ids.filter((id) => !(id in sheets));
    const say = (file: string) =>
      `a new unit needs its sheet for the teacher: add it to ${file} (ADR 0058)`;
    expect(missing(UNIT_SHEETS), say('src/lib/learn/unit-sheets.ts')).toEqual([]);
    expect(missing(english), say('src/components/docs/unit-sheets.json')).toEqual([]);
    expect(missing(thai), say('src/components/docs/th/unit-sheets.json')).toEqual([]);
    expect(missing(spanish), say('src/components/docs/es/unit-sheets.json')).toEqual([]);
    for (const sheets of [UNIT_SHEETS, english, thai, spanish]) {
      expect(Object.keys(sheets).filter((id) => !ids.includes(id))).toEqual([]);
    }
    for (const id of ids) {
      expect(EN, id).toHaveProperty([`askAi.idea.${id}`]);
      expect(TH, id).toHaveProperty([`askAi.idea.${id}`]);
      expect(ES, id).toHaveProperty([`askAi.idea.${id}`]);
    }
  });

  it('names a mistake its own levels show, as they are now', () => {
    const changed: Record<string, string> = {};
    for (const unit of UNITS) {
      const sheet = UNIT_SHEETS[unit.id];
      if (!sheet) continue;
      expect(sheet.slip.length, unit.id).toBeGreaterThan(0);
      const levels = sheet.slip.map(({ level: id, in: where }) => {
        const level = unit.levels.find((each) => each.id === id);
        expect(level, `${unit.id}: no level ${id} in this unit`).toBeDefined();
        expect(HAS[where](level!), `${id} has no ${where} to read a mistake from`).toBe(true);
        return level!;
      });
      const now = fingerprint(levels.map(levelAsRead));
      if (now !== sheet.read) changed[unit.id] = now;
    }
    expect(
      changed,
      'these levels changed: read the unit’s sheet again, in every language, then set `read` in ./unit-sheets.ts to this',
    ).toEqual({});
  });

  it('leaves out the bonus levels first, then the challenges no other level leans on', () => {
    const later = UNITS.map((unit) => {
      const kept = unit.levels.filter((level) => !isBonus(level) && level.kind !== 'challenge');
      const words = kept
        .flatMap((level) => [
          level.story,
          level.goal,
          ...level.hints,
          ...(level.steps ?? []).map((step) => step.text),
        ])
        .join(' ');
      const free = unit.levels
        .filter((level) => level.kind === 'challenge' && !isBonus(level))
        .filter((level) => !new RegExp(`\\b${levelNumber(level)}\\b`).test(words))
        .map((level) => level.id);
      return [unit.id, free];
    });
    expect(
      Object.fromEntries(Object.entries(UNIT_SHEETS).map(([id, sheet]) => [id, sheet.later])),
      'set `later` in ./unit-sheets.ts to these',
    ).toEqual(Object.fromEntries(later));
  });

  it('has the bonus levels, the real robot’s and the clip for its line on time', () => {
    for (const unit of CARDS) {
      const facts = sheetFacts(unit);
      expect(facts.clip, unit.id).toMatch(/^\d:\d\d$/);
      expect(facts.slip.length, unit.id).toBe(UNIT_SHEETS[unit.id]?.slip.length);
      if (!unit.optional) expect(facts.bonus.length, unit.id).toBeGreaterThan(0);
    }
  });

  it.each(ids)('%s: asks, and does not tell', (id) => {
    for (const sheet of [english[id], thai[id], spanish[id]]) {
      expect(sheet).toBeDefined();
      for (const field of FIELDS) expect(sheet![field].trim(), `${id} ${field}`).not.toBe('');
      expect(sheet!.before, 'a question').toMatch(/\?$/);
      expect(sheet!.wrong, 'a question').toMatch(/\?$/);
      // A quoted block would tell the children which one to use.
      expect(FIELDS.map((field) => sheet![field]).join(' ')).not.toMatch(/[“”]/);
    }
    for (const field of FIELDS) {
      expect(english[id]![field], field).not.toMatch(THAI);
      expect(thai[id]![field], field).toMatch(THAI);
      expect(spanish[id]![field], field).not.toBe(english[id]![field]);
    }
  });

  it.each([
    ['Thai', thai],
    ['Spanish', spanish],
  ])('was translated into %s from the English as it is now', (language, own) => {
    const changed = Object.fromEntries(
      Object.entries(english)
        .map(([id, sheet]) => [id, fingerprint(FIELDS.map((field) => sheet[field]))] as const)
        .filter(([id, from]) => own[id]?.from !== from),
    );
    expect(
      changed,
      `this English changed: bring its ${language} up to date, then set its \`from\` to this`,
    ).toEqual({});
  });
});
