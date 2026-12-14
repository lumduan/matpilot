/**
 * "Every block" in Thai (ADR 0029, step 4): what each block does and when to use it, the blocks
 * that look alike, and what each category is for, from src/lib/blocks/reference.ts. A quoted block
 * (“…”) reads as the block does in Thai (step 3, src/lib/blocks/texts/quotes.test.ts); the blocks'
 * own words and the categories' names on the page come from src/lib/blocks/texts/th.json.
 *
 * In Thai the blocks start in English (2026-12-14; src/lib/i18n/block-words.ts), and until they
 * are translated each text reads as the English blocks do (`thaiText`): its quoted blocks through
 * src/lib/i18n/block-quotes.ts, and the block and category names it gives outside a quote through
 * the entry's `englishBlocks`: for each field, each such Thai name (found once in the field) to
 * its words with the English blocks, such as "หมวดเงื่อนไข" to "หมวด Conditions". A new text that
 * names a category outside a quote needs one; ./every-block.test.ts fails until it has it.
 *
 * Each entry records `from`, a fingerprint of the English it was translated from:
 * ./every-block.test.ts fails, naming the entry, when that English changes, until the Thai is
 * brought up to date and `from` set to the fingerprint the test prints. An entry the table lacks
 * is shown in English.
 */
import type { ALIKE, BlockReference, ReferenceCategory } from '@/lib/blocks/reference';
import { withEnglishBlocks } from '@/lib/i18n/block-quotes';
import table from './every-block.json';

/** The fields of the entries that are words to read. */
export type ThaiField = 'about' | 'question' | 'answer' | 'what' | 'when' | 'alike';

/**
 * By field, each block or category name the field gives outside a quote, to its words while the
 * blocks are English.
 */
export type EnglishBlockNames = Readonly<
  Partial<Record<ThaiField, Readonly<Record<string, string>>>>
>;

export interface ThaiCategory {
  readonly from: string;
  readonly about: string;
  readonly englishBlocks?: EnglishBlockNames;
}

export interface ThaiAlike {
  readonly from: string;
  readonly question: string;
  readonly answer: string;
  readonly englishBlocks?: EnglishBlockNames;
}

export interface ThaiBlock {
  readonly from: string;
  readonly what: string;
  readonly when: string;
  readonly alike?: string;
  readonly englishBlocks?: EnglishBlockNames;
}

/** Any entry of the table. */
export type ThaiEntry = Partial<Record<ThaiField, string>> & {
  readonly englishBlocks?: EnglishBlockNames;
};

/**
 * An entry's text as the blocks are shown: as it is while they are Thai (`translated`), else with
 * its block and category names (`englishBlocks`) and its quoted blocks in English.
 */
export function thaiText(
  entry: ThaiEntry | undefined,
  field: ThaiField,
  translated: boolean,
): string | undefined {
  const text = entry?.[field];
  if (text === undefined || translated) return text;
  const names = Object.entries(entry?.englishBlocks?.[field] ?? {});
  const named = names.reduce((out, [thai, english]) => out.split(thai).join(english), text);
  return withEnglishBlocks('th', named);
}

export interface EveryBlockThai {
  /** By the category's id. */
  readonly categories: Readonly<Record<string, ThaiCategory>>;
  /** By the look-alike's id on the page, `alike-<n>`. */
  readonly alike: Readonly<Record<string, ThaiAlike>>;
  /** By the block's id on the page (entryId). */
  readonly blocks: Readonly<Record<string, ThaiBlock>>;
}

export const EVERY_BLOCK_TH: EveryBlockThai = table;

/** A look-alike's id on the page, and its key in the table. */
export const alikeKey = (index: number) => `alike-${index + 1}`;

/** The English an entry is translated from. */
export const categoryEnglish = (category: ReferenceCategory) => [category.about];
export const alikeEnglish = (alike: (typeof ALIKE)[number]) => [alike.question, alike.answer];
export const blockEnglish = (block: BlockReference) => [
  block.what,
  block.when,
  block.alike ?? null,
];

/** A short fingerprint of some English (FNV-1a, 32 bits, over the UTF-8 of its JSON). */
export function fingerprint(english: readonly (string | null)[]): string {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(JSON.stringify(english))) {
    hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
