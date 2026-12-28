/**
 * How often the thinking helper points at the right place, level by level (ADR 0039, "Measured").
 * Not part of the tests: with `COACH_CASES` set it plants that many mistakes of each kind in each
 * level that could have the helper, prints what became of them, and writes the levels' rows to
 * ./measured.json, which ./scope.test.ts reads:
 *
 *     docker compose run --rm -e COACH_CASES=3 dev pnpm vitest run src/lib/learn/coach/measure.test.ts
 *
 * `COACH_LEVELS` takes only the levels whose id it matches (`^loops-`), and `COACH_PART=1/4` one
 * in four of them, to run four at once. With `COACH_LOG=<file>`, a line of JSON for each mistake
 * goes there too: where it was, and what was found.
 */
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { registerBlocks } from '../../blocks/register';
import { ALL_LEVELS } from '../projects';
import { programBlocks } from './blocks';
import {
  REPAIR,
  brokenProgram,
  couldHelp,
  mistakesFor,
  rewritten,
  twoMistakesFor,
  watchSearch,
} from './test-coach';
import { expectOnlyPlaces, guarded, scoreOf, type Measured, type Score } from './test-places';

const CASES = Number(process.env.COACH_CASES ?? 0);
const WANTED = new RegExp(process.env.COACH_LEVELS ?? '');
const [PART = 1, PARTS = 1] = (process.env.COACH_PART ?? '1/1').split('/').map(Number);
const LOG = process.env.COACH_LOG;
const FILE = join(__dirname, 'measured.json');

interface Case {
  readonly level: string;
  readonly kind: string;
  readonly score: Score;
  /** How often a block picked at random would be right. */
  readonly chance: number;
  readonly changes: number;
  readonly ms: number;
}
const cases: Case[] = [];
/** The same in the solution written another way, where that passes: a child's is seldom ours. */
const others: Case[] = [];
/** With two mistakes at once: a child's program often has more than one. */
const twos: Case[] = [];

const median = (list: readonly number[]) =>
  [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)] ?? 0;
const count = (of: readonly Case[], score: Score) =>
  of.filter((each) => each.score === score).length;
const percent = (part: number, of: number) => (of > 0 ? Math.round((100 * part) / of) : 0);

function rowOf(of: readonly Case[], two: readonly Case[]): Measured {
  const repair = of.find((each) => each.kind === REPAIR);
  return {
    cases: of.length,
    right: count(of, 'right'),
    listed: count(of, 'listed'),
    wrong: count(of, 'wrong'),
    none: count(of, 'none'),
    chance: percent(
      of.reduce((sum, each) => sum + each.chance, 0),
      of.length,
    ),
    two: { cases: two.length, wrong: count(two, 'wrong'), none: count(two, 'none') },
    ms: Math.round(median(of.map((each) => each.ms))),
    ...(repair ? { repair: repair.score } : {}),
  };
}

async function write(id: string, row: Measured) {
  // Several parts at once: one at a time reads the file and writes it again.
  const lock = `${FILE}.lock`;
  for (;;) {
    try {
      writeFileSync(lock, '', { flag: 'wx' });
      break;
    } catch {
      await new Promise((go) => setTimeout(go, 50));
    }
  }
  const all = existsSync(FILE)
    ? (JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Measured>)
    : {};
  all[id] = row;
  const place = (each: string) => ALL_LEVELS.findIndex((level) => level.id === each);
  const sorted = Object.entries(all).sort(([a], [b]) => place(a) - place(b));
  writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(sorted), null, 2)}\n`);
  rmSync(lock);
}

describe.runIf(CASES > 0)('the measurement', () => {
  beforeAll(() => registerBlocks());
  const levels = ALL_LEVELS.filter((level) => couldHelp(level) && WANTED.test(level.id)).filter(
    (_, index) => index % PARTS === PART - 1,
  );

  it.each(levels.map((level) => [level.id, level] as const))(
    '%s',
    { timeout: 3_600_000 },
    async (id, level) => {
      const own = [
        ...(level.kind === 'fix' ? [brokenProgram(level)] : []),
        ...mistakesFor(level, CASES),
      ];
      const other = await rewritten(level);
      for (const [mistakes, into] of [
        [own, cases],
        [other ? mistakesFor(level, Math.ceil(CASES / 2), [other]) : [], others],
        [twoMistakesFor(level, Math.ceil(CASES / 2)), twos],
      ] as const) {
        for (const mistake of mistakes) {
          const began = performance.now();
          const watched = await watchSearch(guarded(level), mistake.state);
          // Any way that reaches the goal is right: this mistake was none.
          if (!watched) continue;
          expectOnlyPlaces(mistake, watched);
          const order = programBlocks(mistake.state).map((block) => block.id!);
          const each: Case = {
            level: id,
            kind: mistake.kind,
            score: scoreOf(mistake, watched),
            chance: mistake.right.length / Math.max(1, order.length),
            changes: watched.found.changes,
            ms: Math.round(performance.now() - began),
          };
          into.push(each);
          if (!LOG) continue;
          const line = {
            ...each,
            what: mistake.what,
            set: into === twos ? 'two' : into === others ? 'other' : 'own',
            right: mistake.right.map((block) => order.indexOf(block) + 1),
            found: watched.found.places.map(
              ({ blockId, idea, moment }) =>
                `${order.indexOf(blockId) + 1} ${idea} ${moment.when} ${Math.round(moment.timeMs)}`,
            ),
            ended: watched.found.ended,
            physics: watched.own.physics,
          };
          appendFileSync(LOG, `${JSON.stringify(line)}\n`);
        }
      }
      const at = (of: readonly Case[]) => of.filter((each) => each.level === id);
      expect(at(cases).length).toBeGreaterThan(0);
      await write(id, rowOf([...at(cases), ...at(others)], at(twos)));
    },
  );

  it('in numbers', () => {
    const show = (name: string, of: readonly Case[]) => ({
      set: name,
      cases: of.length,
      ...Object.fromEntries(
        (['right', 'listed', 'wrong', 'none'] as const).map((score) => [
          score,
          `${count(of, score)} (${percent(count(of, score), of.length)} %)`,
        ]),
      ),
      'a random block': `${percent(
        of.reduce((sum, each) => sum + each.chance, 0),
        of.length,
      )} %`,
      changes: median(of.map((each) => each.changes)),
      ms: Math.round(median(of.map((each) => each.ms))),
    });
    const unit = (each: Case) => each.level.replace(/-\d+$/, '');
    const by = (key: (each: Case) => string) =>
      [...new Set(cases.map(key))].map((name) =>
        show(
          name,
          cases.filter((each) => key(each) === name),
        ),
      );
    console.table([...by((each) => each.kind), ...by(unit), show('all', cases)]);
    console.table([show('another way than ours', others), show('two mistakes at once', twos)]);
  });
});
