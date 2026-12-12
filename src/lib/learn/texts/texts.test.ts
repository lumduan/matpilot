import { describe, expect, it } from 'vitest';
import { LEVELS } from '../course';
import { levelTrials } from '../level';
import { englishFingerprint, shownLevel } from './index';
import { TH_LABELS, TH_LEVELS } from './th';

const THAI = /[฀-๿]/;

describe('the Learn levels in Thai (ADR 0029, step 2)', () => {
  it('has every level, and no other', () => {
    expect(Object.keys(TH_LEVELS).sort()).toEqual(LEVELS.map((level) => level.id).sort());
  });

  it.each(LEVELS.map((level) => [level.id, level] as const))(
    '%s has its words in Thai, as many as in English',
    (_, level) => {
      const th = TH_LEVELS[level.id]!;
      // A changed English level fails here: translate what changed, then set `from` to this.
      expect(th.from, `${level.id}: its English changed since it was translated`).toBe(
        englishFingerprint(level),
      );
      expect(th.title).toMatch(THAI);
      expect(th.goal).toMatch(THAI);
      if (level.story.trim()) expect(th.story ?? '').toMatch(THAI);
      expect(th.hints).toHaveLength(level.hints.length);
      for (const hint of th.hints) expect(hint).toMatch(THAI);
      expect(th.trials ?? []).toHaveLength((level.trials ?? []).length);
      expect(Boolean(th.label)).toBe(Boolean(level.label));
      expect(Boolean(th.question)).toBe(Boolean(level.prediction));
      expect(th.steps ?? []).toHaveLength((level.steps ?? []).length);
      // The page puts them in place: the versions' names by their place, the steps by theirs.
      const shown = shownLevel(level, TH_LEVELS);
      expect(shown.title).toBe(th.title);
      levelTrials(level).forEach((trial, index) =>
        expect(shown.version(index, trial.label)).not.toBe(''),
      );
    },
  );

  it('shows a level a table lacks (a made level) in its own words', () => {
    const level = LEVELS[1]!;
    const shown = shownLevel({ ...level, id: 'made-1' }, TH_LEVELS);
    expect(shown.title).toBe(level.title);
    expect(shown.hints).toEqual(level.hints);
    expect(shown.version(0, 'Blue card')).toBe('Blue card');
  });

  it('names every thing on every mat in Thai, for what a run’s check says (step 2b)', () => {
    const missing = new Set<string>();
    for (const level of LEVELS) {
      for (const trial of levelTrials(level)) {
        const { zones, parcels, obstacles } = trial.scene;
        for (const { label } of [...zones, ...parcels, ...obstacles]) {
          const thai = TH_LABELS[label];
          // A letter on the mat (A, B, C, X) stays a letter.
          if (!thai || !(THAI.test(thai) || /^[A-Z]$/.test(label))) missing.add(label);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });
});
