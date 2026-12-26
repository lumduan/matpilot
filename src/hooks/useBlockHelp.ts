'use client';

import { useEffect } from 'react';
import {
  ENGLISH_HELP,
  referenceOf,
  setBlockHelpTexts,
  type BlockHelpTexts,
} from '@/lib/blocks/help/texts';
import { useLocale } from './useLocale';

/**
 * Gives the blocks' help cards (src/lib/blocks/help/) the words of the language the site shows:
 * an English page explains in English, a Thai page in Thai (the maintainer's ask of 2026-12-14),
 * whatever language the blocks themselves are in. The Thai is "Every block"'s
 * (src/components/docs/th/every-block.json), loaded only on a Thai page; the blocks it quotes read
 * as the blocks are shown (`thaiText`, src/lib/i18n/block-words.ts).
 */
export function useBlockHelp(): void {
  const { locale, translated, words } = useLocale();
  useEffect(() => {
    const labels = {
      what: words('blockHelp.what'),
      when: words('blockHelp.when'),
      python: words('blockHelp.python'),
      explain: words('blockHelp.explain'),
      close: words('blockHelp.close'),
      add: words('blockHelp.add'),
      hint: words('blockHelp.hint'),
      change: words('blockHelp.change'),
      ok: words('blockHelp.ok'),
      cancel: words('blockHelp.cancel'),
    };
    if (locale === 'en') {
      setBlockHelpTexts({ ...ENGLISH_HELP, labels });
      return;
    }
    let current = true;
    void import('@/components/docs/th/every-block-texts').then(
      ({ EVERY_BLOCK_TH, thaiText }) => {
        if (!current) return;
        const thai: BlockHelpTexts = {
          lang: locale,
          labels,
          of: (type, which) => {
            const found = referenceOf(type, which);
            if (!found) return null;
            const entry = EVERY_BLOCK_TH.blocks[found.id];
            return {
              what: thaiText(entry, 'what', translated) ?? found.block.what,
              when: thaiText(entry, 'when', translated) ?? found.block.when,
              python: found.block.python,
            };
          },
        };
        setBlockHelpTexts(thai);
      },
      (error: unknown) => console.error('The blocks’ help in this language could not load.', error),
    );
    return () => {
      current = false;
    };
  }, [locale, translated, words]);
}
