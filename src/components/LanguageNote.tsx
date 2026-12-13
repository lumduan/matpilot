'use client';

import { useLocale } from '@/hooks/useLocale';

/**
 * Says, in a language other than English, that all of MatPilot is in it, the blocks too, and that
 * a program is the same in either language (ADR 0029, D5 step 3). Nothing in English.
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
