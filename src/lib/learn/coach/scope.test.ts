import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { levelTrials } from '../level';
import { ALL_LEVELS } from '../projects';
import { MOVES } from '../units/moves';
import { KNOWN_BLOCKS } from './blocks';
import { COACHED_LEVELS, coachHelps } from './scope';

const coached = ALL_LEVELS.filter(coachHelps);

describe('the levels with the thinking helper (ADR 0039, step 26a)', () => {
  it('are unit 1’s levels that run the child’s program with nothing to push', () => {
    const wanted = MOVES.levels.filter(
      (level) =>
        level.kind !== 'guide' &&
        level.kind !== 'predict' &&
        levelTrials(level).every((trial) => trial.scene.parcels.length === 0),
    );
    expect(coached.map((level) => level.id)).toEqual(wanted.map((level) => level.id));
    expect(coached).toHaveLength(COACHED_LEVELS.length);
    expect(coached).toHaveLength(7);
  });

  // A new kind of block needs small changes to try, and an idea to name, before a level with it
  // gets the helper.
  it.each(coached.map((level) => [level.id, level] as const))(
    '%s gives only blocks the helper can change',
    (_, level) => {
      const types = [...level.blocks, ...level.program].flatMap((item) =>
        'type' in item ? [String(item.type)] : [],
      );
      expect(types.length).toBeGreaterThan(0);
      for (const type of types) expect(KNOWN_BLOCKS, type).toContain(type);
    },
  );

  it('are the only pages that load it', () => {
    const page = readFileSync(join(__dirname, '../../../components/learn/LevelPlayer.tsx'), 'utf8');
    const imports = page.match(/^import [\s\S]*?;$/gm) ?? [];
    const named = imports.filter((line) => /coach|ThinkingHelper/i.test(line));
    expect(named).toEqual(["import { coachHelps } from '@/lib/learn/coach/scope';"]);
    expect(page).toContain("lazy(() => import('./ThinkingHelper'))");
  });
});
