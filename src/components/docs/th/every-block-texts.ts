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
import {
  textAsBlocksShown,
  type EntryText,
  type EveryBlockTexts,
  type TextField,
} from '../every-block-words';
import table from './every-block.json';

export * from '../every-block-words';

/** An entry's Thai as the blocks are shown. */
export const thaiText = (
  entry: EntryText | undefined,
  field: TextField,
  translated: boolean,
): string | undefined => textAsBlocksShown('th', entry, field, translated);

export const EVERY_BLOCK_TH: EveryBlockTexts = table;
