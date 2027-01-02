/**
 * The shape of "Every block"'s words in a language other than English (./th/every-block.json,
 * ./es/every-block.json), and how a text of it reads as the blocks are shown. Apart from the
 * tables, so that a page in one language does not load another's.
 */
import type { ALIKE, BlockReference, ReferenceCategory } from '@/lib/blocks/reference';
import { withEnglishBlocks } from '@/lib/i18n/block-quotes';
import type { Locale } from '@/lib/i18n/locales';

/** The fields of the entries that are words to read. */
export type TextField = 'about' | 'question' | 'answer' | 'what' | 'when' | 'alike';

/**
 * By field, each block or category name the field gives outside a quote, to its words while the
 * blocks are English.
 */
export type EnglishBlockNames = Readonly<
  Partial<Record<TextField, Readonly<Record<string, string>>>>
>;

export interface CategoryText {
  readonly from: string;
  readonly about: string;
  readonly englishBlocks?: EnglishBlockNames;
}

export interface AlikeText {
  readonly from: string;
  readonly question: string;
  readonly answer: string;
  readonly englishBlocks?: EnglishBlockNames;
}

export interface BlockText {
  readonly from: string;
  readonly what: string;
  readonly when: string;
  readonly alike?: string;
  readonly englishBlocks?: EnglishBlockNames;
}

/** Any entry of the table. */
export type EntryText = Partial<Record<TextField, string>> & {
  readonly englishBlocks?: EnglishBlockNames;
};

/**
 * An entry's text as the blocks are shown: as it is while they speak its language (`translated`),
 * else with its block and category names (`englishBlocks`) and its quoted blocks in English.
 */
export function textAsBlocksShown(
  locale: Locale,
  entry: EntryText | undefined,
  field: TextField,
  translated: boolean,
): string | undefined {
  const text = entry?.[field];
  if (text === undefined || translated) return text;
  const names = Object.entries(entry?.englishBlocks?.[field] ?? {});
  const named = names.reduce((out, [own, english]) => out.split(own).join(english), text);
  return withEnglishBlocks(locale, named);
}

export interface EveryBlockTexts {
  /** By the category's id. */
  readonly categories: Readonly<Record<string, CategoryText>>;
  /** By the look-alike's id on the page, `alike-<n>`. */
  readonly alike: Readonly<Record<string, AlikeText>>;
  /** By the block's id on the page (entryId). */
  readonly blocks: Readonly<Record<string, BlockText>>;
}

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
