'use client';

import { Icon } from '@/components/Icon';
import { useBlockLanguage } from '@/hooks/useBlockLanguage';
import { useWords } from '@/hooks/useLocale';

/**
 * "Translate into Thai" beside the blocks (the maintainer's ask of 2026-12-14; ADR 0029 D5 step 3
 * as amended): the blocks start in English in every language, and this shows their words in the
 * language shown, or back in English. Only in a language other than English: an English page has
 * no button. The choice is kept in this browser (src/lib/i18n/block-words.ts) and holds on every
 * page with blocks; the program and its Python stay the same.
 */
export function BlockWordsButton() {
  const words = useWords();
  const { canTranslate, translated, setTranslated } = useBlockLanguage();
  if (!canTranslate) return null;
  return (
    <button
      type="button"
      className={`button button-small block-words-button${translated ? '' : ' block-words-translate'}`}
      onClick={() => setTranslated(!translated)}
      title={words(translated ? 'blockWords.englishTitle' : 'blockWords.translateTitle')}
      data-testid="block-words"
      data-translated={translated}
    >
      <Icon name="translate" />
      <span className="button-words">
        {words(translated ? 'blockWords.english' : 'blockWords.translate')}
      </span>
    </button>
  );
}
