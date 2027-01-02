'use client';

import type { ReactNode } from 'react';
import { useLocale } from '@/hooks/useLocale';

/**
 * Part of a page in the language shown (ADR 0029): `children` is the English, built on the server
 * as before; `th` and `es` are shown instead once the page knows that language is chosen. Where
 * there is no `es` yet, the English is marked as English, for the voices that read a page out.
 */
export function ByLocale({
  children,
  th,
  es,
}: {
  children: ReactNode;
  th: ReactNode;
  es?: ReactNode;
}) {
  const { locale } = useLocale();
  if (locale === 'th') return <>{th}</>;
  if (locale === 'es') return es ? <>{es}</> : <div lang="en">{children}</div>;
  return <>{children}</>;
}
