'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useHoldWords, useLocale } from '@/hooks/useLocale';
import { withoutLocale } from '@/lib/i18n/addresses';

/**
 * A Docs page at its Thai address (ADR 0048): `children` is its Thai twin, a text of its own
 * (./th/), with no English in it to change to. So a reader who chose English with the language
 * button goes on to the page's English address, with the words hidden until it is there. Nobody
 * is sent on for what their device says: only that choice, or the Thai words' file missing, shows
 * another language than Thai here.
 */
export function ThaiDocsMain({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const path = usePathname();
  const router = useRouter();
  const leaving = locale !== 'th';
  useHoldWords(leaving);
  useEffect(() => {
    if (!leaving) return;
    router.replace(`${withoutLocale(path)}${window.location.search}${window.location.hash}`);
  }, [leaving, path, router]);
  return <main className="docs-main">{children}</main>;
}
