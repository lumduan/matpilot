'use client';

import type { ReactNode } from 'react';
import { useLocale } from '@/hooks/useLocale';

/**
 * Part of a page in the language shown (ADR 0029): `children` is the English, built on the server
 * as before; `th` is shown instead once the page knows Thai is chosen.
 */
export function ByLocale({ children, th }: { children: ReactNode; th: ReactNode }) {
  const { locale } = useLocale();
  return <>{locale === 'th' ? th : children}</>;
}
