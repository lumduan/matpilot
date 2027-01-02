/**
 * "Every block" in Spanish (ADR 0061): what each block does and when to use it, for the blocks'
 * help cards, in the shape of ../every-block-words.ts. Each
 * entry's `from` is the fingerprint of the English it was written from: ./every-block.test.ts
 * fails, naming the entry, when that English changes.
 */
import type { EveryBlockTexts } from '../every-block-words';
import table from './every-block.json';

export const EVERY_BLOCK_ES: EveryBlockTexts = table;
