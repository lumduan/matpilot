/**
 * The thinking helper on real runs of unit 1's levels (ADR 0039), with planted mistakes of every
 * kind:
 * - **it never gives the answer:** every line it can say about each of them, whatever the child
 *   answers, in both languages and with the blocks in either, holds no number and no block that a
 *   passing change put in;
 * - it never reads the level's solution, its hints or its answer;
 * - it points at the right place, usually.
 *
 * The other levels are in ./places-more-1.test.ts and its neighbours, with one mistake each: files
 * of their own, so that they run beside each other. How often it is right on every level is
 * measured by ./measure.test.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { applyBlockLanguage, loadBlockLanguage, registerBlocks } from '../../blocks/register';
import { ALL_LEVELS } from '../projects';
import { COACHED_LEVELS } from './scope';
import {
  brokenProgram,
  firstTries,
  mistakesFor,
  watchSearch,
  type MistakeKind,
  type Planted,
} from './test-coach';
import { expectNoLeak, expectOnlyPlaces, guarded, scoreOf, type Score } from './test-places';

const cases: { readonly score: Score }[] = [];
/** For a child's first tries: whether it pointed somewhere, or did not know. */
const firsts: boolean[] = [];

beforeAll(() => registerBlocks());
afterAll(async () => applyBlockLanguage(await loadBlockLanguage('en')));

const unit1 = COACHED_LEVELS.filter((id) => id.startsWith('moves-'));

describe.each(unit1)('the thinking helper on %s', (id) => {
  const level = ALL_LEVELS.find((each) => each.id === id)!;
  const planted: Planted[] = [
    // The moves-6 program is the course's own mistake: its turn goes the wrong way.
    ...(level.kind === 'fix' ? [brokenProgram(level)] : []),
    ...firstTries(level),
    ...mistakesFor(level, 1),
  ];

  it(
    'finds places without the solution, and no line gives the answer away',
    { timeout: 300_000 },
    async () => {
      const kinds = new Set<string>();
      for (const mistake of planted) {
        // One mistake of a kind is enough here.
        if (mistake.right.length > 0 && kinds.has(mistake.kind)) continue;
        const watched = await watchSearch(guarded(level), mistake.state);
        // Any way that reaches the goal is right: this mistake was none.
        if (!watched) continue;
        kinds.add(mistake.kind);
        if (mistake.right.length > 0) cases.push({ score: scoreOf(mistake, watched) });
        else firsts.push(watched.found.places.length > 0);
        expect(watched.found.changes).toBeLessThanOrEqual(40);
        expectOnlyPlaces(mistake, watched);
        await expectNoLeak(level, mistake, watched);
      }
      // Each kind of mistake was there to find.
      const wanted: MistakeKind[] = ['number', 'direction', 'choice', 'order', 'extra', 'missing'];
      for (const kind of wanted) {
        // In 1-1 and 1-2 every order of the blocks reaches the goal, and so does one block less.
        const always = ['moves-1', 'moves-2'].includes(id) && ['order', 'missing'].includes(kind);
        if (!always) expect(kinds.has(kind), kind).toBe(true);
      }
    },
  );
});

it('is usually right, and seldom points at a wrong place', () => {
  const count = (score: Score) => cases.filter((each) => each.score === score).length;
  expect(cases.length).toBeGreaterThan(30);
  expect(firsts.length).toBeGreaterThan(20);
  expect(count('right') / cases.length).toBeGreaterThan(0.65);
  expect(count('wrong') / cases.length).toBeLessThan(0.1);
});
