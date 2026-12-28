/** Everything the site says in Thai, one file for the page to load (./tables.ts). */
import TH_QUOTES from '../blocks/texts/th-quotes.json';
import type { LanguageWords } from './tables';
import { TH } from './th';
import { TH_WITH_ENGLISH_BLOCKS } from './th-english-blocks';

export const THAI: LanguageWords = {
  file: 'matpilot-words-file:th',
  words: TH,
  withEnglishBlocks: TH_WITH_ENGLISH_BLOCKS,
  quotes: TH_QUOTES,
};
