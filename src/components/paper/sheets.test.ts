/**
 * The sheets of MatPilot on paper (ADR 0053), drawn in English and in Thai: every card is on them
 * as many times as a set has, each game says its few words, and its pictures have none.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import '@/lib/i18n/test-words';
import { EN } from '@/lib/i18n/en';
import { TH } from '@/lib/i18n/th';
import { wordsFor } from '@/lib/i18n/words';
import { CARDS_IN_A_SET } from '@/lib/paper/cards';
import { GAMES, GAME_IDS } from '@/lib/paper/games';
import { PRINT_SETS, SHEET_IDS, type SheetId } from '@/lib/paper/sheets';
import { frameOf } from './frames';
import { Sheet } from './sheets';

const LANGUAGES = [
  ['English', EN, wordsFor('en', true)],
  ['Thai', TH, wordsFor('th', true)],
] as const;

const draw = (id: SheetId, words: (typeof LANGUAGES)[number][2]) =>
  renderToStaticMarkup(createElement(Sheet, { id, words, cards: words }));
/** A sheet's texts, one a line. */
const texts = (html: string) =>
  [...html.matchAll(/<t(?:ext|span)[^>]*>([^<]+)</g)].map((match) => match[1]!);

describe.each(LANGUAGES)('the sheets in %s', (_, table, words) => {
  it('have every card of a set', () => {
    const said = PRINT_SETS.set.flatMap((id) =>
      id.startsWith('cards') ? texts(draw(id, words)) : [],
    );
    const times = (word: string) => said.filter((text) => text === word).length;
    let moves = 0;
    let turns = 0;
    for (const [name, count] of CARDS_IN_A_SET) {
      if (name.startsWith('move')) moves += count;
      if (name.startsWith('turn')) turns += count;
    }
    expect(moves).toBeGreaterThan(0);
    expect(times(table['paper.card.move'])).toBe(moves);
    expect(times(table['paper.card.turn'])).toBe(turns);
    expect(times(table['paper.card.left'])).toBe(times(table['paper.card.right']));
    expect(times(table['paper.card.start'])).toBe(1);
    expect(times(table['paper.card.repeat'])).toBe(CARDS_IN_A_SET.get('repeat'));
  });

  it('explain each game, with its levels’ addresses', () => {
    const said = PRINT_SETS.games.map((id) => texts(draw(id, words)).join('\n')).join('\n');
    for (const id of GAME_IDS) {
      expect(said).toContain(table[`paper.game.${id}`]);
      for (const step of [1, 2, 3] as const) {
        expect(said).toContain(table[`paper.game.${id}.${step}`]);
      }
      for (const { twin } of GAMES[id].puzzles) {
        expect(said).toContain(`matpilot.org/learn/${twin.id}`);
      }
    }
  });

  it('are named, and say where they come from', () => {
    for (const id of SHEET_IDS) {
      const html = draw(id, words);
      expect(html).toContain(`aria-label="${table[`paper.sheet.${id}`]}"`);
      expect(html).toContain('matpilot.org/docs/on-paper');
    }
  });
});

describe('the games’ pictures', () => {
  it.each(GAME_IDS)('%s: three, with no words in them', (id) => {
    for (const index of [0, 1, 2]) {
      const html = renderToStaticMarkup(createElement('svg', null, frameOf(id, index)));
      expect(html).toMatch(/<(path|rect)/);
      expect(texts(html).every((text) => /^[\d?]$/.test(text))).toBe(true);
    }
  });
});
