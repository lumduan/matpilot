import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_LEVELS } from '../projects';
import measured from './measured.json';
import { COACHED_LEVELS, coachHelps } from './scope';
import { couldHelp } from './test-coach';
import type { Measured } from './test-places';

const ROWS = measured as Readonly<Record<string, Measured>>;

/**
 * Whether what was measured allows it: at most one planted mistake in ten answered with a wrong
 * place, and never the course's own mistake, which every child on a "find the mistake" level meets.
 */
const allows = ({ cases, wrong, repair }: Measured) => wrong / cases <= 0.1 && repair !== 'wrong';

/** Levels that stay without it, whatever their row says, and why. */
const LEFT_OUT: Readonly<Record<string, string>> = {};

const could = ALL_LEVELS.filter(couldHelp).map((level) => level.id);

describe('the levels with the thinking helper (ADR 0039, steps 26a and 26b)', () => {
  it('run the child’s own program, with one robot and nothing to push', () => {
    const others = COACHED_LEVELS.filter((id) => !could.includes(id));
    expect(others).toEqual([]);
    expect(ALL_LEVELS.filter(coachHelps)).toHaveLength(COACHED_LEVELS.length);
    expect(new Set(COACHED_LEVELS).size).toBe(COACHED_LEVELS.length);
  });

  // A new level, or one that came to have nothing to push: measure it (./measure.test.ts), then
  // list it in ./scope.ts, or here with the reason why it stays out.
  it('are the ones that were measured and seldom pointed at a wrong place', () => {
    expect(could.filter((id) => !ROWS[id] && !LEFT_OUT[id])).toEqual([]);
    expect(Object.keys(LEFT_OUT).filter((id) => !could.includes(id))).toEqual([]);
    const good = could.filter((id) => {
      const row = ROWS[id];
      return row && !LEFT_OUT[id] && allows(row);
    });
    expect([...COACHED_LEVELS].sort()).toEqual([...good].sort());
  });

  it('are the only pages that load it', () => {
    const page = readFileSync(join(__dirname, '../../../components/learn/LevelPlayer.tsx'), 'utf8');
    const imports = page.match(/^import [\s\S]*?;$/gm) ?? [];
    const named = imports.filter((line) => /coach|ThinkingHelper/i.test(line));
    expect(named).toEqual(["import { coachHelps } from '@/lib/learn/coach/scope';"]);
    // The `catch`: on a line that drops it, the level goes on without it.
    expect(page).toMatch(/lazy\(\(\) =>\s*import\('\.\/ThinkingHelper'\)\.catch\(/);
  });
});
