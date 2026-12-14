import { describe, expect, it } from 'vitest';
import { translateWith, type BlockTexts } from '@/lib/blocks/language';
import { ALIKE, REFERENCE, entryId, referenceEntries } from '@/lib/blocks/reference';
import TH_BLOCKS from '@/lib/blocks/texts/th.json';
import {
  EVERY_BLOCK_TH,
  alikeEnglish,
  alikeKey,
  blockEnglish,
  categoryEnglish,
  fingerprint,
  thaiText,
  type ThaiEntry,
  type ThaiField,
} from './every-block-texts';

const THAI = /[฀-๿]/;

/** The categories' names in Thai, each part of "ขั้นสูง › สั่งงาน" on its own. */
const THAI_CATEGORIES = [
  ...new Set(
    REFERENCE.flatMap((category) => category.name.split(' › '))
      .map((part) => translateWith(TH_BLOCKS as BlockTexts, part))
      .filter((name) => THAI.test(name)),
  ),
];

/**
 * What a text quotes (“…”): the blocks' words, in the blocks' Thai since step 3 (checked by
 * src/lib/blocks/texts/quotes.test.ts), and names, which stay as they are.
 */
const quotes = (text: string) => text.match(/“[^”]*”/g) ?? [];

/** The English and its Thai, field by field, for every entry of the table. */
const pairs = [
  ...REFERENCE.map((category) => ({
    key: `categories.${category.id}`,
    from: fingerprint(categoryEnglish(category)),
    thai: EVERY_BLOCK_TH.categories[category.id],
    fields: [['about', category.about] as const],
  })),
  ...ALIKE.map((alike, index) => ({
    key: `alike.${alikeKey(index)}`,
    from: fingerprint(alikeEnglish(alike)),
    thai: EVERY_BLOCK_TH.alike[alikeKey(index)],
    fields: [['question', alike.question] as const, ['answer', alike.answer] as const],
  })),
  ...referenceEntries().map(({ block }) => ({
    key: `blocks.${entryId(block)}`,
    from: fingerprint(blockEnglish(block)),
    thai: EVERY_BLOCK_TH.blocks[entryId(block)],
    fields: [
      ['what', block.what] as const,
      ['when', block.when] as const,
      ...(block.alike ? [['alike', block.alike] as const] : []),
    ],
  })),
];

describe('Every block in Thai (ADR 0029, step 4)', () => {
  it('has every category, look-alike and block, and no other', () => {
    expect(Object.keys(EVERY_BLOCK_TH.categories).sort()).toEqual(
      REFERENCE.map((category) => category.id).sort(),
    );
    expect(Object.keys(EVERY_BLOCK_TH.alike).sort()).toEqual(
      ALIKE.map((_, i) => alikeKey(i)).sort(),
    );
    expect(Object.keys(EVERY_BLOCK_TH.blocks).sort()).toEqual(
      referenceEntries()
        .map(({ block }) => entryId(block))
        .sort(),
    );
  });

  it('was translated from the English as it is now', () => {
    // A changed English entry is listed here with its new fingerprint: translate what changed,
    // then set the entry's `from` to it.
    const changed = Object.fromEntries(
      pairs.filter((pair) => pair.thai?.from !== pair.from).map((pair) => [pair.key, pair.from]),
    );
    expect(changed).toEqual({});
  });

  it.each(pairs.map((pair) => [pair.key, pair] as const))(
    '%s is Thai, and quotes what the English quotes',
    (_, pair) => {
      for (const [field, english] of pair.fields) {
        const thai = (pair.thai as Record<string, string | undefined> | undefined)?.[field] ?? '';
        expect(thai, field).toMatch(THAI);
        // Each quote in its Thai words, or as it is when it is a name.
        expect(quotes(thai).length, field).toBeGreaterThanOrEqual(quotes(english).length);
      }
      const extra = pair.thai && 'alike' in pair.thai && !pair.fields.some(([f]) => f === 'alike');
      expect(extra, 'an alike the English does not have').toBeFalsy();
    },
  );

  it.each(pairs.map((pair) => [pair.key, pair] as const))(
    '%s names its blocks and categories in English while the blocks are English',
    (_, pair) => {
      const entry = pair.thai as ThaiEntry | undefined;
      // Each name the entry puts in English is in its field, once, and outside a quote.
      for (const [field, names] of Object.entries(entry?.englishBlocks ?? {})) {
        const text = entry?.[field as ThaiField] ?? '';
        for (const [thai, english] of Object.entries(names ?? {})) {
          expect(text.split(thai).length - 1, `${field}: ${thai}`).toBe(1);
          expect(`${thai}${english}`, `${field}: ${thai}`).not.toMatch(/[“”]/);
          expect(english, `${field}: ${thai}`).not.toBe(thai);
        }
      }
      // And no field names a category in Thai then: "หมวดเงื่อนไข", "ขั้นสูง › สั่งงาน".
      for (const [field] of pair.fields) {
        const text = thaiText(entry, field as ThaiField, false) ?? '';
        const named = THAI_CATEGORIES.filter(
          (name) =>
            text.includes(`หมวด${name}`) ||
            text.includes(`${name} ›`) ||
            text.includes(`› ${name}`),
        );
        expect(named, `${field}: ${text}`).toEqual([]);
      }
    },
  );
});
