/**
 * The blocks quoted in a language's texts, as the blocks read (ADR 0029, D5 step 3 as amended on
 * 2026-12-14; ./block-words.ts). The Thai texts quote each block (“…”) in Thai, as the translated
 * blocks read: the site's words (./th.ts), the Learn levels' words (../learn/texts/th/) and the
 * Docs (src/components/docs/th/). While the blocks are English, each such quote is shown as the
 * English block reads instead, from `src/lib/blocks/texts/th-quotes.json`: the Thai quote, with its
 * spaces made single, to the English one. A quote the table lacks (not a block: a sign on a mat, a
 * page's name) stays as it is; src/lib/blocks/texts/quotes.test.ts fails when a Thai quote of a
 * block has no English there.
 *
 * Framework-agnostic and pure: the caller says whether the blocks are translated.
 */
import TH_QUOTES from '../blocks/texts/th-quotes.json';
import type { Locale } from './locales';

/** Each language's quotes of its blocks, by their words in it, to the English blocks' words. */
export const BLOCK_QUOTES: Readonly<Partial<Record<Locale, Readonly<Record<string, string>>>>> = {
  th: TH_QUOTES,
};

/** A quote's words with each run of spaces (a line break in the Docs' source too) as one. */
export const quoteKey = (words: string): string => words.replace(/\s+/g, ' ').trim();

/** A text of `locale` with each block it quotes as the English block reads. */
export function withEnglishBlocks(locale: Locale, text: string): string {
  const table = BLOCK_QUOTES[locale];
  if (!table || !text.includes('“')) return text;
  return text.replace(/“([^“”]*)”/g, (whole, words: string) => {
    const english = table[quoteKey(words)];
    return english === undefined ? whole : `“${english}”`;
  });
}

/**
 * A text of `locale` as the blocks are shown: as it is when they speak `locale` (or it is
 * English), else with its quoted blocks in English.
 */
export const asBlocksShown = (locale: Locale, translated: boolean, text: string): string =>
  translated || locale === 'en' ? text : withEnglishBlocks(locale, text);
