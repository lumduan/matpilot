import { describe, expect, it } from 'vitest';
import { LEVELS } from '../course';
import { levelTrials } from '../level';
import { ALL_LEVELS, PROJECTS } from '../projects';
import { englishFingerprint, projectFingerprint, shownLevel, shownProject } from './index';
import { ES_LABELS, ES_LEVELS, ES_PROJECTS } from './es';
import { TH_LABELS, TH_LEVELS, TH_PROJECTS } from './th';

const THAI = /[฀-๿]/;

/** The words two languages write the same way: a name on a mat, "Robot A". */
const SAME_IN_SPANISH = /^(Robot [AB]|Control|Sensor)$/;

/** The languages the levels are in beside English, and whether a text is in it. */
const LANGUAGES = [
  {
    name: 'Thai',
    levels: TH_LEVELS,
    labels: TH_LABELS,
    projects: TH_PROJECTS,
    reads: (text: string) => THAI.test(text),
  },
  {
    name: 'Spanish',
    levels: ES_LEVELS,
    labels: ES_LABELS,
    projects: ES_PROJECTS,
    // No letter is Spanish alone: a text that is still its English is not.
    reads: (text: string, english: string) =>
      text.trim() !== '' && (text !== english || SAME_IN_SPANISH.test(text)),
  },
] as const;

describe.each(LANGUAGES)('the Learn levels in $name (ADR 0029 step 2, ADR 0061)', (language) => {
  const { levels, labels, reads } = language;

  it('has every level, the course’s and the projects’ (ADR 0033 D5), and no other', () => {
    expect(Object.keys(levels).sort()).toEqual(ALL_LEVELS.map((level) => level.id).sort());
  });

  it.each(ALL_LEVELS.map((level) => [level.id, level] as const))(
    '%s has its words, as many as in English',
    (_, level) => {
      const text = levels[level.id]!;
      // A changed English level fails here: translate what changed, then set `from` to this.
      expect(text.from, `${level.id}: its English changed since it was translated`).toBe(
        englishFingerprint(level),
      );
      const not: string[] = [];
      const look = (words: string | undefined, english: string) => {
        if (!reads(words ?? '', english)) not.push(words ?? '(none)');
      };
      look(text.title, level.title);
      look(text.goal, level.goal);
      if (level.story.trim()) look(text.story, level.story);
      expect(text.hints).toHaveLength(level.hints.length);
      text.hints.forEach((hint, index) => look(hint, level.hints[index]!));
      expect(text.trials ?? []).toHaveLength((level.trials ?? []).length);
      expect(Boolean(text.label)).toBe(Boolean(level.label));
      expect(Boolean(text.question)).toBe(Boolean(level.prediction));
      expect(text.steps ?? []).toHaveLength((level.steps ?? []).length);
      // A judge level's AI answer: what was asked, the answer, and why it is right or wrong.
      expect(Object.keys(text.ai ?? {}).sort()).toEqual(
        level.aiAnswer ? ['answer', 'request', 'why'] : [],
      );
      for (const [part, words] of Object.entries(text.ai ?? {})) {
        look(words, String(level.aiAnswer![part as keyof typeof level.aiAnswer]));
      }
      expect(not).toEqual([]);
      // The page puts them in place: the versions' names by their place, the steps by theirs.
      const shown = shownLevel(level, levels);
      expect(shown.title).toBe(text.title);
      levelTrials(level).forEach((trial, index) =>
        expect(shown.version(index, trial.label)).not.toBe(''),
      );
    },
  );

  it('shows a level a table lacks (a made level) in its own words', () => {
    const level = LEVELS[1]!;
    const shown = shownLevel({ ...level, id: 'made-1' }, levels);
    expect(shown.title).toBe(level.title);
    expect(shown.hints).toEqual(level.hints);
    expect(shown.version(0, 'Blue card')).toBe('Blue card');
  });

  it('names every thing on every mat, for what a run’s check says (step 2b)', () => {
    const missing = new Set<string>();
    for (const level of ALL_LEVELS) {
      for (const trial of levelTrials(level)) {
        const { zones, parcels, obstacles } = trial.scene;
        for (const { label } of [...zones, ...parcels, ...obstacles]) {
          const named = labels[label];
          // A letter on the mat (A, B, C, X) stays a letter.
          if (!named || !(reads(named, label) || /^[A-Z]$/.test(label))) missing.add(label);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('says what the driver of every recording does', () => {
    const driver = new Set(
      ALL_LEVELS.flatMap((level) => (level.controller ?? []).map((moment) => moment.words)),
    );
    expect(driver.size).toBeGreaterThan(20);
    expect([...driver].filter((words) => !reads(labels[words] ?? '', words))).toEqual([]);
  });
});

describe.each(LANGUAGES)('the projects in $name (ADR 0033 D8)', ({ projects, reads }) => {
  it('has every project, and no other', () => {
    expect(Object.keys(projects).sort()).toEqual(PROJECTS.map((project) => project.id).sort());
  });

  it.each(PROJECTS.map((project) => [project.id, project] as const))(
    '%s has its page’s words',
    (_, project) => {
      const text = projects[project.id]!;
      // A changed English project fails here: translate what changed, then set `from` to this.
      expect(text.from, `${project.id}: its English changed since it was translated`).toBe(
        projectFingerprint(project),
      );
      const english = shownProject(project, null);
      for (const [part, words] of Object.entries(shownProject(project, projects))) {
        expect(reads(words, english[part as keyof typeof english] ?? ''), part).toBe(true);
      }
      expect(english.title).toBe(project.title);
    },
  );
});
