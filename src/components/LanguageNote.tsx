'use client';

import { useLocale } from '@/hooks/useLocale';

/**
 * Says, in a language other than English, that all of MatPilot is in it, that the blocks start in
 * English and the button beside them translates them, and that a program is the same in either
 * language (ADR 0029, D5 step 3, as amended on 2026-12-14). Nothing in English.
 */
export function LanguageNote() {
  const { locale, words } = useLocale();
  if (locale === 'en') return null;
  return (
    <p className="notice" lang={locale} data-testid="language-note">
      {words('home.later')}
    </p>
  );
}
