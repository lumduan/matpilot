'use client';

import { createContext } from 'react';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';

/**
 * The language the page around it is built in: English, but for the pages under `/th/` (ADR 0048),
 * which src/components/BuiltIn.tsx puts in Thai. `useLocale` starts in it, as the built page's words
 * are in it.
 */
export const BuiltLocale = createContext<Locale>(DEFAULT_LOCALE);
