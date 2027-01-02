/**
 * The addresses built in another language than English (ADR 0048): `/th`, `/th/learn` and so on, and
 * `/es` (ADR 0061 D3), for search engines and for links given to Thai or Spanish readers. The site
 * itself is built in English at its own addresses, and every one of them shows the other languages
 * too (ADR 0029 D4); only the pages listed here have an address in each, whose built page holds that
 * language's words.
 *
 * This module imports nothing but a type: the build's scripts (plain Node.js, which strips the
 * types) read it too.
 */
import type { Locale } from './locales';

/** The languages with addresses of their own: all but English (./addresses.test.ts). */
export const ADDRESS_LOCALES = ['th', 'es'] as const satisfies readonly Locale[];

/**
 * The pages with an address in every language, in the sitemap's order: those a parent or a teacher
 * may look for, or be sent. A page here needs its page in src/app/th/ and src/app/es/, which
 * scripts/verify-export.mjs, check 13, holds the build to. Every project's page has one as well
 * (`PROJECT`).
 */
export const PAGES_IN_EVERY_LANGUAGE = [
  '/',
  '/learn',
  '/learn/projects',
  '/docs',
  '/docs/get-started',
  '/docs/teaching',
  '/docs/teaching/units',
  '/docs/grown-ups',
  '/docs/privacy',
] as const;

/** A project's page (ADR 0033): its address is in its video's description. */
const PROJECT = /^\/learn\/projects\/[a-z0-9-]+$/;

/** The language an address is built in, where it names one: `/th/learn` is Thai. */
export function addressLocale(path: string): Locale | null {
  const first = path.split('/')[1];
  return ADDRESS_LOCALES.find((locale) => locale === first) ?? null;
}

/** The page's own path, without the language: `/th/learn` is `/learn`, and `/th` is `/`. */
export function withoutLocale(path: string): string {
  const locale = addressLocale(path);
  return locale ? path.slice(locale.length + 1) || '/' : path;
}

/** Whether a page (its path without a language) has an address in every language. */
export const inEveryLanguage = (path: string): boolean =>
  (PAGES_IN_EVERY_LANGUAGE as readonly string[]).includes(path) || PROJECT.test(path);

/**
 * A link's address in a language: `/learn#unit-sure` is `/th/learn#unit-sure` in Thai. In English,
 * and for a page with no address in the language, it is the link itself: that page shows its words
 * in the reader's language anyway.
 */
export function addressIn(locale: Locale, href: string): string {
  if (!(ADDRESS_LOCALES as readonly Locale[]).includes(locale)) return href;
  const path = /^[^?#]*/.exec(href)![0];
  if (!inEveryLanguage(path)) return href;
  return `/${locale}${path === '/' ? '' : path}${href.slice(path.length)}`;
}
