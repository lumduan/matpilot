'use client';

import { usePageLanguage } from '@/hooks/useLocale';

/**
 * The page's language, for the whole page, in the root layout: `<html lang>`, and a Thai
 * visitor's words shown once they are Thai (src/hooks/useLocale.ts `usePageLanguage`).
 */
export function PageLanguage() {
  usePageLanguage();
  return null;
}
