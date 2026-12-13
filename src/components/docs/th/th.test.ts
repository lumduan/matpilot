import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EN } from '@/lib/i18n/en';
import { TH } from '@/lib/i18n/th';
import { DOC_PAGES, pageAboutKey, pageTitleKey } from '../pages';
import { THAI_DOCS } from './index';

const ROOT = process.cwd();
const HERE = join(ROOT, 'src', 'components', 'docs', 'th');
const THAI = /[฀-๿]/;

/** The pages with no Thai yet (ADR 0029 step 4): Every block's words are its blocks' reference. */
const STILL_ENGLISH: readonly string[] = ['/docs/every-block'];

/** The English files whose words the Docs show, beside the pages: each needs a Thai twin too. */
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

/** Each Thai file here, with the English files it says it was translated from. */
const THAI_FILES = readdirSync(HERE)
  .filter((name) => name.endsWith('.tsx'))
  .map((name) => {
    const source = readFileSync(join(HERE, name), 'utf8');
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

describe('the Docs in Thai (ADR 0029, step 4)', () => {
  it('names every page in both languages, the English as the list has it', () => {
    for (const page of DOC_PAGES) {
      expect(EN[pageTitleKey(page)], page.href).toBe(page.title);
      expect(EN[pageAboutKey(page)], page.href).toBe(page.about);
      expect(TH[pageTitleKey(page)], page.href).toMatch(THAI);
      expect(TH[pageAboutKey(page)], page.href).toMatch(THAI);
    }
  });

  it('has every page in Thai but those still in English', () => {
    expect(Object.keys(THAI_DOCS).sort()).toEqual(
      DOC_PAGES.map((page) => page.href)
        .filter((href) => !STILL_ENGLISH.includes(href))
        .sort(),
    );
    for (const href of Object.keys(THAI_DOCS)) {
      const name = href === '/docs' ? 'start' : href.split('/').pop();
      expect(existsSync(join(HERE, `${name}.tsx`)), href).toBe(true);
    }
  });

  it.each(THAI_FILES.map((file) => [file.name, file] as const))(
    '%s says what it was translated from, and it has not changed since',
    (_, file) => {
      expect(file.from.length, `${file.name}: no "// from: <path> <fingerprint>" line`).toBe(1);
      expect(file.source).toMatch(THAI);
      for (const from of file.from) {
        // A changed English page fails here: translate what changed, then set this fingerprint.
        expect(from.fingerprint, `${file.name}: ${from.path} changed since it was translated`).toBe(
          fingerprint(read(from.path)),
        );
      }
    },
  );

  it('has a Thai twin for every English page and shared part it shows', () => {
    const translated = new Set(THAI_FILES.flatMap((file) => file.from.map((from) => from.path)));
    const pages = Object.keys(THAI_DOCS).map((href) =>
      href === '/docs' ? 'src/app/(site)/docs/page.tsx' : `src/app/(site)${href}/page.tsx`,
    );
    expect([...pages, ...SHARED].filter((path) => !translated.has(path))).toEqual([]);
  });

  it.each(THAI_FILES.map((file) => [file.name, file] as const))(
    '%s keeps the English ids, pictures, marks and links',
    (_, file) => {
      const english = structure(read(file.from[0]!.path));
      const thai = structure(file.source);
      expect(thai.ids, 'ids').toEqual(english.ids);
      expect(thai.shots, 'pictures and their marks').toEqual(english.shots);
      expect(thai.links, 'links').toEqual(english.links);
      expect(thai.linkValues, 'links').toEqual(english.linkValues);
    },
  );
});
