/**
 * The Thai Docs name the blocks as the blocks read (the maintainer's ask of 2026-12-14;
 * ../BlockQuotes.tsx): in Thai the blocks start in English, and until they are translated every
 * Thai page and shared part reads as the English blocks do. Each is drawn twice here, with the
 * blocks in English and in Thai.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  Children,
  Fragment,
  createElement,
  isValidElement,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TH_QUOTES from '@/lib/blocks/texts/th-quotes.json';
import { quoteKey } from '@/lib/i18n/block-quotes';
import { englishBlocks } from '../BlockQuotes';
import { THAI_DOCS } from './index';

/** The button's choice, as the pages read it through useLocale. */
const choice = vi.hoisted(() => ({ translated: false }));

vi.mock('@/hooks/useLocale', async () => {
  const { wordsFor } = await import('@/lib/i18n/words');
  const words = () => wordsFor('th', choice.translated);
  return {
    useLocale: () => ({
      locale: 'th',
      choose: () => {},
      words: words(),
      translated: choice.translated,
    }),
    useWords: words,
  };
});

afterEach(() => {
  choice.translated = false;
});

const HERE = join(process.cwd(), 'src', 'components', 'docs', 'th');
const THAI = /[฀-๿]/;

/**
 * A block's or category's Thai name that the Docs also put in bold for something else: หยุด, the Stop
 * button; มอเตอร์ and เซนเซอร์, tabs of the Robots page.
 */
const BOLD_ELSEWHERE = new Set(['หยุด', 'มอเตอร์', 'เซนเซอร์']);

/** The quotes of blocks the table puts in English: its Thai quotes, by their words. */
const TABLE = TH_QUOTES as Readonly<Record<string, string>>;
const BLOCK_QUOTES = Object.keys(TABLE).filter((key) => THAI.test(key));

type Part = { readonly name: string; readonly load: () => Promise<ComponentType> };

/** Every Thai page, and every shared part the pages draw. */
const PARTS: readonly Part[] = [
  ...Object.entries(THAI_DOCS).map(([href, load]) => ({
    name: href,
    load: async () => (await load()).default,
  })),
  ...(
    [
      ['BlocksBasicsTh', () => import('./BlocksBasicsTh')],
      ['PybricksInstallTh', () => import('./PybricksInstallTh')],
      ['PybricksInstallEv3Th', () => import('./PybricksInstallEv3Th')],
      ['PybricksCreditTh', () => import('./PybricksCreditTh')],
      ['EdgeDiagramTh', () => import('./PlaceDiagramsTh')],
      ['BetweenDiagramTh', () => import('./PlaceDiagramsTh')],
      ['JunctionDiagramTh', () => import('./PlaceDiagramsTh')],
      ['LineUpDiagramTh', () => import('./PlaceDiagramsTh')],
      ['WallDiagramTh', () => import('./PlaceDiagramsTh')],
    ] as const
  ).map(([name, load]) => ({
    name,
    load: async () => (await load())[name as never] as ComponentType,
  })),
];

const unescape = (html: string) =>
  html
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&');

const escape = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');

/** A drawn page's words: its text, and its pictures' alt texts and other labels. */
function wordsOf(html: string): string {
  const labels = [...html.matchAll(/\s(?:alt|title|aria-label)="([^"]*)"/g)].map((m) => m[1]!);
  return unescape([html.replace(/<[^>]*>/g, ''), ...labels].join('\n'));
}

/** The quotes of a drawn page, each by its words (spaces made single). */
const quotesOf = (html: string) =>
  [...wordsOf(html).matchAll(/“([^“”]*)”/g)].map((match) => quoteKey(match[1]!));

async function draw(part: Part, translated: boolean): Promise<string> {
  choice.translated = translated;
  return renderToStaticMarkup(createElement(await part.load()));
}

// Each page is imported and drawn the first time it is checked: on a busy machine the first can
// take longer than Vitest's 5 s (it once failed the preview's build so, 2026-12-14).
describe(
  'the Thai Docs with the blocks in English, and in Thai (2026-12-14)',
  { timeout: 60_000 },
  () => {
    it('has the table and the pages to check', () => {
      expect(BLOCK_QUOTES.length).toBeGreaterThan(100);
      expect(PARTS.length).toBeGreaterThan(Object.keys(THAI_DOCS).length);
    });

    it.each(PARTS.map((part) => [part.name, part] as const))(
      '%s quotes each block in English while the blocks are English',
      async (_, part) => {
        const thai = await draw(part, true);
        const english = await draw(part, false);
        const table = new Set(BLOCK_QUOTES);
        // No quote of a block stays in Thai.
        expect(quotesOf(english).filter((quote) => table.has(quote))).toEqual([]);
        // Each Thai quote of a block is its English instead.
        const shown = new Set(quotesOf(english));
        const missing = quotesOf(thai)
          .filter((quote) => table.has(quote))
          .filter((quote) => !shown.has(quoteKey(TABLE[quote]!)));
        expect(missing).toEqual([]);
      },
    );

    it('names each block and category in Bk and Bw as the blocks read', async () => {
      const sources = readdirSync(HERE)
        .filter((name) => name.endsWith('.tsx'))
        .map((name) => readFileSync(join(HERE, name), 'utf8'))
        .join('\n');
      const names = (tag: 'Bk' | 'Bw') =>
        [
          ...sources.matchAll(
            new RegExp(`<${tag}\\s+en="([^"]*)"(\\s+spaced)?\\s*>([\\s\\S]*?)</${tag}>`, 'g'),
          ),
        ].map((match) => ({
          en: match[1]!,
          thai: match[3]!.replace(/\s+/g, ' ').trim(),
        }));
      const bold = names('Bk');
      const plain = names('Bw');
      expect(bold.length).toBeGreaterThan(40);
      expect(plain.length).toBeGreaterThan(4);

      const pages = PARTS.filter((part) => part.name.startsWith('/'));
      let thai = '';
      let english = '';
      for (const page of pages) {
        thai += await draw(page, true);
        english += await draw(page, false);
      }
      const count = (html: string, text: string) => html.split(text).length - 1;
      const byName = new Map<string, number>();
      for (const { en, thai: name } of bold) {
        expect(english, en).toContain(`<strong>${escape(en)}</strong>`);
        // A name with a value in it ({STALL_STRENGTH_DEFAULT}) is drawn with the value.
        if (/[{<]/.test(name)) continue;
        expect(thai, name).toContain(`<strong>${escape(name)}</strong>`);
        byName.set(name, (byName.get(name) ?? 0) + 1);
      }
      for (const [name, times] of byName) {
        const strong = `<strong>${escape(name)}</strong>`;
        if (BOLD_ELSEWHERE.has(name)) {
          // The block's name is gone, the button of the same word stays.
          expect(count(thai, strong) - count(english, strong), name).toBe(times);
        } else {
          // No page names this block in bold in Thai while the blocks are English: a new one
          // needs a Bk.
          expect(count(english, strong), name).toBe(0);
        }
      }
      for (const { en } of plain) expect(english, en).toContain(escape(en));
    });

    it('draws each page as it is when the blocks are Thai', async () => {
      const draws = async () => {
        const out: string[] = [];
        for (const part of PARTS) out.push(await draw(part, true));
        return out;
      };
      const shown = await draws();
      // The same pages with nothing to choose: the Thai words, as they were before the choice.
      vi.resetModules();
      vi.doMock('../BlockQuotes', () => ({
        BlockQuotes: ({ children }: { children: ReactNode }) =>
          createElement(Fragment, null, ...Children.toArray(children)),
        Bk: ({ children }: { children: ReactNode }) => createElement('strong', null, children),
        Bw: ({ children }: { children: ReactNode }) =>
          createElement(Fragment, null, ...Children.toArray(children)),
        useByBlocks: () => (_en: string, th: string) => th,
        useBlocksTranslated: () => true,
      }));
      try {
        expect(await draws()).toEqual(shown);
      } finally {
        vi.doUnmock('../BlockQuotes');
        vi.resetModules();
      }
    });
  },
);

describe('englishBlocks', () => {
  const [thai, english] = Object.entries(TABLE).find(([key]) => THAI.test(key))!;

  it('puts a quoted block in English, in the words and in the strings props hold', () => {
    const tree = createElement(
      'figure',
      { title: `ดู “${thai}”`, data: { marks: [{ at: 'run', label: `“${thai}”` }] } },
      createElement('p', { key: 'a' }, `กด “${thai}” แล้ว`),
    );
    const shown = englishBlocks(tree) as ReactElement<{
      title: string;
      data: { marks: { at: string; label: string }[] };
      children: ReactElement<{ children: string }>;
    }>;
    expect(shown.props.title).toBe(`ดู “${english}”`);
    expect(shown.props.data.marks).toEqual([{ at: 'run', label: `“${english}”` }]);
    expect(shown.props.children.props.children).toBe(`กด “${english}” แล้ว`);
    expect(shown.props.children.key).toBe('a');
  });

  it('reads text beside a value as one text, to find a quote with a number in it', () => {
    const key = BLOCK_QUOTES.find((each) => /^\D+\d+\D+$/.test(each))!;
    const [, before, number, after] = /^(\D+)(\d+)(\D+)$/.exec(key)!;
    const children = englishBlocks(
      createElement('li', null, `ใช้ “${before}`, Number(number), `${after}” ต่อ`),
    ) as ReactElement<{ children: ReactNode }>;
    expect(children.props.children).toBe(`ใช้ “${TABLE[key]}” ต่อ`);
  });

  it('leaves words with no quoted block as they are, the very same elements', () => {
    const tree = createElement('ul', null, [
      createElement('li', { key: 'x' }, 'ไม่มีบล็อก'),
      createElement('li', { key: 'y' }, '“ไม่ใช่บล็อก 42”'),
    ]);
    expect(englishBlocks(tree)).toBe(tree);
    expect(isValidElement(englishBlocks('ข้อความ'))).toBe(false);
  });
});
