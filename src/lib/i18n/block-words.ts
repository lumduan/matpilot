/**
 * Whether the blocks speak the language shown (the maintainer's ask of 2026-12-14; ADR 0029 D5,
 * step 3 as amended): in every language the blocks start in English, as they always were, and the
 * "Translate into Thai" button beside the blocks (src/components/BlockWordsButton.tsx) shows their
 * words in the language shown. English shows no button, and its blocks are always English.
 *
 * Everything that names a block follows this choice, not the language alone: the blocks
 * themselves (src/hooks/useBlockLanguage.ts), and the quotes of blocks in the site's words, the
 * Learn levels' words and the Docs (./block-quotes.ts).
 *
 * Kept in this browser and read as the language is (./store.ts): the same in every tab, and still
 * working where storage is blocked (the choice then lasts for this page).
 */
import type { Locale } from './locales';

/** Where the button's choice is kept: `translated`, or nothing for the English blocks. */
export const BLOCK_WORDS_STORAGE_KEY = 'matpilot.blockWords.v1';

const TRANSLATED = 'translated';

const listeners = new Set<() => void>();
/** This page's own choice, so the button still works where storage is blocked. */
let chosen: boolean | null = null;

/** True when the blocks are to speak the language shown; English (false) until chosen. */
export function blocksTranslated(): boolean {
  if (typeof window === 'undefined') return false;
  if (chosen !== null) return chosen;
  try {
    return window.localStorage.getItem(BLOCK_WORDS_STORAGE_KEY) === TRANSLATED;
  } catch {
    return false;
  }
}

/** The button's choice, kept in this browser. */
export function chooseBlocksTranslated(translated: boolean): void {
  chosen = translated;
  try {
    if (translated) window.localStorage.setItem(BLOCK_WORDS_STORAGE_KEY, TRANSLATED);
    else window.localStorage.removeItem(BLOCK_WORDS_STORAGE_KEY);
  } catch {
    // Not remembered; it still holds on this page.
  }
  for (const listener of [...listeners]) listener();
}

/** Hears every change of the choice, this page's or another tab's. */
export function subscribeBlockWords(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === BLOCK_WORDS_STORAGE_KEY) {
      chosen = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The language the blocks speak: the language shown when they are translated, else English. */
export const blockLocaleFor = (locale: Locale, translated: boolean): Locale =>
  translated ? locale : 'en';
