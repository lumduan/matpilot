/**
 * The Docs in each language but English (ADR 0029 step 4, ADR 0061 D3): each page and shared part is
 * the twin of an English one, with its ids, pictures, marks and links, and names the English it was
 * translated from with a fingerprint.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EN } from '@/lib/i18n/en';
import { ES } from '@/lib/i18n/es';
import { LOCALES, type Locale } from '@/lib/i18n/locales';
import { TH } from '@/lib/i18n/th';
import { OWN_DOCS } from './own';
import { DOC_PAGES, pageAboutKey, pageTitleKey } from './pages';

const ROOT = process.cwd();

/** The languages with Docs of their own, each with what its words show that English's do not. */
const LANGUAGES = [
  { locale: 'th', table: TH, looks: /[\u0e00-\u0e7f]/ },
  { locale: 'es', table: ES, looks: /\b(?:el|la|los|las|un|una|de|que|para)\b/ },
] as const;

/** The pages a language does not have yet: a new page may start in English, listed here. */
const STILL_ENGLISH: Readonly<Record<(typeof LANGUAGES)[number]['locale'], readonly string[]>> = {
  th: [],
  es: [],
};

/** The English files whose words the Docs show, beside the pages: each needs its twins too. */
const SHARED = [
  'src/components/docs/BlocksBasics.tsx',
  'src/components/docs/PybricksCredit.tsx',
  'src/components/docs/PybricksInstall.tsx',
  'src/components/docs/PybricksInstallEv3.tsx',
  'src/components/docs/PlaceDiagrams.tsx',
];

/** A file's fingerprint: its text with spaces collapsed, so that reflowing it changes nothing. */
const fingerprint = (text: string) =>
  createHash('sha256')
    .update(text.replace(/[ \t\r\n]+/g, ' ').trim())
    .digest('hex')
    .slice(0, 12);

const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const folderOf = (locale: Locale) => join(ROOT, 'src', 'components', 'docs', locale);

/** Each file of a language, with the English files it says it was translated from. */
const filesOf = (locale: Locale) =>
  readdirSync(folderOf(locale))
    .filter((name) => name.endsWith('.tsx'))
    .map((name) => {
      const source = readFileSync(join(folderOf(locale), name), 'utf8');
      const from = [...source.matchAll(/^\/\/ from: (\S+) ([0-9a-f]{12})$/gm)].map((match) => ({
        path: match[1]!,
        fingerprint: match[2]!,
      }));
      return { name, source, from };
    });

/** What must stay the same in both languages: ids, pictures and their marks, and links. */
function structure(source: string) {
  const all = (pattern: RegExp) => [...source.matchAll(pattern)].map((match) => match[1]!);
  return {
    ids: all(/\b(?:id|aria-labelledby)="([^"]+)"/g).sort(),
    shots: [...source.matchAll(/<Shot\b([\s\S]*?)\/>/g)].map((match) => {
      const name = /name="([^"]+)"/.exec(match[1]!)?.[1] ?? '';
      const marks = [...match[1]!.matchAll(/at: '([^']+)'/g)].map((at) => at[1]!);
      return `${name}: ${marks.join(' ')}`;
    }),
    links: [...new Set(all(/\bhref="([^"]+)"/g))].sort(),
    linkValues: [...new Set(all(/\bhref=\{([^}]+)\}/g))].sort(),
  };
}

it('has Docs of its own in every language but English', () => {
  expect(['en', ...LANGUAGES.map(({ locale }) => locale)]).toEqual([...LOCALES]);
  expect(Object.keys(OWN_DOCS.en)).toEqual([]);
});

describe.each(LANGUAGES)('the Docs in $locale', ({ locale, table, looks }) => {
  const HERE = folderOf(locale);
  const FILES = filesOf(locale);
  const DOCS = OWN_DOCS[locale];

  it('names every page in both languages, the English as the list has it', () => {
    for (const page of DOC_PAGES) {
      expect(EN[pageTitleKey(page)], page.href).toBe(page.title);
      expect(EN[pageAboutKey(page)], page.href).toBe(page.about);
      expect(table[pageTitleKey(page)], page.href).toBeTruthy();
      expect(table[pageAboutKey(page)], page.href).not.toBe(page.about);
    }
  });

  it('has every page but those still in English', () => {
    expect(Object.keys(DOCS).sort()).toEqual(
      DOC_PAGES.map((page) => page.href)
        .filter((href) => !STILL_ENGLISH[locale].includes(href))
        .sort(),
    );
    for (const href of Object.keys(DOCS)) {
      const name = href === '/docs' ? 'start' : href.split('/').pop();
      expect(existsSync(join(HERE, `${name}.tsx`)), href).toBe(true);
    }
  });

  it.each(FILES.map((file) => [file.name, file] as const))(
    '%s says what it was translated from, and it has not changed since',
    (_, file) => {
      expect(file.from.length, `${file.name}: no "// from: <path> <fingerprint>" line`).toBe(1);
      expect(file.source).toMatch(looks);
      for (const from of file.from) {
        // A changed English page fails here: translate what changed, then set this fingerprint.
        expect(from.fingerprint, `${file.name}: ${from.path} changed since it was translated`).toBe(
          fingerprint(read(from.path)),
        );
      }
    },
  );

  it('has a twin for every English page and shared part it shows', () => {
    const translated = new Set(FILES.flatMap((file) => file.from.map((from) => from.path)));
    const pages = Object.keys(DOCS).map((href) =>
      href === '/docs' ? 'src/app/(site)/docs/page.tsx' : `src/app/(site)${href}/page.tsx`,
    );
    expect([...pages, ...SHARED].filter((path) => !translated.has(path))).toEqual([]);
  });

  it.each(FILES.map((file) => [file.name, file] as const))(
    '%s keeps the English ids, pictures, marks and links',
    (_, file) => {
      const english = structure(read(file.from[0]!.path));
      const own = structure(file.source);
      expect(own.ids, 'ids').toEqual(english.ids);
      expect(own.shots, 'pictures and their marks').toEqual(english.shots);
      expect(own.links, 'links').toEqual(english.links);
      expect(own.linkValues, 'links').toEqual(english.linkValues);
    },
  );
});
