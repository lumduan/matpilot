/**
 * The Docs' parts in Spanish (ADR 0061): those the home page shows, and "Every block" for the help
 * cards. The Docs' own pages are still in English there, and say so (`docs.inEnglish`).
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALIKE, REFERENCE, entryId, referenceEntries } from '@/lib/blocks/reference';
import {
  alikeEnglish,
  alikeKey,
  blockEnglish,
  categoryEnglish,
  fingerprint,
  textAsBlocksShown,
  type EntryText,
  type TextField,
} from '../every-block-words';
import { EVERY_BLOCK_ES } from './every-block-texts';

const ROOT = process.cwd();
const HERE = join(ROOT, 'src', 'components', 'docs', 'es');

/** As ../th/th.test.ts: a file's text with its spaces collapsed. */
const fileFingerprint = (path: string) =>
  createHash('sha256')
    .update(
      readFileSync(join(ROOT, path), 'utf8')
        .replace(/[ \t\r\n]+/g, ' ')
        .trim(),
    )
    .digest('hex')
    .slice(0, 12);

const FILES = readdirSync(HERE).filter((name) => name.endsWith('.tsx'));

/** What must stay the same in both languages: ids, pictures and links. */
function structure(source: string) {
  const all = (pattern: RegExp) => [...source.matchAll(pattern)].map((match) => match[1]!);
  return {
    ids: all(/\b(?:id|aria-labelledby)="([^"]+)"/g).sort(),
    shots: all(/<Shot\b[\s\S]*?name="([^"]+)"/g),
    links: [...new Set(all(/\bhref="([^"]+)"/g))].sort(),
    linkValues: [...new Set(all(/\bhref=\{([^}]+)\}/g))].sort(),
  };
}

describe('the Docs’ parts the home page shows, in Spanish', () => {
  it('are the three it shows', () => {
    expect(FILES.sort()).toEqual([
      'BlocksBasicsEs.tsx',
      'PybricksCreditEs.tsx',
      'PybricksInstallEs.tsx',
    ]);
  });

  it.each(FILES)('%s was made from the English as it is now, with its ids and links', (name) => {
    const source = readFileSync(join(HERE, name), 'utf8');
    const [, path, from] = /^\/\/ from: (\S+) ([0-9a-f]{12})$/m.exec(source) ?? [];
    expect(path, `${name}: no "// from: <path> <fingerprint>" line`).toBeDefined();
    // A changed English part fails here: change the Spanish too, then set the line to this.
    expect(from, `${name}: ${path} changed since it was translated`).toBe(fileFingerprint(path!));
    expect(structure(source)).toEqual(structure(readFileSync(join(ROOT, path!), 'utf8')));
  });
});

/** The English and its Spanish, field by field, for every entry of the table. */
const pairs = [
  ...REFERENCE.map((category) => ({
    key: `categories.${category.id}`,
    from: fingerprint(categoryEnglish(category)),
    entry: EVERY_BLOCK_ES.categories[category.id],
    fields: { about: category.about } as Partial<Record<TextField, string>>,
  })),
  ...ALIKE.map((alike, index) => ({
    key: `alike.${alikeKey(index)}`,
    from: fingerprint(alikeEnglish(alike)),
    entry: EVERY_BLOCK_ES.alike[alikeKey(index)],
    fields: { question: alike.question, answer: alike.answer } as Partial<
      Record<TextField, string>
    >,
  })),
  ...referenceEntries().map(({ block }) => ({
    key: `blocks.${entryId(block)}`,
    from: fingerprint(blockEnglish(block)),
    entry: EVERY_BLOCK_ES.blocks[entryId(block)],
    fields: {
      what: block.what,
      when: block.when,
      ...(block.alike ? { alike: block.alike } : {}),
    } as Partial<Record<TextField, string>>,
  })),
];

const quotes = (text: string) => text.match(/“[^”]*”/g) ?? [];

describe('every block’s words in Spanish, for its help card', () => {
  it('has every category, look-alike and block, and no other', () => {
    const { categories, alike, blocks } = EVERY_BLOCK_ES;
    const keys = [
      ...Object.keys(categories).map((key) => `categories.${key}`),
      ...Object.keys(alike).map((key) => `alike.${key}`),
      ...Object.keys(blocks).map((key) => `blocks.${key}`),
    ];
    expect(keys.sort()).toEqual(pairs.map((pair) => pair.key).sort());
  });

  it('was made from the English as it is now', () => {
    // As ../th/every-block.test.ts: bring the Spanish up to date, then set `from` to this.
    const changed = Object.fromEntries(
      pairs.filter((pair) => pair.entry?.from !== pair.from).map((pair) => [pair.key, pair.from]),
    );
    expect(changed).toEqual({});
  });

  it.each(pairs.map((pair) => [pair.key, pair] as const))(
    '%s says it in Spanish, quotes what the English quotes, and reads right with English blocks',
    (_, { entry, fields }) => {
      for (const [field, english] of Object.entries(fields)) {
        const text = (entry as EntryText | undefined)?.[field as TextField] ?? '';
        expect(text, field).not.toBe('');
        expect(text, field).not.toBe(english);
        // The look-alikes' answers ("Use print to …") may quote the blocks the English only names.
        const least = quotes(english).length;
        if (field === 'question' || field === 'answer')
          expect(quotes(text).length, field).toBeGreaterThanOrEqual(least);
        else expect(quotes(text).length, field).toBe(least);
        const shown = textAsBlocksShown('es', entry, field as TextField, false) ?? '';
        // A category named outside a quote is the English toolbox's name then.
        expect(shown, field).not.toMatch(/›[^.,;)]*\b(Condiciones|Movimiento|Motores|Sensores)\b/);
      }
      for (const [field, names] of Object.entries(entry?.englishBlocks ?? {})) {
        const text = (entry as EntryText)[field as TextField] ?? '';
        for (const [spanish, english] of Object.entries(names ?? {})) {
          expect(text.split(spanish).length - 1, `${field}: ${spanish}`).toBe(1);
          expect(`${spanish}${english}`, `${field}: ${spanish}`).not.toMatch(/[“”]/);
          expect(english, `${field}: ${spanish}`).not.toBe(spanish);
        }
      }
    },
  );
});
