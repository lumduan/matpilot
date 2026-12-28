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
import { blockLine } from '../../blocks/block-words';
import { loadWorkspace, registerBlocks } from '../../blocks/register';
import { move, turn } from '../blocks';
import type { TrialRun } from '../check';
import {
  COURSE_MOVING,
  COURSE_ROBOTS,
  readCourseRobot,
  type CourseRobotKind,
} from '../course-robot';
import { hasProgram, levelTrials, solutionWorkspace, startWorkspace, type Level } from '../level';
import { programWorkspace, type BlockState, type WorkspaceState } from '../program';
import {
  copyOf,
  fits,
  isLoop,
  isLoose,
  isOpen,
  menusIn,
  numbersIn,
  programBlocks,
  programRows,
  rowsOf,
  smallerPiece,
  treeKey,
  treeOf,
  withAt,
  withTree,
  type BlockNumber,
  type Node,
  type Row,
} from './blocks';
import { otherChoices, otherWay } from './changes';
import { lookAt, zoneToReach } from './look';
import {
  findPlaces,
  readOwnRun,
  type Found,
  type OwnRun,
  type SearchLimits,
  type SearchTools,
  type Tried,
} from './search';
import { spellAt } from './spells';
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
function readRobot(kind: CourseRobotKind) {
  const file = join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOTS[kind].file);
  const read = readCourseRobot(readFileSync(file, 'utf8'), table, kind)!;
  const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
  return { robot: read.robot, parts: { moving: geometry.parts, body: geometry.body } };
}
const robots = new Map<CourseRobotKind, ReturnType<typeof readRobot>>();
/** The course's robot a level uses, read once. */
export function robotOf({ robot: kind = 'claw' }: Pick<Level, 'robot'>) {
  const known = robots.get(kind) ?? readRobot(kind);
  robots.set(kind, known);
  return known;
}

/**
 * Ends a loop that goes round without time going by, which the page's watchdog ends by stopping its
 * worker: here it would never end. A program that does nothing for so many rounds does not pass.
 */
const GUARD = `import _sim

_last = -1
_rounds = 0


def going():
    global _last, _rounds
    now = _sim.now()
    _rounds = _rounds + 1 if now == _last else 0
    _last = now
    if _rounds > 5000:
        raise RuntimeError('This loop never ends.')
    return True
`;
const guardLoops = (code: string) => {
  const guardedLines = code.replace(/^(\s*)while (.+):$/gm, '$1while _mp_guard.going() and ($2):');
  return guardedLines === code ? code : `import _mp_guard\n${guardedLines}`;
};

/** One run in Node, as the page's worker makes it. */
export const runInNode = (input: SimInput) =>
  runProgram(
    load,
    {
      ...input,
      files: [
        ...input.files.map((file) => ({ ...file, code: guardLoops(file.code) })),
        { name: '_mp_guard.py', code: GUARD },
      ],
    },
    { loadRapier },
  );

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

/**
 * The child's run, with physics as on the page, then the search; `null` when the run passed, or
 * when the page would not run the program and says why ("Where am I" started twice).
 */
export async function watchSearch(
  level: Level,
  state: WorkspaceState,
  limits: SearchLimits = COUNT_ONLY,
  extra: Partial<SearchTools> = {},
): Promise<Watched | null> {
  const run = programRunner({ level, ...robotOf(level), run: runInNode });
  const child = await run(state, { physics: true, steps: false, limitMs: Infinity });
  if (!child || child.passed) return null;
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

export const MISTAKES = [
  'number',
  'direction',
  'choice',
  'order',
  'extra',
  'missing',
  'loop',
] as const;
export type MistakeKind = (typeof MISTAKES)[number];

/** A program with one mistake, and where it is: the places the helper may rightly point at. */
export interface Planted {
  readonly kind: MistakeKind | 'first try' | 'the course’s';
  readonly what: string;
  readonly state: WorkspaceState;
  /** The blocks with the mistake, or beside the gap, by id. */
  readonly right: readonly string[];
}

/** The program with an id on every block; a block of your own keeps the one its uses name. */
export function withIds(state: WorkspaceState): WorkspaceState {
  const tree = copyOf(treeOf(state));
  const rows = rowsOf(tree);
  const taken = new Set(rows.map(({ node }) => node.block.id));
  let next = 1;
  for (const { node } of rows) {
    if (node.block.id) continue;
    while (taken.has(`block-${next}`)) next += 1;
    node.block = { ...node.block, id: `block-${next}` };
    next += 1;
  }
  return withTree(state, tree);
}

const idOf = (node: Node | null | undefined): string[] => (node?.block.id ? [node.block.id] : []);

/** One mistake of a kind in a program with ids, or `null` when it has no place for it. */
function plant(
  level: Level,
  state: WorkspaceState,
  kind: MistakeKind,
  random: () => number,
): Planted | null {
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];
  const tree = copyOf(treeOf(state));
  const rows = rowsOf(tree);
  const loose = rows.filter(({ node, parent }) => parent !== null && isLoose(node.block));
  const open = rows.filter(({ node }) => isOpen(node.block));
  const made = (what: string, right: readonly string[]): Planted | null =>
    fits(tree) ? { kind, what, state: withIds(withTree(state, tree)), right } : null;
  switch (kind) {
    case 'number': {
      const at = pick(
        open.flatMap((row) => numbersIn(row.node.block).map((number) => ({ row, number }))),
      );
      if (!at) return null;
      const { node } = at.row;
      const { path, value } = at.number;
      const next = wrongNumber(at.number, random, pick);
      node.block = withAt(node.block, path, next);
      return made(`${value} to ${next}`, idOf(node));
    }
    case 'direction': {
      const ways = open.flatMap(({ node }) => [
        ...numbersIn(node.block).flatMap(({ kind: of, path, value }) =>
          of === 'angle' && value !== 0
            ? [{ node, what: `turn ${-value}`, block: withAt(node.block, path, -value) }]
            : [],
        ),
        ...otherWay(node.block).map(({ block, idea }) => ({ node, what: idea, block })),
      ]);
      const at = pick(ways);
      if (!at) return null;
      at.node.block = at.block;
      return made(at.what, idOf(at.node));
    }
    case 'choice': {
      const offered = level.blocks.flatMap((item) =>
        item.kind === 'block' ? menusIn(item as unknown as BlockState) : [],
      );
      const [trial] = levelTrials(level);
      const ways = open.flatMap(({ node }) => [
        ...menusIn(node.block).flatMap(({ field, value, path, type }) =>
          type === 'mp_move' && field === 'UNIT' && value === 'MM'
            ? ['ROTATIONS', 'SECONDS'].map((unit) => ({
                node,
                block: withAt(node.block, path, unit),
              }))
            : // The other colour sensor of the course's robot.
              field === 'PORT' && (value === 'C' || value === 'D')
              ? [{ node, block: withAt(node.block, path, value === 'C' ? 'D' : 'C') }]
              : [],
        ),
        ...otherChoices(node.block, offered, trial!).map(({ block }) => ({ node, block })),
      ]);
      const at = pick(ways);
      if (!at) return null;
      const was = menusIn(at.node.block);
      const what = menusIn(at.block)
        .filter(({ value }, index) => value !== was[index]?.value)
        .map(({ field, value }) => `${field} ${value}`)
        .join(', ');
      at.node.block = at.block;
      return made(what, idOf(at.node));
    }
    case 'order': {
      const at = pick(
        loose.filter(
          ({ list, index }) => list[index + 1] !== undefined && isLoose(list[index + 1]!.block),
        ),
      );
      if (!at) return null;
      const { list, index } = at;
      const [a, b] = [list[index]!, list[index + 1]!];
      list.splice(index, 2, b, a);
      return made(`${a.block.type} and ${b.block.type}`, [...idOf(a), ...idOf(b)]);
    }
    case 'extra': {
      const at = pick(loose);
      if (!at) return null;
      const twice = withoutIds(at.node);
      const id = `twice-${rows.length}`;
      twice.block = { ...twice.block, id };
      at.list.splice(at.index + 1, 0, twice);
      return made(`${at.node.block.type} twice`, [...idOf(at.node), id]);
    }
    case 'missing': {
      const at = pick(loose);
      // A program with nothing left in it is not one to look at.
      if (!at || rows.length - rowsOf([at.node]).length < 1) return null;
      const { list, index, parent, node } = at;
      list.splice(index, 1);
      const beside = [list[index - 1], list[index]];
      // At the top or the bottom of a block it was inside, that block is beside the gap too.
      const right = [...beside, ...(beside.includes(undefined) ? [parent] : [])].flatMap(idOf);
      return made(`without ${node.block.type}`, right);
    }
    case 'loop': {
      const ways = loose.flatMap(({ node, list, index }) => {
        if (!isLoop(node.block.type)) return [];
        const inside = node.mouths[0]!.nodes;
        const next = list[index + 1];
        return [
          ...(inside.length > 0
            ? [
                {
                  what: 'out',
                  node,
                  moved: inside.at(-1)!,
                  go: () => list.splice(index + 1, 0, inside.pop()!),
                },
              ]
            : []),
          ...(next && isLoose(next.block)
            ? [
                {
                  what: 'in',
                  node,
                  moved: next,
                  go: () => inside.push(...list.splice(index + 1, 1)),
                },
              ]
            : []),
        ];
      });
      const at = pick(ways);
      if (!at) return null;
      at.go();
      return made(`${at.moved.block.type} ${at.what}`, [...idOf(at.moved), ...idOf(at.node)]);
    }
  }
}

function withoutIds(node: Node): Node {
  const [copy] = copyOf([node]);
  const each = (at: Node) => {
    const { id: _id, ...block } = at.block;
    void _id;
    at.block = block;
    for (const { nodes } of at.mouths) nodes.forEach(each);
  };
  each(copy!);
  return copy!;
}

/** A wrong number of the same kind: off as a child is off, not by a hair. */
function wrongNumber(
  { kind, value }: BlockNumber,
  random: () => number,
  pick: <T>(list: readonly T[]) => T | undefined,
): number {
  const off = (least: number) =>
    pick([-1, 1])! * Math.max(least, Math.round((value * (0.15 + 0.5 * random())) / 10) * 10);
  switch (kind) {
    case 'angle':
      return value + pick([-60, -45, -30, -20, 20, 30, 45, 60])!;
    case 'mm':
      return random() < 0.25 ? 100 : Math.max(10, value + off(20));
    case 'times':
      return Math.max(1, value + pick([-1, 1, 2])!);
    case 'seconds':
      return pick([value * 2, value * 0.5, value * 3, 0.1])!;
    case 'speed':
      return pick([10, 20, 100])!;
    case 'place':
      return Math.max(0, value + off(50));
    case 'limit':
    case 'value':
      return Math.abs(value) <= 10 && Number.isInteger(value)
        ? value + pick([-1, 1, 2])!
        : Number.isInteger(value)
          ? value + (Math.abs(value) < 100 ? pick([-1, 1])! * 20 : off(30))
          : pick([value * 2, value * 0.3, value * 4])!;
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
export const waysOf = (level: Level): readonly WorkspaceState[] =>
  [
    solutionWorkspace(level),
    ...(OTHER_WAYS[level.id] ? [programWorkspace(OTHER_WAYS[level.id]!)] : []),
  ].map(withIds);

/** Whether a program passes a level, as the page checks it. */
export async function passes(level: Level, state: WorkspaceState): Promise<boolean> {
  const run = programRunner({ level, ...robotOf(level), run: runInNode });
  const tried = await run(state, { physics: true, steps: false, limitMs: Infinity });
  return tried?.passed ?? false;
}

/**
 * The solution written another way, as a child may have it: a loop written out, or a move in two
 * halves; `null` when neither passes the level. A child's program is seldom ours.
 */
export async function rewritten(level: Level): Promise<WorkspaceState | null> {
  const state = withIds(solutionWorkspace(level));
  const writeOut = (rows: readonly Row[]) => {
    const row = rows.find(({ node }) => node.block.type === 'controls_repeat_ext');
    const times = row && numbersIn(row.node.block)[0]?.value;
    if (!row || !times || times * rowsOf([row.node]).length > 20) return false;
    const rounds = Array.from({ length: times }, () =>
      row.node.mouths[0]!.nodes.map((node) => withoutIds(node)),
    );
    row.list.splice(row.index, 1, ...rounds.flat());
    return true;
  };
  const inHalves = (rows: readonly Row[]) => {
    for (const { node, list, index, parent } of rows) {
      const [number] = numbersIn(node.block);
      if (!parent || node.block.type !== 'mp_move' || number?.kind !== 'mm') continue;
      if (number.value < 40) continue;
      const half = Math.round(number.value / 2);
      const first = withoutIds(node);
      first.block = withAt(first.block, number.path, half);
      node.block = withAt(node.block, number.path, number.value - half);
      list.splice(index, 0, first);
      return true;
    }
    return false;
  };
  for (const change of [writeOut, inHalves]) {
    const tree = copyOf(treeOf(state));
    if (!change(rowsOf(tree))) continue;
    const other = withIds(withTree(state, tree));
    if (await passes(level, other)) return other;
  }
  return null;
}

/**
 * Programs with a mistake, for a level: `each` of every kind in each way. Whether one fails the
 * level is for the caller to see: any way that reaches the goal is right.
 */
export function mistakesFor(level: Level, each: number, ways = waysOf(level)): Planted[] {
  const out: Planted[] = [];
  const seen = new Set<string>();
  for (const [way, program] of ways.entries()) {
    const random = drawing(`thinking helper ${level.id} ${way}`);
    for (const kind of MISTAKES) {
      for (let count = 0, again = 0; count < each && again < each * 6; again += 1) {
        const mistake = plant(level, program, kind, random);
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
 * Programs with two mistakes at once, `each` of every kind for the first one. Pointing at either is
 * right. Whether the two make the level fail is for the caller to see.
 */
export function twoMistakesFor(level: Level, each: number): Planted[] {
  const out: Planted[] = [];
  const random = drawing(`thinking helper ${level.id} twice`);
  for (const first of mistakesFor(level, each)) {
    const kind = MISTAKES[Math.floor(random() * MISTAKES.length)]!;
    const second = plant(level, first.state, kind, random);
    if (!second) continue;
    out.push({
      ...second,
      what: `${first.what}; ${second.what}`,
      right: [...new Set([...first.right, ...second.right])],
    });
  }
  return out;
}

/**
 * Whether a level could have the helper, by what kind of level it is: the child's own program runs
 * on the mat, with one robot, nothing to push, and a place to reach, which its questions are about.
 * Whether it does is measured (./scope.ts).
 */
export const couldHelp = (level: Level): boolean =>
  hasProgram(level) &&
  level.kind !== 'predict' &&
  level.kind !== 'judge' &&
  !level.partner &&
  levelTrials(level).every(
    (trial) =>
      trial.scene.parcels.length === 0 && trial.goals.some((goal) => zoneToReach(goal, trial)),
  );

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
  return tries.map((blocks) => ({
    kind: 'first try',
    what: `${blocks.length} blocks`,
    state: withIds(programWorkspace(blocks)),
    right: [],
  }));
}

/** The kind of the mistake that is the course's own. */
export const REPAIR = 'the course’s';

/**
 * The program a "find the mistake" level starts from: the course's own mistake. It is where the
 * program differs from the level's solution: the blocks that are not in it, and the ones beside a
 * block that is missing.
 */
export function brokenProgram(level: Level): Planted {
  const state = withIds(startWorkspace(level));
  const lines = (of: WorkspaceState) =>
    rowsOf(treeOf(of)).map(({ node, depth }) => ({
      id: node.block.id!,
      line: `${depth} ${treeKey([{ block: node.block, mouths: [] }])}`,
    }));
  const [a, b] = [lines(state), lines(withIds(solutionWorkspace(level)))];
  // The longest list of lines both have, in the same order.
  const both = a.map(() => b.map(() => 0));
  const at = (i: number, j: number) => both[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      both[i]![j] =
        a[i]!.line === b[j]!.line ? 1 + at(i + 1, j + 1) : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  const right = new Set<string>();
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && j < b.length && a[i]!.line === b[j]!.line) {
      i += 1;
      j += 1;
    } else if (j >= b.length || (i < a.length && at(i + 1, j) >= at(i, j + 1))) {
      right.add(a[i]!.id);
      i += 1;
    } else {
      for (const beside of [a[i - 1], a[i]]) if (beside) right.add(beside.id);
      j += 1;
    }
  }
  return { kind: REPAIR, what: 'the level’s own', state, right: [...right] };
}

/** The program's blocks as a sentence names them, in the language the blocks are in now. */
export function namedBlocks(state: WorkspaceState): NamedBlock[] {
  registerBlocks();
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, state);
    // As the page does, through the editor (../../blocks/editor.ts `blockLine`).
    return programRows(state).map((row) => {
      const block = workspace.getBlockById(row.id);
      return { ...row, words: block ? blockLine(block) : '' };
    });
  } finally {
    workspace.dispose();
  }
}

/**
 * Every line the helper can say about a search, whatever the child answers and whenever the
 * search ends: every way through the conversation is walked.
 */
export function everyLine(state: WorkspaceState, { found, own }: Watched): Line[] {
  const lines = new Map<string, Line>();
  const seen = new Set<string>();
  const order = programBlocks(state).map((block) => block.id!);
  const waiting = [openTalk(order, smallerPiece(state))];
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
    const spell = at.place && spellAt(own.spells, at.place);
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
  const numbersOf = (state: WorkspaceState) =>
    programBlocks(state).flatMap((block) => numbersIn(block).map(({ value }) => value));
  const numbersBefore = new Set(numbersOf(child));
  for (const state of passing) {
    // A block that was put in has no id yet, and is named by it.
    for (const block of namedBlocks(withIds(state))) {
      if (!wordsBefore.has(block.words)) words.add(block.words);
    }
    for (const value of numbersOf(state)) if (!numbersBefore.has(value)) numbers.add(value);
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
  // Without the block's own words, which the child has on the screen, and its number, a sentence
  // has no digit left and no word of a changed block.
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
    if (rest.includes(words)) leaks.push(`it holds the changed block: ${words}`);
  }
  return leaks;
}
