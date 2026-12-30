'use client';

import { use, type ReactNode } from 'react';
import { BuiltLocale } from '@/hooks/builtLocale';
import { fetchWords } from '@/lib/i18n/tables';

const thaiWords = fetchWords('th');

/**
 * The pages built in Thai, under `/th/` (ADR 0048). They are the site's own pages, drawn with the
 * Thai words when the site is built, so what a search engine or a chat app reads there is Thai.
 *
 * In the browser the built Thai is on the screen from the first moment, and the page starts once
 * its Thai words are in: the same file, asked for at the same time, as for a Thai reader of the
 * other addresses (src/lib/i18n/first-paint.ts).
 */
export function BuiltInThai({ children }: { children: ReactNode }) {
  use(thaiWords);
  return <BuiltLocale value="th">{children}</BuiltLocale>;
}
