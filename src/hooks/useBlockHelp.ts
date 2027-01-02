'use client';

import { useEffect } from 'react';
import {
  ENGLISH_HELP,
  referenceOf,
  setBlockHelpTexts,
  type BlockHelpTexts,
} from '@/lib/blocks/help/texts';
import { textAsBlocksShown } from '@/components/docs/every-block-words';
import type { Locale } from '@/lib/i18n/locales';
import { useLocale } from './useLocale';

/** A block's words in "Every block", by its id there, as the blocks are shown. */
type EveryBlockText = (
  id: string,
  field: 'what' | 'when',
  translated: boolean,
) => string | undefined;

/** "Every block" in a language other than English, loaded only on a page in it. */
async function loadEveryBlock(locale: Exclude<Locale, 'en'>): Promise<EveryBlockText> {
  const table =
    locale === 'th'
      ? (await import('@/components/docs/th/every-block-texts')).EVERY_BLOCK_TH
      : (await import('@/components/docs/es/every-block-texts')).EVERY_BLOCK_ES;
  return (id, field, translated) => textAsBlocksShown(locale, table.blocks[id], field, translated);
}

/**
 * Gives the blocks' help cards (src/lib/blocks/help/) the words of the language the site shows:
 * an English page explains in English, a Thai page in Thai (the maintainer's ask of 2026-12-14),
 * whatever language the blocks themselves are in. The words are "Every block"'s
 * (src/components/docs/th/every-block.json, and es/), and the blocks they quote read as the blocks
 * are shown (`textAsBlocksShown`, src/lib/i18n/block-words.ts).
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
      addInside: words('blockHelp.addInside'),
      addBelow: words('blockHelp.addBelow'),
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
    void loadEveryBlock(locale).then(
      (text) => {
        if (!current) return;
        const own: BlockHelpTexts = {
          lang: locale,
          labels,
          of: (type, which) => {
            const found = referenceOf(type, which);
            if (!found) return null;
            return {
              what: text(found.id, 'what', translated) ?? found.block.what,
              when: text(found.id, 'when', translated) ?? found.block.when,
              python: found.block.python,
            };
          },
        };
        setBlockHelpTexts(own);
      },
      (error: unknown) => console.error('The blocks’ help in this language could not load.', error),
    );
    return () => {
      current = false;
    };
  }, [locale, translated, words]);
}
