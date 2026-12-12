'use client';

import { Fragment, type ReactNode } from 'react';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';

/**
 * Words of the language shown (ADR 0029), for a page built on the server: `<Say k="home.title" />`.
 * A `{slot}` in the words is filled with the node given for it, so a link or a bold word keeps its
 * place in any language: `<Say k="home.step2.text" slots={{ link: <a href="#x">…</a> }} />`.
 */
export function Say({
  k,
  slots = {},
}: {
  k: WordKey;
  slots?: Readonly<Record<string, ReactNode>>;
}) {
  const words = useWords();
  const text = words(k);
  const parts = text.split(/\{([a-zA-Z]+)\}/);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <Fragment key={index}>{part in slots ? slots[part] : `{${part}}`}</Fragment>
        ) : (
          part
        ),
      )}
    </>
  );
}
