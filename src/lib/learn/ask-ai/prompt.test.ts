/**
 * The text a learner takes to an AI app of their own (./prompt.ts), made for every level, unit and
 * project, in English and Thai: never the answer, never too long, and an idea written for each.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENGLISH_BLOCKS, applyBlockLanguage, loadBlockLanguage } from '../../blocks/register';
import { LOCALES, type Locale } from '../../i18n/locales';
import { wordsFor, type WordKey } from '../../i18n/words';
import type { SimResult } from '../../sim/runner';
import type { TeamResult } from '../../sim/team';
import { checkRun, checkTeamRun, type Outline, type TrialRun } from '../check';
import { UNITS } from '../course';
import { hasProgram, levelTrials, solutionWorkspace, startWorkspace, type Level } from '../level';
import { programShape, programWorkspace, type WorkspaceState } from '../program';
import { OWN_LIMITS } from '../own-level';
import { placeNumber, placeOf } from '../cards';
import { ALL_LEVELS, PROJECTS } from '../projects';
import { plainNamer, say } from '../said';
import { levelTextsAsBlocksShown, shownLevel, shownProject } from '../texts';
import { TH_LABELS, TH_LEVELS, TH_PROJECTS } from '../texts/th';
import { programOutline } from './outline';
import {
  ASK_KINDS,
  MAX_ASK_LENGTH,
  MAX_THOUGHT_LENGTH,
  ideaOf,
  levelAskText,
  placeAskText,
  thoughtText,
  withTold,
  withThought,
  type AskKind,
  type AskProgram,
} from './prompt';
import { askRun } from './run';

const THAI = /[฀-๿]/;

/** The course robot's outline, about (../check.ts takes it only for goals it is inside). */
const OUTLINE: Outline = { minX: -92, maxX: 92, minY: -63, maxY: 63 };

/** Parts of a level that hold its answer, or nearly: no text may read them. */
const SECRET = [
  'solution',
  'solutionDefines',
  'hints',
  'best',
  'par',
  'blind',
  'naive',
  'naiveDefines',
  'answer',
  'aiAnswer',
];

/** The level with those parts, its partner's and its prediction's, made to throw when read. */
function guarded<T extends object>(value: T): T {
  return new Proxy(value, {
    get(target, key, receiver) {
      if (SECRET.includes(String(key))) throw new Error(`The text read the level’s ${String(key)}`);
      const inside: unknown = Reflect.get(target, key, receiver);
      return key === 'partner' || key === 'prediction'
        ? inside && guarded(inside as object)
        : inside;
    },
  });
}

/** A run where the robot, or both, stood still until the time was up: it fails every goal it can. */
function stoodStill(level: Level): TrialRun[] {
  const programs = startsOf(level);
  return levelTrials(level).map((trial) => {
    const still = (start: Level['start']): SimResult =>
      ({
        frames: [{ t: 0, pose: start, objects: [] }],
        events: [],
        end: { reason: 'time' },
        timeMs: 30000,
        sensorsMissing: [],
        wallContacts: [],
        physics: { pushable: [], contacts: [] },
        programDrive: null,
      }) as unknown as SimResult;
    const a = still(trial.start ?? level.start);
    if (!level.partner) {
      const verdict = checkRun(level, a, programShape(programs[0]), OUTLINE, trial);
      return { trial, result: a, verdict };
    }
    const team: TeamResult = {
      robots: [a, still(level.partner.start)].map((result, k) => ({
        name: k === 0 ? 'A' : 'B',
        result,
        endedAt: null,
        waitingSince: 0,
      })),
      timeMs: 30000,
      touches: [],
      messages: [],
    };
    const shapes = { a: programShape(programs[0]), b: programShape(programs[1]) };
    return { trial, result: a, team, verdict: checkTeamRun(level, team, shapes, OUTLINE, trial) };
  });
}

const startsOf = (level: Level): WorkspaceState[] => [
  startWorkspace(level),
  ...(level.partner
    ? [programWorkspace(level.partner.program, level.defines ?? [], level.variables ?? [])]
    : []),
];
const solutionsOf = (level: Level): WorkspaceState[] => [
  solutionWorkspace(level),
  ...(level.partner
    ? [programWorkspace(level.partner.solution, level.defines ?? [], level.variables ?? [])]
    : []),
];

const outlines = (states: readonly WorkspaceState[]): AskProgram[] =>
  states.map((state, k) => ({
    who: states.length > 1 ? (k === 0 ? 'A' : 'B') : null,
    parts: programOutline(state),
  }));

/** Each line a program shows, without its steps in. */
const linesOf = (programs: readonly AskProgram[]) =>
  programs.flatMap((program) =>
    program.parts.flatMap((part) => part.lines.map((line) => line.text)),
  );

/** What runs of one program, its lines in order. */
const orderOf = (program: AskProgram) =>
  program.parts
    .filter((part) => part.kind !== 'loose')
    .flatMap((part) => part.lines.map((line) => line.text))
    .join('\n');

/** A level's text as its page makes it, with these programs. */
function textOf(
  level: Level,
  kind: AskKind,
  locale: Locale,
  programs: readonly AskProgram[] = outlines(startsOf(level)),
  thought = '',
): string {
  const run = hasProgram(level);
  const texts = locale === 'th' ? levelTextsAsBlocksShown(TH_LEVELS, 'th', true) : null;
  const shown = shownLevel(level, texts);
  const words = wordsFor(locale, true);
  const label = (english: string) => (locale === 'th' ? (TH_LABELS[english] ?? english) : english);
  const place = placeOf(level)!;
  return levelAskText({
    kind,
    words,
    level: guarded(level),
    shown: { title: shown.title, story: shown.story, question: shown.question, step: shown.step },
    goal: shown.goal,
    number: placeNumber(level),
    idea: ideaOf(place.kind === 'unit' ? place.unit.id : place.project.id, words),
    label,
    programs: run ? programs : [],
    run:
      kind === 'wrong' && run
        ? askRun(guarded(level), stoodStill(level), {
            say: (said) => say(said, { ...plainNamer(locale), locale, label }),
            version: shown.version,
            predicted: null,
          })
        : null,
    thought,
  });
}

/** What the page can ask about a level: "what went wrong" needs a run of a program. */
const kindsOf = (level: Level) => ASK_KINDS.filter((kind) => kind !== 'wrong' || hasProgram(level));

afterAll(() => applyBlockLanguage(ENGLISH_BLOCKS));

describe.each(LOCALES)('a level’s text in “%s”', (locale) => {
  beforeAll(async () => applyBlockLanguage(await loadBlockLanguage(locale)));

  it.each(ALL_LEVELS.map((level) => [level.id, level] as const))(
    '%s: asks with the level’s own data, and never holds its answer',
    (_, level) => {
      const starts = outlines(startsOf(level));
      const given = new Set(linesOf(starts));
      const solutions = outlines(solutionsOf(level)).filter(
        (solution, k) => orderOf(solution) !== orderOf(starts[k]!),
      );
      if (['build', 'fix', 'challenge'].includes(level.kind)) {
        expect(solutions).not.toHaveLength(0);
      }
      const answers = linesOf(solutions).filter((line) => !given.has(line));
      const shown = shownLevel(level, locale === 'th' ? TH_LEVELS : null);
      for (const kind of kindsOf(level)) {
        const text = textOf(level, kind, locale, starts);
        const lines = text.split('\n').map((line) => line.trim());
        // No line of the solution that the level does not give, not the given ones in the
        // solution's order (a level may give every block and ask for the order), and no hint.
        for (const answer of answers) expect(lines, `${kind}: ${answer}`).not.toContain(answer);
        for (const solution of solutions) {
          expect(lines.join('\n'), kind).not.toContain(orderOf(solution));
        }
        for (const hint of shown.hints) expect(text, kind).not.toContain(hint);
        expect(text).toContain(shown.title);
        expect(text).toContain(shown.goal);
        // Every slot filled, nothing left out, nobody's address or product.
        expect(text).not.toMatch(/\{[a-zA-Z0-9]+\}|undefined|NaN|\[object/);
        expect(text).not.toMatch(/https?:|www\.|ChatGPT|OpenAI|Gemini|Claude|Anthropic|Copilot/i);
        expect(text.length, kind).toBeLessThanOrEqual(MAX_ASK_LENGTH);
      }
    },
  );

  it('keeps under the limit whatever the learner builds and thinks, the instructions whole', () => {
    const thought = 'x'.repeat(MAX_THOUGHT_LENGTH);
    const words = wordsFor(locale, true);
    let cut = 0;
    for (const level of ALL_LEVELS.filter(hasProgram)) {
      // The solution, and sixty loose blocks beside it: more than any level needs.
      const longer = outlines(solutionsOf(level)).map((program) => ({
        ...program,
        parts: [
          ...program.parts,
          ...Array.from({ length: 60 }, (_, k) => ({
            kind: 'loose' as const,
            lines: [{ depth: 0, text: `turn left ${k}°`, off: false }],
          })),
        ],
      }));
      for (const kind of kindsOf(level)) {
        const text = textOf(level, kind, locale, longer, thought);
        expect(text.length, `${level.id} ${kind}`).toBeLessThanOrEqual(MAX_ASK_LENGTH);
        expect(text).toContain(words('askAi.p.how.noAnswer'));
        expect(text.endsWith(thoughtText(thought, words))).toBe(true);
        if (text.includes('(…')) cut += 1;
      }
    }
    expect(cut).toBeGreaterThan(0);
  });

  it('tells the AI what a race is, and that no plan may be given (ADR 0040)', () => {
    const words = wordsFor(locale, true);
    for (const level of ALL_LEVELS) {
      const text = textOf(level, 'idea', locale);
      for (const key of ['askAi.p.race', 'askAi.p.how.race'] as const) {
        expect(text.includes(words(key)), `${level.id} ${key}`).toBe(level.kind === 'race');
      }
    }
  });

  it('says what the check said and where the robot stopped, only for what went wrong', () => {
    const level = ALL_LEVELS.find((each) => each.id === 'moves-2')!;
    const words = wordsFor(locale, true);
    const ran = words('askAi.p.ran');
    expect(textOf(level, 'wrong', locale)).toContain(ran);
    expect(textOf(level, 'wrong', locale)).toContain(
      words('askAi.p.went', {
        from: words('askAi.p.at', { x: level.start.xMm, y: level.start.yMm, deg: 0 }),
        to: words('askAi.p.at', { x: level.start.xMm, y: level.start.yMm, deg: 0 }),
      }),
    );
    expect(textOf(level, 'idea', locale)).not.toContain(ran);
    expect(textOf(level, 'life', locale)).not.toContain(ran);
  });

  it('tells a predict level’s AI not to say where the robot stops', () => {
    const words = wordsFor(locale, true);
    for (const level of ALL_LEVELS) {
      expect(textOf(level, 'idea', locale).includes(words('askAi.p.how.predict')), level.id).toBe(
        level.kind === 'predict',
      );
    }
  });

  it('asks for the learner’s own thinking when there is none', () => {
    const words = wordsFor(locale, true);
    const level = ALL_LEVELS.find((each) => each.id === 'loops-3')!;
    expect(textOf(level, 'idea', locale)).toContain(words('askAi.p.noThought'));
    const mine = textOf(level, 'idea', locale, undefined, '  three is one too few ');
    expect(mine.endsWith(`${words('askAi.p.think')}\nthree is one too few`)).toBe(true);
    expect(mine).not.toContain(words('askAi.p.noThought'));
  });
});

describe('the words of a level somebody made', () => {
  it('are said to be no instructions, and a course level’s are not', () => {
    const level = ALL_LEVELS.find((each) => each.id === 'moves-1')!;
    for (const locale of LOCALES) {
      const words = wordsFor(locale);
      const ask = (number: string | null, made: boolean) =>
        levelAskText({
          words,
          level,
          shown: { title: 'T', story: 'S', question: null, step: (_, text) => text },
          goal: 'G',
          number,
          made,
          idea: null,
          label: (english) => english,
          kind: 'idea',
          programs: [],
          run: null,
          thought: '',
        });
      const line = words('askAi.p.madeBySomebody');
      expect(ask(null, true)).toContain(line);
      // Before the words themselves.
      expect(ask(null, true).indexOf(line)).toBeLessThan(ask(null, true).indexOf('\nS\n'));
      expect(ask('1-1', false)).not.toContain(line);
      // Today's level has no number, and is MatPilot's own.
      expect(ask(null, false)).not.toContain(line);
    }
  });
});

describe('a made level with as much to say as one may have (own-level.ts, OWN_LIMITS)', () => {
  const words = wordsFor('en');
  // The blocks in the text's own language: the languages above leave the last one's.
  beforeAll(() => applyBlockLanguage(ENGLISH_BLOCKS));
  const long = (length: number) => 'word '.repeat(length / 5).trim();
  const ask = {
    words,
    shown: {
      title: long(OWN_LIMITS.title),
      story: long(OWN_LIMITS.story),
      question: null,
      step: (_: number, text: string) => text,
    },
    goal: long(OWN_LIMITS.goal),
    number: null,
    made: true,
    idea: null,
    label: (english: string) => english,
    thought: 'x'.repeat(MAX_THOUGHT_LENGTH),
  };

  it('keeps under the limit as a guide, the last steps left out', () => {
    const level = {
      ...ALL_LEVELS.find((each) => each.kind === 'guide')!,
      steps: Array.from({ length: OWN_LIMITS.steps }, () => ({ text: long(OWN_LIMITS.step) })),
    } as unknown as Level;
    const text = levelAskText({ ...ask, kind: 'idea', level, programs: [], run: null });
    expect(text.length).toBeLessThanOrEqual(MAX_ASK_LENGTH);
    expect(text).toContain('1. word');
    expect(text).toContain('more lines)');
    expect(text).toContain(words('askAi.p.how.private'));
  });

  it('keeps under the limit after a run: the mat gives way before the program does', () => {
    const base = ALL_LEVELS.find((each) => each.id === 'mission-1')!;
    const zones = Array.from({ length: OWN_LIMITS.zones }, (_, k) => ({
      ...base.scene.zones[0]!,
      id: `z${k}`,
      label: long(OWN_LIMITS.label),
    }));
    const level = { ...base, scene: { ...base.scene, zones } } as Level;
    const trial = levelTrials(level)[0]!;
    const run = {
      said: Array.from({ length: 12 }, () => long(120)),
      trial,
      version: { name: long(OWN_LIMITS.label), failed: 2, of: 3 },
      robots: [{ who: null, start: level.start, end: level.start }],
    };
    const programs = outlines(solutionsOf(ALL_LEVELS.find((each) => each.id === 'minutes-4')!));
    const text = levelAskText({ ...ask, kind: 'wrong', level, programs, run });
    expect(text.length).toBeLessThanOrEqual(MAX_ASK_LENGTH);
    for (const line of linesOf(programs)) expect(text).toContain(line);
    expect(text).toMatch(/^- and \d+ more$/m);
    expect(text).toContain(words('askAi.p.how.private'));
  });
});

describe.each(LOCALES)('a unit’s and a project’s text in “%s”', (locale) => {
  const words = wordsFor(locale, true);
  const places = [
    ...UNITS.map((unit) => ({
      id: unit.id,
      title: words(`unit.${unit.id}.title` as WordKey),
      about: words(`unit.${unit.id}.about` as WordKey),
    })),
    ...PROJECTS.map((project) => ({
      id: project.id,
      ...shownProject(project, locale === 'th' ? TH_PROJECTS : null),
    })),
  ];

  it.each(places.map((place) => [place.id, place] as const))(
    '%s has one sentence naming its idea, and a text about it',
    (id, place) => {
      // A new unit or project needs `askAi.idea.<id>` in ../../i18n/en.ts and th.ts: one sentence
      // that names its idea, with an example from everyday life.
      const idea = ideaOf(id, words);
      expect(idea, `askAi.idea.${id} is missing`).not.toBeNull();
      expect(idea!.length).toBeGreaterThan(40);
      expect(idea!.length).toBeLessThan(260);
      if (locale === 'th') expect(idea).toMatch(THAI);
      else expect(idea).not.toMatch(THAI);
      const text = placeAskText({ words, ...place, idea, thought: '' });
      for (const part of [place.title, place.about, idea!, words('askAi.p.how.quiz')]) {
        expect(text).toContain(part);
      }
      expect(text).not.toMatch(/\{[a-zA-Z0-9]+\}|undefined/);
      expect(text.length).toBeLessThanOrEqual(MAX_ASK_LENGTH - MAX_THOUGHT_LENGTH);
    },
  );
});

describe('a text changed by hand', () => {
  const words = wordsFor('en');
  const text = `Hello\n\n${thoughtText('', words)}`;

  it('keeps the learner’s changes when what they think changes', () => {
    const changed = text.replace('Hello', 'Good morning');
    const first = withThought(changed, '', 'It turned', words);
    expect(first).toBe(`Good morning\n\n${thoughtText('It turned', words)}`);
    expect(withThought(first, 'It turned', 'It turned too far', words)).toBe(
      `Good morning\n\n${thoughtText('It turned too far', words)}`,
    );
    expect(withThought(first, 'It turned', '', words)).toBe(changed);
  });

  it('puts what they think at the end when they took that part away', () => {
    expect(withThought('Hello\n', '', 'It turned', words)).toBe(
      `Hello\n\n${thoughtText('It turned', words)}`,
    );
  });
});

describe('what the thinking helper wrote for the learner', () => {
  it('goes under their own words, which stay', () => {
    expect(withTold('', null, 'From block 2.')).toBe('From block 2.');
    expect(withTold('It turned too far. ', null, 'From block 2.')).toBe(
      'It turned too far.\nFrom block 2.',
    );
  });

  it('is changed for what it writes next, and goes with the run it was about', () => {
    const first = withTold('Mine.', null, 'From block 2.');
    expect(withTold(first, 'From block 2.', 'From block 3.')).toBe('Mine.\nFrom block 3.');
    expect(withTold(first, 'From block 2.', null)).toBe('Mine.');
    expect(withTold('From block 2, I am sure.', 'From block 2.', null)).toBe(
      'From block 2, I am sure.',
    );
  });

  it('never makes the thinking longer than its box', () => {
    const own = 'x'.repeat(MAX_THOUGHT_LENGTH);
    expect(withTold(own, null, 'From block 2.')).toBe(own);
  });
});
