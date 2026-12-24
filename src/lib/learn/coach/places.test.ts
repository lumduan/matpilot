/**
 * The thinking helper on real runs of its seven levels (ADR 0039, step 26a), with planted mistakes
 * of every kind:
 * - **it never gives the answer:** every line it can say about each of them, whatever the child
 *   answers, in both languages and with the blocks in either, holds no number and no block that a
 *   passing change put in;
 * - it never reads the level's solution, its hints or its answer;
 * - how often it points at the right place: the ADR's measurement, for these levels. The numbers of
 *   a larger draw are printed with
 *
 *       docker compose run --rm -e COACH_CASES=6 dev \
 *         pnpm vitest run src/lib/learn/coach/places.test.ts
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { applyBlockLanguage, loadBlockLanguage, registerBlocks } from '../../blocks/register';
import { LOCALES, type Locale } from '../../i18n/locales';
import { wordsFor } from '../../i18n/words';
import type { Level } from '../level';
import { ALL_LEVELS } from '../projects';
import { programBlocks } from './blocks';
import { COACHED_LEVELS } from './scope';
import { choosePlace, fill, openTalk, talk } from './talk';
import {
  brokenProgram,
  everyLine,
  firstTries,
  leaksIn,
  mistakesFor,
  namedBlocks,
  secretsOf,
  watchSearch,
  type MistakeKind,
  type Planted,
  type Watched,
} from './test-coach';

/** How many mistakes of each kind, in each program: 1 for the tests, more to measure. */
const CASES = Number(process.env.COACH_CASES ?? 0);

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
const guarded = (level: Level): Level =>
  new Proxy(level, {
    get(target, key, receiver) {
      if (typeof key === 'string' && SECRET.includes(key)) {
        throw new Error(`The search read the level's ${key}.`);
      }
      return Reflect.get(target, key, receiver) as unknown;
    },
  });

type Score = 'right' | 'listed' | 'wrong' | 'none';
interface Case {
  readonly level: string;
  readonly mistake: Planted;
  readonly score: Score;
  /** How often a block picked at random would be right. */
  readonly chance: number;
  readonly changes: number;
  readonly ms: number;
}
const cases: Case[] = [];
/** For a child's first tries: whether it pointed somewhere, or did not know. */
const firsts: boolean[] = [];

/** What it would point at for a child who is not sure. */
function scoreOf(mistake: Planted, { found }: Watched, order: readonly string[]): Score {
  const all = found.places.map((place) => place.blockId);
  let now = openTalk(order);
  for (const place of found.places) now = talk(now, { do: 'found', place });
  now = talk(talk(now, { do: 'searched' }), { do: 'answer', block: null });
  const at = choosePlace(now)?.blockId;
  if (at === undefined) return 'none';
  if (mistake.right.includes(at)) return 'right';
  return all.some((id) => mistake.right.includes(id)) ? 'listed' : 'wrong';
}

/** The languages a page can be in, and its blocks. */
const SHOWN: readonly { readonly page: Locale; readonly blocks: Locale }[] = LOCALES.flatMap(
  (page) => [...new Set<Locale>(['en', page])].map((blocks) => ({ page, blocks })),
);

beforeAll(() => registerBlocks());
afterAll(async () => applyBlockLanguage(await loadBlockLanguage('en')));

async function expectNoLeak(level: Level, mistake: Planted, watched: Watched) {
  const order = programBlocks(mistake.state).map((block) => block.id!);
  const lines = everyLine(order, watched);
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

/** All that leaves the search is a block, a kind of idea and a moment of the child's own run. */
function expectOnlyPlaces(mistake: Planted, { found, own }: Watched) {
  const order = programBlocks(mistake.state).map((block) => block.id);
  for (const place of found.places) {
    expect(Object.keys(place).sort()).toEqual(['blockId', 'idea', 'moment']);
    expect(Object.keys(place.moment).sort()).toEqual(['timeMs', 'when']);
    expect(order).toContain(place.blockId);
    const spell = own.spells.find((each) => each.blockId === place.blockId)!;
    expect(place.moment.timeMs).toBe(place.moment.when === 'before' ? spell.startMs : spell.endMs);
  }
}

/** A level's searches take 5 to 30 s, and longer to measure. */
const LONG = CASES > 0 ? 1_800_000 : 300_000;

describe.each(COACHED_LEVELS)('the thinking helper on %s', (id) => {
  const level = ALL_LEVELS.find((each) => each.id === id)!;
  const planted: Planted[] = [
    // The moves-6 program is the course's own mistake: its turn goes the wrong way.
    ...(level.kind === 'fix' ? [brokenProgram(level, 1)] : []),
    ...firstTries(level, CASES > 0),
    ...mistakesFor(level, Math.max(1, CASES)),
  ];

  it(
    'finds places without the solution, and no line gives the answer away',
    { timeout: LONG },
    async () => {
      const kinds = new Map<string, number>();
      for (const mistake of planted) {
        // For the tests, one mistake of a kind is enough; to measure, all of them.
        if (CASES === 0 && mistake.right.length > 0 && kinds.has(mistake.kind)) continue;
        const began = performance.now();
        const watched = await watchSearch(guarded(level), mistake.state);
        // Any way that reaches the goal is right: this mistake was none.
        if (!watched) continue;
        kinds.set(mistake.kind, (kinds.get(mistake.kind) ?? 0) + 1);
        const order = programBlocks(mistake.state).map((block) => block.id!);
        if (mistake.right.length > 0) {
          cases.push({
            level: id,
            mistake,
            score: scoreOf(mistake, watched, order),
            chance: mistake.right.length / order.length,
            changes: watched.found.changes,
            ms: performance.now() - began,
          });
        } else firsts.push(watched.found.places.length > 0);
        expect(watched.found.changes).toBeLessThanOrEqual(40);
        expectOnlyPlaces(mistake, watched);
        await expectNoLeak(level, mistake, watched);
      }
      // Each kind of mistake was there to find.
      const wanted: MistakeKind[] = ['number', 'direction', 'choice', 'order', 'extra', 'missing'];
      for (const kind of wanted) {
        // In 1-1 and 1-2 every order of the blocks reaches the goal, and so does one block less.
        const always = ['moves-1', 'moves-2'].includes(id) && ['order', 'missing'].includes(kind);
        if (!always) expect(kinds.get(kind) ?? 0, kind).toBeGreaterThan(0);
      }
    },
  );
});

describe('how often it points at the right place (ADR 0039, "Measured")', () => {
  it('is usually right, and seldom points at a wrong place', () => {
    const count = (score: Score, of = cases) => of.filter((each) => each.score === score).length;
    const share = (n: number, of: number) => `${n} (${of ? Math.round((100 * n) / of) : 0} %)`;
    if (CASES > 0) {
      const kinds: readonly string[] = [...new Set(cases.map((each) => each.mistake.kind))];
      const rows = kinds.map((kind) => ({
        name: kind,
        of: cases.filter((each) => each.mistake.kind === kind),
      }));
      rows.push(
        ...COACHED_LEVELS.map((id) => ({
          name: id,
          of: cases.filter((each) => each.level === id),
        })),
        { name: 'all', of: cases },
      );
      const table = rows.map(({ name, of }) => ({
        set: name,
        cases: of.length,
        right: share(count('right', of), of.length),
        listed: share(count('listed', of), of.length),
        wrong: share(count('wrong', of), of.length),
        'does not know': share(count('none', of), of.length),
        'a random block': `${Math.round((100 * of.reduce((sum, each) => sum + each.chance, 0)) / of.length)} %`,
      }));
      console.table(table);
      const times = cases.map((each) => each.ms).sort((a, b) => a - b);
      const tries = cases.map((each) => each.changes).sort((a, b) => a - b);
      const at = (list: readonly number[], part: number) =>
        Math.round(list[Math.floor(part * (list.length - 1))]!);
      console.log(
        `Changes: ${at(tries, 0.5)} (median), ${at(tries, 0.9)} (nine in ten). ` +
          `Time in Node: ${at(times, 0.5)} ms (median), ${at(times, 0.9)} ms (nine in ten).`,
      );
      console.log(
        `First tries: ${firsts.length}. It pointed somewhere in ${firsts.filter(Boolean).length}, ` +
          `and did not know in ${firsts.filter((knew) => !knew).length}.`,
      );
    }
    expect(cases.length).toBeGreaterThan(30);
    expect(firsts.length).toBeGreaterThan(20);
    expect(count('right') / cases.length).toBeGreaterThan(0.65);
    expect(count('wrong') / cases.length).toBeLessThan(0.1);
  });
});
