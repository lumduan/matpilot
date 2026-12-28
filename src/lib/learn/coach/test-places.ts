/**
 * For tests: the checks that keep the thinking helper honest on real runs (ADR 0039), used by
 * ./places.test.ts and its neighbours on every level that has it, and by ./measure.test.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { applyBlockLanguage, loadBlockLanguage, registerBlocks } from '../../blocks/register';
import { LOCALES, type Locale } from '../../i18n/locales';
import { wordsFor } from '../../i18n/words';
import type { Level } from '../level';
import { ALL_LEVELS } from '../projects';
import { programBlocks } from './blocks';
import { lookAt } from './look';
import { COACHED_LEVELS } from './scope';
import type { SearchLimits } from './search';
import { spellAt } from './spells';
import { choosePlace, fill, openTalk, talk } from './talk';
import {
  brokenProgram,
  everyLine,
  leaksIn,
  mistakesFor,
  namedBlocks,
  secretsOf,
  watchSearch,
  type Planted,
  type Watched,
} from './test-coach';

/** What the level knows that a child must find: reading any of it fails the test. */
const SECRET = [
  'solution',
  'solutionDefines',
  'hints',
  'blind',
  'naive',
  'naiveDefines',
  'answer',
  'aiAnswer',
];
export const guarded = (level: Level): Level =>
  new Proxy(level, {
    get(target, key, receiver) {
      if (typeof key === 'string' && SECRET.includes(key)) {
        throw new Error(`The search read the level's ${key}.`);
      }
      return Reflect.get(target, key, receiver) as unknown;
    },
  });

/**
 * What the helper would point at for a child who is not sure: `right` is the block with the
 * mistake, `listed` another one while the right one is a place it found too.
 */
export type Score = 'right' | 'listed' | 'wrong' | 'none';
export function scoreOf(mistake: Planted, { found }: Watched): Score {
  const order = programBlocks(mistake.state).map((block) => block.id!);
  let now = openTalk(order, null);
  for (const place of found.places) now = talk(now, { do: 'found', place });
  now = talk(talk(now, { do: 'searched' }), { do: 'answer', block: null });
  const at = choosePlace(now)?.blockId;
  if (at === undefined) return 'none';
  if (mistake.right.includes(at)) return 'right';
  return found.places.some((place) => mistake.right.includes(place.blockId)) ? 'listed' : 'wrong';
}

/** What ./measure.test.ts found on a level: how many of its planted mistakes went which way. */
export interface Measured extends Readonly<Record<Score, number>> {
  readonly cases: number;
  /** How often a block picked at random would be right, in a hundred. */
  readonly chance: number;
  /** With two mistakes at once: pointed at neither, or at nothing. */
  readonly two: { readonly cases: number; readonly wrong: number; readonly none: number };
  /** Half of the searches took less than this in Node, ms, with the child's own run. */
  readonly ms: number;
  /** On a "find the mistake" level, what it did with the course's own mistake. */
  readonly repair?: Score;
}

/** The languages a page can be in, and its blocks. */
const SHOWN: readonly { readonly page: Locale; readonly blocks: Locale }[] = LOCALES.flatMap(
  (page) => [...new Set<Locale>(['en', page])].map((blocks) => ({ page, blocks })),
);

/** No line it can say about a search, whatever the child answers, gives the answer away. */
export async function expectNoLeak(level: Level, mistake: Planted, watched: Watched) {
  const lines = everyLine(mistake.state, watched);
  expect(lines.length).toBeGreaterThan(3);
  for (const shown of SHOWN) {
    applyBlockLanguage(await loadBlockLanguage(shown.blocks));
    const words = wordsFor(shown.page, shown.blocks === shown.page);
    const blocks = namedBlocks(mistake.state);
    const secret = secretsOf(mistake.state, watched.passing);
    for (const line of lines) {
      const text = fill(line, words, blocks);
      expect(
        leaksIn(line, text, blocks, secret),
        `${level.id}, ${mistake.kind} (${mistake.what}), ${shown.page}: ${text}`,
      ).toEqual([]);
    }
  }
}

/**
 * All that leaves the search is a block, a kind of idea and a moment of the child's own run, and
 * at that moment there is something to ask about.
 */
export function expectOnlyPlaces(mistake: Planted, { found, own }: Watched) {
  const order = programBlocks(mistake.state).map((block) => block.id);
  for (const place of found.places) {
    expect(Object.keys(place).sort()).toEqual(['blockId', 'idea', 'moment']);
    expect(Object.keys(place.moment).sort()).toEqual(['timeMs', 'when']);
    expect(order).toContain(place.blockId);
    // The start or the end of one time the block was done, with a true answer to the question.
    const spell = spellAt(own.spells, place)!;
    expect(spell).not.toBeNull();
    const { trial, result } = own.run;
    expect(lookAt(place, trial, result, spell.startMs)?.fair.length).toBeGreaterThan(0);
  }
}

/** Enough changes for most mistakes, and a small part of the time. */
const FEW: SearchLimits = { changes: 8, timeMs: Infinity, tryMs: Infinity };

/** One mistake on each level after unit 1 that has the helper: this file's part of them. */
export function checkLevels(part: number, parts: number) {
  const levels = COACHED_LEVELS.filter((id) => !id.startsWith('moves-')).filter(
    (_, index) => index % parts === part,
  );
  beforeAll(() => registerBlocks());
  afterAll(async () => applyBlockLanguage(await loadBlockLanguage('en')));

  describe.each(levels.map((id, index) => ({ id, index })))(
    'the thinking helper on $id',
    ({ id, index }) => {
      const level = ALL_LEVELS.find((each) => each.id === id)!;
      it(
        'finds a place without the solution, and no line gives the answer away',
        { timeout: 120_000 },
        async () => {
          const all = mistakesFor(level, 1);
          // Another kind of mistake first on each level.
          const turned = [...all.slice(index % all.length), ...all.slice(0, index % all.length)];
          for (const mistake of [
            ...(level.kind === 'fix' ? [brokenProgram(level)] : []),
            ...turned,
          ]) {
            const watched = await watchSearch(guarded(level), mistake.state, FEW);
            // Any way that reaches the goal is right: this mistake was none.
            if (!watched) continue;
            expect(watched.found.changes).toBeLessThanOrEqual(FEW.changes);
            expectOnlyPlaces(mistake, watched);
            await expectNoLeak(level, mistake, watched);
            return;
          }
          throw new Error(`${id}: no mistake makes it fail`);
        },
      );
    },
  );
}
