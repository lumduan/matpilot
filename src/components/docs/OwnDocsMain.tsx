'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useHoldWords, useLocale } from '@/hooks/useLocale';
import { withoutLocale } from '@/lib/i18n/addresses';
import type { Locale } from '@/lib/i18n/locales';

/**
 * A Docs page at its Thai or Spanish address (ADR 0048, ADR 0061), built in that language: `children`
 * is its twin there, a text of its own (./th/, ./es/), with no other language in it to change to. So
 * a reader who chose another with the language button goes on to the page's English address, which
 * shows every language, with the words hidden until it is there. Nobody is sent on for what their
 * device says: only that choice, or the words' file missing, shows another language here.
 */
export function OwnDocsMain({ built, children }: { built: Locale; children: ReactNode }) {
  const { locale } = useLocale();
  const path = usePathname();
  const router = useRouter();
  const leaving = locale !== built;
  useHoldWords(leaving);
  useEffect(() => {
    if (!leaving) return;
    router.replace(`${withoutLocale(path)}${window.location.search}${window.location.hash}`);
  }, [leaving, path, router]);
  return <main className="docs-main">{children}</main>;
}
