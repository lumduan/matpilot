/** The Docs' pages by language (./own-docs.ts): none in English, which is the site as it is built. */
import type { Locale } from '@/lib/i18n/locales';
import { SPANISH_DOCS } from './es';
import type { OwnDocs } from './own-docs';
import { THAI_DOCS } from './th';

export const OWN_DOCS: Readonly<Record<Locale, OwnDocs>> = {
  en: {},
  th: THAI_DOCS,
  es: SPANISH_DOCS,
};

/** The page at a Docs address in a language, where it has one. */
export const ownPage = (locale: Locale, href: string): OwnDocs[keyof OwnDocs] =>
  (OWN_DOCS[locale] as Readonly<Record<string, OwnDocs[keyof OwnDocs]>>)[href];
