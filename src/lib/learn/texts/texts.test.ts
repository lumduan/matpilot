import { describe, expect, it } from 'vitest';
import { LEVELS } from '../course';
import { levelTrials } from '../level';
import { ALL_LEVELS, PROJECTS } from '../projects';
import { englishFingerprint, projectFingerprint, shownLevel, shownProject } from './index';
import { TH_LABELS, TH_LEVELS, TH_PROJECTS } from './th';

const THAI = /[฀-๿]/;

describe('the Learn levels in Thai (ADR 0029, step 2)', () => {
  it('has every level, the course’s and the projects’ (ADR 0033 D5), and no other', () => {
    expect(Object.keys(TH_LEVELS).sort()).toEqual(ALL_LEVELS.map((level) => level.id).sort());
  });

  it.each(ALL_LEVELS.map((level) => [level.id, level] as const))(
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
      // A judge level's AI answer: what was asked, the answer, and why it is right or wrong.
      expect(Object.keys(th.ai ?? {}).sort()).toEqual(
        level.aiAnswer ? ['answer', 'request', 'why'] : [],
      );
      for (const words of Object.values(th.ai ?? {})) expect(words).toMatch(THAI);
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
    for (const level of ALL_LEVELS) {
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

  it('says in Thai what the driver of every recording does', () => {
    const driver = new Set(
      ALL_LEVELS.flatMap((level) => (level.controller ?? []).map((moment) => moment.words)),
    );
    expect(driver.size).toBeGreaterThan(20);
    expect([...driver].filter((words) => !THAI.test(TH_LABELS[words] ?? ''))).toEqual([]);
  });
});

describe('the projects in Thai (ADR 0033 D8)', () => {
  it('has every project, and no other', () => {
    expect(Object.keys(TH_PROJECTS).sort()).toEqual(PROJECTS.map((project) => project.id).sort());
  });

  it.each(PROJECTS.map((project) => [project.id, project] as const))(
    '%s has its page’s words in Thai',
    (_, project) => {
      const th = TH_PROJECTS[project.id]!;
      // A changed English project fails here: translate what changed, then set `from` to this.
      expect(th.from, `${project.id}: its English changed since it was translated`).toBe(
        projectFingerprint(project),
      );
      const shown = shownProject(project, TH_PROJECTS);
      for (const words of Object.values(shown)) expect(words).toMatch(THAI);
      expect(shownProject(project, null).title).toBe(project.title);
    },
  );
});
