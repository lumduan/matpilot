'use client';

import { useEffect, type RefObject } from 'react';
import type { EditorHandle } from '@/lib/blocks/editor';
import { useBlockLanguage } from './useBlockLanguage';

/**
 * While the blocks are English in another language, what is said about the program is still in
 * that language, and the search still finds a block by its words in it
 * (src/lib/blocks/language.ts, `setPageTexts`). The words are loaded only then; once they are in,
 * the editor says what is wrong again.
 */
export function usePageTexts(editor: RefObject<EditorHandle | null>, ready: boolean): void {
  const { locale, blockLocale } = useBlockLanguage();
  useEffect(() => {
    if (!ready) return;
    let current = true;
    void import('@/lib/blocks/language')
      .then(async ({ loadBlockTexts, setPageTexts }) => {
        const texts = locale === blockLocale ? null : await loadBlockTexts(locale);
        if (!current) return;
        setPageTexts(locale, texts);
        editor.current?.sayAgain();
      })
      .catch((error: unknown) => console.error('The blocks’ words could not be loaded.', error));
    return () => {
      current = false;
    };
  }, [editor, ready, locale, blockLocale]);
}
