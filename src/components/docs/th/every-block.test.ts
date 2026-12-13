import { describe, expect, it } from 'vitest';
import { ALIKE, REFERENCE, entryId, referenceEntries } from '@/lib/blocks/reference';
import {
  EVERY_BLOCK_TH,
  alikeEnglish,
  alikeKey,
  blockEnglish,
  categoryEnglish,
  fingerprint,
} from './every-block-texts';

const THAI = /[฀-๿]/;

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
});
