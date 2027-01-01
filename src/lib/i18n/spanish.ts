/** Everything the site says in Spanish, one file for the page to load (./tables.ts; ADR 0061). */
import ES_QUOTES from '../blocks/texts/es-quotes.json';
import { ES } from './es';
import { ES_WITH_ENGLISH_BLOCKS } from './es-english-blocks';
import type { LanguageWords } from './tables';

export const SPANISH: LanguageWords = {
  file: 'matpilot-words-file:es',
  words: ES,
  withEnglishBlocks: ES_WITH_ENGLISH_BLOCKS,
  quotes: ES_QUOTES,
};
