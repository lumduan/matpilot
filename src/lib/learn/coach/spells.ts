/**
 * When each block of the child's own run was done (ADR 0039), from the moments the simulation notes
 * as a block starts (ADR 0028), and which of those times to show. A block inside a loop is done many
 * times; a sentence such as "it is about to do block 3" has to be true of the moment shown, so a
 * moment is always the start or the end of one of these times, never one in between.
 */
import type { Pose } from '../../sim/engine';
import type { SimResult } from '../../sim/runner';
import { DEFINE_BLOCK } from '../program';
import { isLoop, type Node, type Tree } from './blocks';
import type { Place, Spell, Tried } from './search';

/** The blocks that run while each block does: the ones inside it, and in what it calls. */
function insideOf(tree: Tree): ReadonlyMap<string, ReadonlySet<string>> {
  const out = new Map<string, Set<string>>();
  const defines = new Map(
    tree.flatMap((node) => (node.block.type === DEFINE_BLOCK ? [[node.block.id, node]] : [])),
  );
  const fill = (node: Node, into: Set<string>, called: ReadonlySet<unknown>) => {
    for (const { nodes } of node.mouths) {
      for (const each of nodes) {
        into.add(each.block.id ?? '');
        fill(each, into, called);
      }
    }
    const callee = node.block.fields?.FUNC;
    const define = defines.get(callee as string) as Node | undefined;
    if (define && !called.has(callee)) {
      into.add(define.block.id ?? '');
      fill(define, into, new Set([...called, callee]));
    }
  };
  const each = (node: Node) => {
    const into = new Set<string>();
    fill(node, into, new Set());
    out.set(node.block.id ?? '', into);
    for (const { nodes } of node.mouths) nodes.forEach(each);
  };
  tree.forEach(each);
  return out;
}

/** Each time a block was done in a run, in the order they started. */
export function spellsOf(
  tree: Tree,
  starts: Tried['starts'],
  endMs: number,
  /** The program came to its end by itself. */
  finished: boolean,
): readonly Spell[] {
  const inside = insideOf(tree);
  const loops = new Set<string>();
  const seek = (node: Node) => {
    if (isLoop(node.block.type)) loops.add(node.block.id ?? '');
    for (const { nodes } of node.mouths) nodes.forEach(seek);
  };
  tree.forEach(seek);
  interface Open {
    readonly blockId: string;
    readonly startMs: number;
    endMs: number;
    cut: boolean;
    readonly rounds: number[];
  }
  const all: Open[] = [];
  const parts = new Map<string | null, Open[]>();
  for (const { blockId, timeMs, part = null } of starts) {
    const open = parts.get(part) ?? [];
    parts.set(part, open);
    // Whatever does not hold this block has ended; a loop is noted again at the end of each round.
    for (let top = open.at(-1); top; top = open.at(-1)) {
      const again = top.blockId === blockId && loops.has(blockId);
      if (again || inside.get(top.blockId)?.has(blockId)) break;
      top.endMs = timeMs;
      open.pop();
    }
    const top = open.at(-1);
    if (top?.blockId === blockId) top.rounds.push(timeMs);
    else {
      const spell = { blockId, startMs: timeMs, endMs, cut: false, rounds: [] };
      open.push(spell);
      all.push(spell);
    }
  }
  if (!finished) for (const open of parts.values()) for (const spell of open) spell.cut = true;
  return all.map(({ cut, rounds, ...spell }) => ({
    ...spell,
    ...(cut ? { cut: true as const } : {}),
    ...(loops.has(spell.blockId) ? { rounds } : {}),
  }));
}

/** Two robots this far apart, or turned this differently, are doing different things. */
const APART_MM = 6;
const APART_DEG = 4;

const apart = (a: Pose, b: Pose) =>
  Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm) > APART_MM ||
  Math.abs(a.headingDeg - b.headingDeg) > APART_DEG;

/** When two runs from the same start begin to differ, ms: at the end of the shorter, if not before. */
export function partAt(a: SimResult['frames'], b: SimResult['frames']): number {
  let j = 0;
  for (const frame of a) {
    while (j + 1 < b.length && b[j + 1]!.t <= frame.t) j += 1;
    const other = b[j];
    if (!other || other.t < frame.t - 100) return frame.t;
    if (apart(frame.pose, other.pose)) return frame.t;
  }
  return a.at(-1)?.t ?? 0;
}

/**
 * Which of the times a block was done to show: the last one that had begun when the child's run
 * began to differ from one where a change to that block passes. In a loop that is the round where
 * the block first makes a difference: the first round when it is wrong in every round, and the round
 * on the red card for a block that looks for red. `null` for a block that never ran.
 */
export function spellToShow(
  spells: readonly Spell[],
  blockId: string,
  differMs: number,
): Spell | null {
  const own = spells.filter((spell) => spell.blockId === blockId);
  return own.filter((spell) => spell.startMs <= differMs).at(-1) ?? own[0] ?? null;
}

/** The time a place's moment is the start or the end of. */
export const spellAt = (
  spells: readonly Spell[],
  { blockId, moment: { timeMs, when } }: Place,
): Spell | null =>
  spells.find(
    (spell) =>
      spell.blockId === blockId && (when === 'before' ? spell.startMs : spell.endMs) === timeMs,
  ) ?? null;
