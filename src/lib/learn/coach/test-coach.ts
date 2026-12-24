/**
 * For tests: the thinking helper's search on real runs (MicroPython in Node), and programs with a
 * mistake to find. The mistakes are planted as the ADR's measurement planted them (ADR 0039,
 * "Measured"): in the level's solution and in programs that go another way, one at a time, drawn
 * with a fixed seed, and only those that make the level fail.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { movingGeometry } from '../../ldraw/moving';
import { realBoxTable } from '../../ldraw/test-models';
import { loadRapier } from '../../sim/expect-runs';
import { runProgram, type LoadMicroPython, type SimInput } from '../../sim/runner';
import * as Blockly from 'blockly/core';
import { loadWorkspace, registerBlocks } from '../../blocks/register';
import { move, turn } from '../blocks';
import type { TrialRun } from '../check';
import { COURSE_MOVING, COURSE_ROBOTS, readCourseRobot } from '../course-robot';
import type { Level } from '../level';
import { PROGRAM_BLOCK, programWorkspace, type BlockState, type WorkspaceState } from '../program';
import { numberIn, programBlocks, withChoice, withNumber } from './blocks';
import { lookAt } from './look';
import {
  findPlaces,
  readOwnRun,
  type Found,
  type OwnRun,
  type SearchLimits,
  type SearchTools,
  type Tried,
} from './search';
import {
  choicesOf,
  openTalk,
  talk,
  type Line,
  type NamedBlock,
  type Talk,
  type TalkEvent,
} from './talk';
import { programRunner } from './try';

const load = loadMicroPython as unknown as LoadMicroPython;
const table = realBoxTable();
const text = readFileSync(
  join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOTS.claw.file),
  'utf8',
);
const read = readCourseRobot(text, table, 'claw')!;
const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
export const CLAW = {
  robot: read.robot,
  parts: { moving: geometry.parts, body: geometry.body },
};

/** One run in Node, as the page's worker makes it. */
export const runInNode = (input: SimInput) => runProgram(load, input, { loadRapier });

/** Every program the search tried, with what became of it: what the search itself never tells. */
export interface Watched {
  readonly found: Found;
  /** The run the child saw, and what the helper read of it. */
  readonly child: TrialRun;
  readonly own: OwnRun;
  /** The programs that passed, with the change in them. */
  readonly passing: readonly WorkspaceState[];
  readonly tried: readonly { readonly state: WorkspaceState; readonly physics: boolean }[];
}

/** No limit of time: a busy machine must not change what is found. */
export const COUNT_ONLY: SearchLimits = { changes: 40, timeMs: Infinity, tryMs: Infinity };

/** The child's run, with physics as on the page, then the search; `null` when the run passed. */
export async function watchSearch(
  level: Level,
  state: WorkspaceState,
  limits: SearchLimits = COUNT_ONLY,
  extra: Partial<SearchTools> = {},
): Promise<Watched | null> {
  const run = programRunner({ level, ...CLAW, run: runInNode });
  const child = await run(state, { physics: true, steps: false, limitMs: Infinity });
  if (!child) throw new Error(`${level.id}: the program could not be made`);
  if (child.passed) return null;
  const passing: WorkspaceState[] = [];
  const tried: { state: WorkspaceState; physics: boolean }[] = [];
  const tools: SearchTools = {
    now: () => performance.now(),
    ...extra,
    run: async (each, options): Promise<Tried | null> => {
      const out = await run(each, options);
      if (!options.steps) tried.push({ state: each, physics: options.physics });
      if (out?.passed) passing.push(each);
      return out;
    },
  };
  const own = await readOwnRun(state, child.run, tools, limits);
  if (!own) throw new Error(`${level.id}: the run could not be read`);
  const found = await findPlaces(level, state, own, tools, limits);
  return { found, child: child.run, own, passing, tried };
}

/** Numbers between 0 and 1 from a seed, the same each time (mulberry32). */
function drawing(name: string): () => number {
  let seed = 2166136261;
  for (const letter of name) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MISTAKES = ['number', 'direction', 'choice', 'order', 'extra', 'missing'] as const;
export type MistakeKind = (typeof MISTAKES)[number];

/** A program with one mistake, and where it is: the places the helper may rightly point at. */
export interface Planted {
  readonly kind: MistakeKind | 'first try' | 'the course’s';
  readonly what: string;
  readonly state: WorkspaceState;
  /** The blocks with the mistake, or beside the gap, by id. */
  readonly right: readonly string[];
}

const withIds = (blocks: readonly BlockState[]): BlockState[] =>
  blocks.map((block, index) => ({ ...block, id: `block-${index + 1}` }));

const planted = (
  kind: Planted['kind'],
  what: string,
  blocks: readonly BlockState[],
  right: readonly number[],
): Planted => ({
  kind,
  what,
  state: programWorkspace(withIds(blocks)),
  right: right.map((index) => `block-${index + 1}`),
});

/** One mistake of a kind in a program, or `null` when it has no place for it. */
function plant(
  program: readonly BlockState[],
  kind: MistakeKind,
  random: () => number,
): Planted | null {
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];
  const instead = (index: number, block: BlockState) =>
    program.map((each, i) => (i === index ? block : each));
  const index = Math.floor(random() * program.length);
  const block = program[index];
  if (!block) return null;
  switch (kind) {
    case 'number': {
      const { kind: of, value } = numberIn(block)!;
      const next =
        of === 'angle'
          ? value + pick([-60, -45, -30, -20, 20, 30, 45, 60])!
          : random() < 0.25
            ? 100
            : Math.max(
                10,
                value +
                  pick([-1, 1])! *
                    Math.max(20, Math.round((value * (0.15 + 0.5 * random())) / 10) * 10),
              );
      return planted(kind, `${value} to ${next}`, instead(index, withNumber(block, next)), [index]);
    }
    case 'direction': {
      if (block.type === 'mp_move_turn') {
        const { value } = numberIn(block)!;
        const turned = withNumber(block, -value);
        return planted(kind, `turn ${value} to ${-value}`, instead(index, turned), [index]);
      }
      const other = block.fields?.DIRECTION === 'FORWARD' ? 'BACKWARD' : 'FORWARD';
      const back = withChoice(block, 'DIRECTION', other);
      return planted(kind, `move ${other}`, instead(index, back), [index]);
    }
    case 'choice': {
      if (block.type !== 'mp_move') return null;
      const unit = pick(['ROTATIONS', 'SECONDS'])!;
      return planted(kind, unit, instead(index, withChoice(block, 'UNIT', unit)), [index]);
    }
    case 'order': {
      const next = program[index + 1];
      if (!next) return null;
      const swapped = [...program];
      swapped[index] = next;
      swapped[index + 1] = block;
      return planted(kind, `${index + 1} and ${index + 2}`, swapped, [index, index + 1]);
    }
    case 'extra': {
      const twice = [...program.slice(0, index + 1), block, ...program.slice(index + 1)];
      return planted(kind, `${index + 1} twice`, twice, [index, index + 1]);
    }
    case 'missing': {
      if (program.length < 2) return null;
      const beside = [index - 1, index].filter((at) => at >= 0 && at < program.length - 1);
      const without = program.filter((_, i) => i !== index);
      return planted(kind, `without ${index + 1}`, without, beside);
    }
  }
}

/** Another way to the same goal, where a level has one: a child's program is seldom ours. */
const OTHER_WAYS: Readonly<Record<string, readonly BlockState[]>> = {
  'moves-1': [move(250), move(200)],
  'moves-2': [turn(180), move(425)],
  'moves-3': [move(350), turn(-90), move(450)],
  'moves-5': [move(150), turn(-90), move(350), turn(90), move(650), turn(90), move(350)],
  'moves-6': [turn(-90), move(300), turn(90), move(350)],
  'moves-8': [move(450), turn(-90), move(300)],
  'moves-10': [
    turn(-45),
    move(283),
    turn(90),
    move(283),
    turn(-90),
    move(283),
    turn(90),
    move(140),
    move(143),
  ],
};

/** The programs a mistake is planted in: the level's solution, and another way. */
export const waysOf = (level: Level): readonly (readonly BlockState[])[] => [
  level.solution,
  ...(OTHER_WAYS[level.id] ? [OTHER_WAYS[level.id]!] : []),
];

/**
 * Programs with a mistake, for a level: `each` of every kind in each way. Whether one fails the
 * level is for the caller to see: any way that reaches the goal is right.
 */
export function mistakesFor(level: Level, each: number): Planted[] {
  const out: Planted[] = [];
  const seen = new Set<string>();
  for (const [way, program] of waysOf(level).entries()) {
    const random = drawing(`thinking helper ${level.id} ${way}`);
    for (const kind of MISTAKES) {
      for (let count = 0, again = 0; count < each && again < each * 6; again += 1) {
        const mistake = plant(program, kind, random);
        const key = JSON.stringify(mistake?.state);
        if (!mistake || seen.has(key)) continue;
        seen.add(key);
        out.push(mistake);
        count += 1;
      }
    }
  }
  return out;
}

/**
 * What a child may run first: the level's blocks as they come out of the toolbox, and with `more` a
 * few with numbers of their own. Often more than one thing is wrong in them, so no one block is the
 * right one to point at.
 */
export function firstTries(level: Level, more = false): Planted[] {
  const turns = level.blocks.some((item) => item.type === turn(90).type);
  const given = turns
    ? [[move(100)], [turn(90)], [turn(90), move(100)], [move(100), turn(90), move(100)]]
    : [[move(100)], [move(100), move(100)]];
  const own = turns
    ? [
        [turn(90), move(200)],
        [turn(-90), move(200)],
        [move(300), turn(-90)],
      ]
    : [[move(300), move(100)]];
  const tries = more ? [...given, [move(200)], [move(500)], ...own] : given;
  return tries.map((blocks) => planted('first try', `${blocks.length} blocks`, blocks, []));
}

/** The program a "find the mistake" level starts from: the course's own mistake. */
export const brokenProgram = (level: Level, mistake: number): Planted =>
  planted('the course’s', 'the level’s own', level.program, [mistake]);

/** The program's blocks as a sentence names them, in the language the blocks are in now. */
export function namedBlocks(state: WorkspaceState): NamedBlock[] {
  registerBlocks();
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, state);
    const out: NamedBlock[] = [];
    let block = workspace.getBlocksByType(PROGRAM_BLOCK)[0]?.getNextBlock() ?? null;
    for (; block; block = block.getNextBlock()) {
      // As the editor's `blockWords` (../../blocks/editor.ts).
      const words = block.toString(undefined, '…').replace(/\s+/g, ' ').trim();
      out.push({ id: block.id, words });
    }
    return out;
  } finally {
    workspace.dispose();
  }
}

/**
 * Every line the helper can say about a search, whatever the child answers and whenever the
 * search ends: every way through the conversation is walked.
 */
export function everyLine(order: readonly string[], { found, own }: Watched): Line[] {
  const lines = new Map<string, Line>();
  const seen = new Set<string>();
  const waiting = [openTalk(order)];
  const { trial, result } = own.run;
  while (waiting.length > 0) {
    const at = waiting.pop()!;
    // Two conversations that can go the same ways from here are walked once.
    const key = JSON.stringify({ ...at, lines: 0 });
    for (const line of at.lines) lines.set(JSON.stringify(line), line);
    if (seen.has(key)) continue;
    seen.add(key);
    for (const event of eventsOf(at)) waiting.push(talk(at, event));
  }
  return [...lines.values()];

  function eventsOf(at: Talk): TalkEvent[] {
    const choices = choicesOf(at);
    const spell = own.spells.find((each) => each.blockId === at.place?.blockId);
    const fair = (at.place && spell && lookAt(at.place, trial, result, spell.startMs)?.fair) ?? [];
    const next = found.places[at.found.length];
    return [
      ...(choices.blocks
        ? [null, ...order].map((block): TalkEvent => ({ do: 'answer', block }))
        : []),
      ...choices.look.map((answer): TalkEvent => ({ do: 'look', answer, fair })),
      ...choices.on.map((way): TalkEvent => ({ do: way })),
      next ? { do: 'found', place: next } : { do: 'searched' },
      { do: 'changed' },
    ];
  }
}

/** What a passing change put in the program: the numbers and the block's words not there before. */
export interface Secret {
  readonly words: readonly string[];
  readonly numbers: readonly number[];
}
export function secretsOf(child: WorkspaceState, passing: readonly WorkspaceState[]): Secret {
  const words = new Set<string>();
  const numbers = new Set<number>();
  const wordsBefore = new Set(namedBlocks(child).map((block) => block.words));
  const numbersBefore = new Set(programBlocks(child).map((block) => numberIn(block)?.value));
  for (const state of passing) {
    for (const block of namedBlocks(state)) {
      if (!wordsBefore.has(block.words)) words.add(block.words);
    }
    for (const block of programBlocks(state)) {
      const value = numberIn(block)?.value;
      if (value !== undefined && !numbersBefore.has(value)) numbers.add(value);
    }
  }
  return { words: [...words], numbers: [...numbers] };
}

/**
 * What a line gives away, in words for a failing test; none when it gives nothing away. `text` is
 * the line as it is shown. A block's number may be the same as a found value (block 3, 3 times),
 * so the line is checked by its parts first: it may hold a block of the program and nothing else.
 */
export function leaksIn(
  line: Line,
  text: string,
  blocks: readonly NamedBlock[],
  secret: Secret,
): string[] {
  const leaks: string[] = [];
  const parts = Object.keys(line).filter((part) => !['by', 'key', 'block'].includes(part));
  if (parts.length > 0) leaks.push(`it has a part of another kind: ${parts.join(', ')}`);
  const at = blocks.findIndex((block) => block.id === line.block);
  if (line.block !== undefined && at < 0) leaks.push('it names a block that is not there');
  // Without the block's own words and its number, a sentence has no digit left.
  let rest = text;
  if (at >= 0) rest = rest.replaceAll(blocks[at]!.words, '').replace(String(at + 1), '');
  if (/\d/.test(rest)) leaks.push('it has a number that is not the block’s');
  if (/[{}]/.test(text)) leaks.push('it has an empty slot');
  for (const number of secret.numbers) {
    if (new RegExp(`(?<!\\d)${Math.abs(number)}(?!\\d)`).test(rest)) {
      leaks.push(`it holds the number ${number}, which passes`);
    }
  }
  for (const words of secret.words) {
    if (text.includes(words)) leaks.push(`it holds the changed block: ${words}`);
  }
  return leaks;
}
