import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROJECTS, projectHref } from '@/lib/learn/cards';
import {
  ADDRESS_LOCALES,
  addressIn,
  addressLocale,
  inEveryLanguage,
  PAGES_IN_EVERY_LANGUAGE,
  withoutLocale,
} from './addresses';
import { DEFAULT_LOCALE, LOCALES } from './locales';

describe('the addresses in Thai and Spanish (ADR 0048, ADR 0061)', () => {
  it('has addresses of its own for every language but English', () => {
    expect([DEFAULT_LOCALE, ...ADDRESS_LOCALES]).toEqual([...LOCALES]);
  });

  it('reads the language an address is built in', () => {
    expect(['/th', '/th/', '/th/learn'].map(addressLocale)).toEqual(['th', 'th', 'th']);
    expect(['/es', '/es/', '/es/learn'].map(addressLocale)).toEqual(['es', 'es', 'es']);
    expect(['/', '', '/learn', '/this', '/learn/th', '/en'].map(addressLocale)).toEqual(
      Array(6).fill(null),
    );
  });

  it('takes the language off an address', () => {
    expect(withoutLocale('/th')).toBe('/');
    expect(withoutLocale('/th/docs/teaching')).toBe('/docs/teaching');
    expect(withoutLocale('/es/docs/teaching')).toBe('/docs/teaching');
    expect(withoutLocale('/docs/teaching')).toBe('/docs/teaching');
  });

  it('leads to a page’s Thai address where it has one, with its place on the page', () => {
    expect(addressIn('th', '/')).toBe('/th');
    expect(addressIn('es', '/learn#unit-sure')).toBe('/es/learn#unit-sure');
    expect(addressIn('th', '/#check-title')).toBe('/th#check-title');
    expect(addressIn('th', '/learn#unit-sure')).toBe('/th/learn#unit-sure');
    expect(addressIn('th', '/docs/grown-ups#offline-title')).toBe(
      '/th/docs/grown-ups#offline-title',
    );
    for (const project of PROJECTS) {
      expect(addressIn('th', projectHref(project))).toBe(`/th${projectHref(project)}`);
    }
  });

  it('leaves the other pages their one address, and English its own', () => {
    for (const href of ['/blocks', '/robot', '/learn/moves-1', '/docs/every-block', '#top']) {
      expect(addressIn('th', href)).toBe(href);
    }
    for (const href of ['/', '/learn#unit-sure']) expect(addressIn('en', href)).toBe(href);
  });

  it('comes back to where it started', () => {
    for (const path of PAGES_IN_EVERY_LANGUAGE) {
      for (const locale of ADDRESS_LOCALES) {
        expect(addressLocale(addressIn(locale, path))).toBe(locale);
        expect(withoutLocale(addressIn(locale, path))).toBe(path);
      }
    }
  });

  it.each(ADDRESS_LOCALES)(
    'has a page in src/app/%s/ for every address on the list, and none that is not',
    (locale) => {
      const root = join('src', 'app', locale);
      const pages = (dir: string): string[] =>
        readdirSync(dir).flatMap((name) => {
          const path = join(dir, name);
          if (statSync(path).isDirectory()) return pages(path);
          return name === 'page.tsx' ? [relative(root, dir)] : [];
        });
      const paths = pages(root).map((dir) => {
        const parts = dir.split(/[\\/]/).filter((part) => !part.startsWith('('));
        return `/${parts.join('/')}`;
      });
      expect(paths.sort()).toEqual(
        [...PAGES_IN_EVERY_LANGUAGE, '/learn/projects/[project]'].sort(),
      );
    },
  );

  it('is not the address of a page or a folder of the site already', () => {
    for (const locale of ADDRESS_LOCALES) {
      expect(existsSync(join('public', locale))).toBe(false);
      expect(inEveryLanguage(`/${locale}`)).toBe(false);
    }
  });

  it('imports nothing but a type: the build’s scripts read it in plain Node.js', () => {
    const source = readFileSync(join('src', 'lib', 'i18n', 'addresses.ts'), 'utf8');
    expect(source.match(/^import .*$/gm)).toEqual(["import type { Locale } from './locales';"]);
  });
});
