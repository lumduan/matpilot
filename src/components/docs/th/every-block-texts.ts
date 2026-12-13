/**
 * "Every block" in Thai (ADR 0029, step 4): what each block does and when to use it, the blocks
 * that look alike, and what each category is for, from src/lib/blocks/reference.ts. A quoted block
 * (“…”) reads as the block does in Thai (step 3, src/lib/blocks/texts/quotes.test.ts); the blocks'
 * own words and the categories' names on the page come from src/lib/blocks/texts/th.json.
 *
 * Each entry records `from`, a fingerprint of the English it was translated from:
 * ./every-block.test.ts fails, naming the entry, when that English changes, until the Thai is
 * brought up to date and `from` set to the fingerprint the test prints. An entry the table lacks
 * is shown in English.
 */
import type { ALIKE, BlockReference, ReferenceCategory } from '@/lib/blocks/reference';
import table from './every-block.json';

export interface ThaiCategory {
  readonly from: string;
  readonly about: string;
}

export interface ThaiAlike {
  readonly from: string;
  readonly question: string;
  readonly answer: string;
}

export interface ThaiBlock {
  readonly from: string;
  readonly what: string;
  readonly when: string;
  readonly alike?: string;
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
