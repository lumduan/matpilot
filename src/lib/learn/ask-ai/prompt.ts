/**
 * The ready-made text a learner copies and takes to an AI app of their own choice (the
 * maintainer's ask of 2026-12-24). MatPilot connects to nothing: the page makes the text, the
 * learner reads it, changes it, copies it and decides where it goes.
 *
 * It is made from the level's own data, so every level has one with nothing to write for it: what
 * the level asks, the robot, the learner's own program, and, after a run that did not pass, what
 * the check said and where the robot ended. Then how the AI is to help: as a tutor who asks, one
 * question at a time, and never writes the program. The learner's own thinking goes last; without
 * it, the text tells the AI to ask for it first.
 *
 * **Never the answer.** Nothing here reads a level's solution, its hints (the last one nearly
 * gives the answer), its best number of blocks, its test programs or a predict level's answer:
 * ./prompt.test.ts makes every text of every level with those parts made to throw when read.
 *
 * Framework-agnostic and without Blockly: the program comes as lines (./outline.ts).
 */
import { EN } from '../../i18n/en';
import type { WordKey, Words } from '../../i18n/words';
import { COURSE_PORTS, type CourseRobotKind } from '../course-robot';
import type { Level, Trial } from '../level';
import type { ShownLevel } from '../texts';

/** What a learner wants of the AI, in a level. */
export type AskKind = 'idea' | 'wrong' | 'life';
export const ASK_KINDS: readonly AskKind[] = ['idea', 'wrong', 'life'];

/**
 * A text is never longer than this. A learner reads it all before copying it, on a phone too:
 * their eyes are what keeps a name out of it. And it fits in one message: the smallest limit of
 * a chat app we found written down is 4,096 characters (a common messenger's, 2026-12-24).
 * A long program gives way (`fitted`); what the AI is told to do never does.
 */
export const MAX_ASK_LENGTH = 4000;

/**
 * What the learner types as their own thinking, at most: room for what the thinking helper wrote
 * for them (../coach/tell.ts) and a few sentences of their own.
 */
export const MAX_THOUGHT_LENGTH = 550;

/** A line of the program: a block's words, `depth` steps in; `off` when the block is turned off. */
export interface OutlineLine {
  readonly depth: number;
  readonly text: string;
  readonly off: boolean;
}

/** A stack of blocks: the program's own, a "when" block's, a block of your own, or a loose one. */
export interface OutlinePart {
  readonly kind: 'start' | 'when' | 'define' | 'loose';
  readonly lines: readonly OutlineLine[];
}

/** A robot's program; `who` in a level with two robots. */
export interface AskProgram {
  readonly who: 'A' | 'B' | null;
  readonly parts: readonly OutlinePart[];
}

/** A run that did not pass, as the page says it. */
export interface AskRun {
  /** What the check said, a sentence each, in the language shown. */
  readonly said: readonly string[];
  /** The version of the mat it was on. */
  readonly trial: Trial;
  /** With several versions: this one's name, and how many of them did not pass. */
  readonly version: {
    readonly name: string;
    readonly failed: number;
    readonly of: number;
  } | null;
  /** Where each robot started and stopped (the MAT frame). */
  readonly robots: readonly {
    readonly who: 'A' | 'B' | null;
    readonly start: Level['start'];
    readonly end: Level['start'];
  }[];
}

export interface LevelAsk {
  readonly kind: AskKind;
  readonly words: Words;
  readonly level: Level;
  /** The level's words in the language shown. */
  readonly shown: Pick<ShownLevel, 'title' | 'story' | 'question' | 'step'>;
  readonly goal: string;
  /** "4-2", "P1-2"; `null` for a level with none: a made level, today's. */
  readonly number: string | null;
  /** A level somebody made (ADR 0023), whose words are not MatPilot's. */
  readonly made?: boolean;
  /** The one sentence that names the idea of its unit or project (`ideaOf`); `null` for neither. */
  readonly idea: string | null;
  /** A thing on the mat, from its English name. */
  readonly label: (english: string) => string;
  /** The learner's program, or both robots'; none on a level with no blocks (a guide, a race). */
  readonly programs: readonly AskProgram[];
  readonly run: AskRun | null;
  readonly thought: string;
}

/** The sentence that names a unit's or a project's idea, or `null` when none is written yet. */
export function ideaOf(id: string, words: Words): string | null {
  const key = `askAi.idea.${id}`;
  return key in EN ? words(key as WordKey) : null;
}

const ROBOT_MORE: Readonly<Record<CourseRobotKind, WordKey | null>> = {
  claw: null,
  parking: 'askAi.p.robot.parking',
  cruise: 'askAi.p.robot.cruise',
  bumper: 'askAi.p.robot.bumper',
};

/** The level's robot, in a sentence or two: what it has, and on which ports. */
function robotWords(kind: CourseRobotKind, words: Words): string {
  const more = ROBOT_MORE[kind];
  return [
    words('askAi.p.robot', {
      left: COURSE_PORTS.left,
      right: COURSE_PORTS.right,
      claw: COURSE_PORTS.claw,
      leftColour: COURSE_PORTS.leftColour,
      rightColour: COURSE_PORTS.rightColour,
    }),
    ...(more ? [words(more, { port: COURSE_PORTS.distance })] : []),
  ].join(' ');
}

/** Whether a program has any block besides "when the program starts" and empty blocks of its own. */
const hasBlocks = (program: AskProgram) =>
  program.parts.some((part) => part.lines.length > 1 || part.kind === 'loose');

/** A program's lines, two spaces a step in, and what does not run said so. */
function programLines(program: AskProgram, words: Words): string[] {
  return program.parts.flatMap((part) => [
    ...(part.kind === 'loose' ? [words('askAi.p.loose')] : []),
    ...part.lines.map(({ depth, text, off }) => {
      const step = '  '.repeat(depth + (part.kind === 'loose' ? 1 : 0));
      return `${step}${text}${off ? ` ${words('askAi.p.off')}` : ''}`;
    }),
  ]);
}

/** The programs' lines, both robots' in a level with two. */
const allLines = (programs: readonly AskProgram[], words: Words): string[] =>
  programs.flatMap((program) => [
    ...(program.who ? [words('askAi.p.robotWho', { who: program.who })] : []),
    ...(hasBlocks(program) ? programLines(program, words) : [words('askAi.p.noBlocks')]),
  ]);

/** Lines in at most `room` characters: the end of a long list is left out, and said so. */
function fitted(lines: readonly string[], words: Words, room: number): string {
  const whole = lines.join('\n');
  if (whole.length <= room) return whole;
  const kept: string[] = [];
  let length = 0;
  for (const line of lines) {
    const more = words('askAi.p.more', { n: lines.length - kept.length });
    if (length + line.length + 1 + more.length > room) return [...kept, more].join('\n');
    kept.push(line);
    length += line.length + 1;
  }
  return kept.join('\n');
}

const mm = Math.round;
/** A heading from 0 to 359 degrees. */
const degrees = (heading: number) => ((Math.round(heading) % 360) + 360) % 360;

/**
 * At most this many things on the mat are named, and this many of the check's sentences: a
 * competition table has many more. Fewer when the program would not get PROGRAM_ROOM otherwise.
 */
const MOST_LISTED = [10, 6, 3, 2] as const;
/** Characters a program gets before the lists give way: more than any level's solution takes. */
const PROGRAM_ROOM = 1000;

/** The mat the run was on: its size, and what is on it and where. Hidden places are not said. */
function matLines(trial: Trial, label: LevelAsk['label'], words: Words, most: number): string[] {
  const { scene } = trial;
  const box = (name: string, x: number, y: number, width: number, height: number) =>
    words('askAi.p.thing', {
      name: label(name),
      left: mm(x),
      right: mm(x + width),
      bottom: mm(y),
      top: mm(y + height),
    });
  const things = [
    ...scene.zones
      .filter((zone) => !zone.hidden)
      .map((zone) => box(zone.label, zone.xMm, zone.yMm, zone.widthMm, zone.heightMm)),
    ...scene.parcels.map((each) =>
      box(
        each.label,
        each.xMm - each.sizeMm / 2,
        each.yMm - each.sizeMm / 2,
        each.sizeMm,
        each.sizeMm,
      ),
    ),
    ...scene.obstacles.map((each) =>
      box(
        each.label,
        each.xMm - each.lengthMm / 2,
        each.yMm - each.widthMm / 2,
        each.lengthMm,
        each.widthMm,
      ),
    ),
  ];
  return [
    words('askAi.p.mat', { width: mm(scene.widthMm), height: mm(scene.heightMm) }),
    ...things.slice(0, most).map((thing) => `- ${thing}`),
    ...(things.length > most
      ? [`- ${words('askAi.p.moreThings', { n: things.length - most })}`]
      : []),
    ...(scene.roads.length > 0 ? [`- ${words('askAi.p.lines')}`] : []),
  ];
}

/** What happened in the run: the check's sentences, then where each robot started and stopped. */
function runLines(run: AskRun, words: Words, most: number): string[] {
  const at = (pose: Level['start']) =>
    words('askAi.p.at', { x: mm(pose.xMm), y: mm(pose.yMm), deg: degrees(pose.headingDeg) });
  return [
    words('askAi.p.ran'),
    ...(run.version ? [`- ${words('askAi.p.version', { ...run.version })}`] : []),
    ...run.said.slice(0, most).map((each) => `- ${each}`),
    ...(run.said.length > most
      ? [`- ${words('askAi.p.moreThings', { n: run.said.length - most })}`]
      : []),
    ...run.robots.map(({ who, start, end }) => {
      const values = { from: at(start), to: at(end) };
      return `- ${who ? words('askAi.p.wentWho', { who, ...values }) : words('askAi.p.went', values)}`;
    }),
    `- ${words('askAi.p.degrees')}`,
  ];
}

/** The learner's own thinking, or that the AI is to ask for it first. The last part of a text. */
export const thoughtText = (thought: string, words: Words): string =>
  `${words('askAi.p.think')}\n${thought.trim() || words('askAi.p.noThought')}`;

/** Numbered lines. */
const numbered = (lines: readonly string[]) => lines.map((line, index) => `${index + 1}. ${line}`);

/** Parts with an empty line between them. */
const parts = (all: readonly (string | readonly string[] | null)[]) =>
  all
    .filter((part) => part !== null && part.length > 0)
    .map((part) => (typeof part === 'string' ? part : part!.join('\n')))
    .join('\n\n');

const cut = (text: string, most: number) =>
  text.length <= most ? text : `${text.slice(0, most - 1).trimEnd()}…`;

const ASK: Readonly<Record<AskKind, WordKey>> = {
  idea: 'askAi.p.ask.idea',
  wrong: 'askAi.p.ask.wrong',
  life: 'askAi.p.ask.life',
};
const HOW: Readonly<Record<AskKind, WordKey>> = {
  idea: 'askAi.p.how.idea',
  wrong: 'askAi.p.how.wrong',
  life: 'askAi.p.how.life',
};

/**
 * What the AI must not give away on a kind of level whose question a sentence would answer: where
 * the robot stops, and whether the program there is right (the `judge` levels of
 * feat/ai-wrote-this, 2026-12-24), and a race's best plan (ADR 0040). After a run the learner has
 * seen it; a race is never asked about with a run.
 */
const NOT_SAID: Readonly<Record<string, WordKey>> = {
  predict: 'askAi.p.how.predict',
  judge: 'askAi.p.how.judge',
  race: 'askAi.p.how.race',
};

/** A level's text to copy. */
export function levelAskText(ask: LevelAsk): string {
  const { kind, words, level, shown } = ask;
  const run = kind === 'wrong' ? ask.run : null;
  const notSaid = run ? undefined : NOT_SAID[level.kind];
  // What a guide level has of steps, and any other of blocks (a race has neither): the part that
  // may be long.
  const steps = numbered(
    (level.steps ?? []).map((step, index) => cut(shown.step(index, step.text), 160)),
  );
  const guide = ask.programs.length === 0;
  const lines = guide ? steps : allLines(ask.programs, words);
  const text = (long: string, most: number) =>
    parts([
      `${words('askAi.p.me')} ${words(ASK[kind])}`,
      [
        ask.number
          ? words('askAi.p.level', { n: ask.number, title: shown.title })
          : words('askAi.p.ownLevel', { title: shown.title }),
        // A made level's words are anybody's (a link, a file), and go to an AI as the learner's own.
        ...(ask.made ? [words('askAi.p.madeBySomebody')] : []),
        ...(shown.story.trim() ? [cut(shown.story.trim(), 600)] : []),
        words('askAi.p.goal', { goal: ask.goal }),
        ...(shown.question ? [words('askAi.p.question', { question: shown.question })] : []),
      ],
      ask.idea && words('askAi.p.idea', { idea: ask.idea }),
      guide && steps.length > 0 ? [words('askAi.p.steps'), long] : null,
      level.kind === 'race' ? words('askAi.p.race') : robotWords(level.robot ?? 'claw', words),
      guide ? null : [words(run ? 'askAi.p.programRan' : 'askAi.p.program'), long],
      run && runLines(run, words, most),
      run && matLines(run.trial, ask.label, words, most),
      [
        words('askAi.p.how'),
        ...numbered([
          words('askAi.p.how.tutor'),
          words('askAi.p.how.one'),
          words('askAi.p.how.noAnswer'),
          ...(notSaid ? [words(notSaid)] : []),
          words(HOW[kind]),
          words('askAi.p.how.language'),
          words('askAi.p.how.unsure'),
          words('askAi.p.how.private'),
        ]),
      ],
      thoughtText(ask.thought, words),
    ]);
  const needed = Math.min(lines.join('\n').length, PROGRAM_ROOM);
  const room = (most: number) => MAX_ASK_LENGTH - text('', most).length;
  const most = MOST_LISTED.find((each) => room(each) >= needed) ?? MOST_LISTED[3];
  return text(fitted(lines, words, room(most)), most);
}

/** A unit of the course or a project, for its own text. */
export interface PlaceAsk {
  readonly words: Words;
  /** "Unit 2: Loops", "Project 1: Staying in the lane". */
  readonly title: string;
  /** What it is about, in a sentence. */
  readonly about: string;
  /** A project's: how the real thing works. */
  readonly realThing?: string;
  readonly idea: string | null;
  readonly thought: string;
}

/** A unit's or a project's text to copy: its idea, an everyday example, and being quizzed. */
export function placeAskText(ask: PlaceAsk): string {
  const { words } = ask;
  return parts([
    `${words('askAi.p.me')} ${words('askAi.p.ask.place')}`,
    [words('askAi.p.part', { title: ask.title }), ask.about],
    ask.idea && words('askAi.p.idea', { idea: ask.idea }),
    ask.realThing ? words('askAi.p.realThing', { how: ask.realThing }) : null,
    [
      words('askAi.p.how'),
      ...numbered([
        words('askAi.p.how.tutor'),
        words('askAi.p.how.example'),
        words('askAi.p.how.quiz'),
        words('askAi.p.how.noProgram'),
        words('askAi.p.how.language'),
        words('askAi.p.how.unsure'),
        words('askAi.p.how.private'),
      ]),
    ],
    thoughtText(ask.thought, words),
  ]);
}

/**
 * The learner's own thinking with what the thinking helper wrote for them (../coach/tell.ts) in it:
 * in place of what it wrote before, else under their own words, which always stay. `null` for
 * nothing to tell: what it wrote about an earlier run goes, unless the learner made it their own.
 */
export function withTold(thought: string, before: string | null, now: string | null): string {
  const own = (before ? thought.replace(before, '') : thought).trim();
  return [own, now ?? ''].filter(Boolean).join('\n').slice(0, MAX_THOUGHT_LENGTH);
}

/**
 * The text a learner has changed by hand, with what they think changed from `was` to `now`: their
 * other changes stay. If they took that part away, it is put back at the end.
 */
export function withThought(edited: string, was: string, now: string, words: Words): string {
  const before = thoughtText(was, words);
  const after = thoughtText(now, words);
  const at = edited.lastIndexOf(before);
  if (at < 0) return `${edited.trimEnd()}\n\n${after}`;
  return edited.slice(0, at) + after + edited.slice(at + before.length);
}
