/**
 * No emoji in the words people read (2026-12-16). A browser with no emoji font draws an emoji as
 * an empty box: Learn levels said "press 🤖 On the real robot", and a recording of the live site
 * showed the box in front of the words. A button's picture comes from src/components/Icon.tsx (an
 * SVG), never an emoji, so a text names a button by its words alone, as the button reads.
 *
 * An emoji here is a character drawn as an emoji unless asked otherwise (Unicode's
 * Emoji_Presentation), or a character asked to be one (U+FE0F, the emoji variation selector, as in
 * ✏️). Not Extended_Pictographic: that also holds ©, ®, ™, ▶, arrows and the like, which every
 * text font draws.
 *
 * The files are read as text, so a comment in them is held to this too.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', '..');

const EMOJI = /\p{Emoji_Presentation}|\uFE0F/u;

/** The files in `dir`, and below it when `deep`, that end in one of `suffixes`; not the tests. */
function filesIn(dir: string, suffixes: readonly string[], deep = false): string[] {
  return readdirSync(join(ROOT, dir))
    .sort()
    .flatMap((name) => {
      const path = `${dir}/${name}`;
      if (statSync(join(ROOT, path)).isDirectory()) {
        return deep ? filesIn(path, suffixes, deep) : [];
      }
      const kept = suffixes.some(
        (suffix) => name.endsWith(suffix) && !name.endsWith(`.test${suffix}`),
      );
      return kept ? [path] : [];
    });
}

/** The files whose words people read, by what they are. */
const GROUPS: readonly (readonly [string, readonly string[]])[] = [
  [
    'the Learn levels’ English: the course’s units and the projects',
    [
      ...filesIn('src/lib/learn/units', ['.ts']),
      ...filesIn('src/lib/learn/projects', ['.ts']),
      'src/lib/learn/projects.ts',
    ],
  ],
  [
    'the Learn levels’ Thai',
    [...filesIn('src/lib/learn/texts/th', ['.json']), 'src/lib/learn/texts/th-labels.json'],
  ],
  [
    'the site’s word tables',
    ['src/lib/i18n/en.ts', 'src/lib/i18n/th.ts', 'src/lib/i18n/th-english-blocks.ts'],
  ],
  [
    'the Docs pages and their Thai twins, Every block’s English included',
    [
      ...filesIn('src/app/(site)/docs', ['.tsx'], true),
      ...filesIn('src/components/docs', ['.ts', '.tsx', '.json'], true),
      'src/lib/blocks/reference.ts',
    ],
  ],
  [
    'the blocks’ words in Thai, their help cards and the Python editor’s words',
    [
      ...filesIn('src/lib/blocks/texts', ['.json']),
      'src/lib/blocks/help/texts.ts',
      'src/lib/blocks/from-python/vocabulary.ts',
    ],
  ],
];

/** Each emoji, whole: with the U+FE0F after it, or the character before a U+FE0F. */
const EACH_EMOJI = /\p{Emoji_Presentation}\uFE0F?|.\uFE0F|\uFE0F/gu;

/** Each emoji in a file: where it is, which it is, and the text it is in. */
function emojiIn(path: string, text = readFileSync(join(ROOT, path), 'utf8')): string[] {
  return text
    .split('\n')
    .flatMap((line, index) =>
      [...line.matchAll(EACH_EMOJI)].map(
        ([emoji]) => `${path}:${index + 1}: “${emoji}” in: ${line.trim()}`,
      ),
    );
}

describe('no emoji in the words people read (2026-12-16)', () => {
  it('tells an emoji from a symbol that every text font draws', () => {
    for (const emoji of ['🤖', '🧰', '📏', '🎮', '🌐', '☀️', '✏️']) expect(emoji).toMatch(EMOJI);
    for (const symbol of ['©', '®', '™', '▶', '→', '↔', '⊕', '°', '±', '×', '·', '…', '›', '“']) {
      expect(symbol).not.toMatch(EMOJI);
    }
    expect(emojiIn('a.ts', "  'Press 🤖 On the real robot.',\n  'Edit ✏️ ©',")).toEqual([
      "a.ts:1: “🤖” in: 'Press 🤖 On the real robot.',",
      "a.ts:2: “✏️” in: 'Edit ✏️ ©',",
    ]);
  });

  it.each(GROUPS)('has none in %s', (_, paths) => {
    expect(paths.length).toBeGreaterThan(0);
    // A button is named by its words: “press On the real robot”, not “press 🤖 On the real robot”.
    const found = paths.flatMap((path) => emojiIn(path));
    expect(found, 'name a button by its words; its picture is an Icon').toEqual([]);
  });
});
