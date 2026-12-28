/**
 * The child's own program as a tree of blocks that can be changed (ADR 0039): the ones under "when
 * the program starts", from the top, those inside a loop or an "if" under the block that holds them,
 * then the stacks beside it ("define …", "when …") from the top of the page down.
 *
 * **A block's number is its place in reading order.** Every block that stands on a line of its own
 * counts, one after another as they are read, the ones inside a loop too: in "repeat, move, turn"
 * the repeat is block 1, the move inside it block 2. A number or a question held in a block's own
 * line ("colour sensor D sees red") is part of that block. "When the program starts" has no number.
 *
 * Read from Blockly's saved state, without Blockly.
 */
import {
  DEFINE_BLOCK,
  PROGRAM_BLOCK,
  WHEN_BLOCK,
  chain,
  type BlockState,
  type WorkspaceState,
} from '../program';

/** A block of the tree. `block` holds neither the blocks inside it nor the ones under it. */
export interface Node {
  block: BlockState;
  readonly mouths: readonly Mouth[];
}
/** A place of a block that holds other blocks, one under the other. */
export interface Mouth {
  readonly name: string;
  readonly nodes: Node[];
}
/** The stacks that run, "when the program starts" first. */
export type Tree = Node[];

/** The blocks under a hat are its next ones, not inside it. */
const UNDER = 'next';
const HATS_BY_NEXT: ReadonlySet<string> = new Set([PROGRAM_BLOCK, WHEN_BLOCK]);

/** The blocks that go round, which are a step at each new round (../../blocks/step-marks.ts). */
const LOOPS: ReadonlySet<string> = new Set([
  'controls_repeat_ext',
  'controls_whileUntil',
  'mp_forever',
  'mp_list_each',
]);
export const isLoop = (type: string): boolean => LOOPS.has(type);

/** Blocks with no place for another under them: nothing comes after them. */
const LAST: ReadonlySet<string> = new Set(['mp_forever', 'mp_stop_program']);

/** Whether the blocks can be joined like this: nothing stands under a block that has no place there. */
export const fits = (nodes: readonly Node[]): boolean =>
  nodes.every(({ mouths }) =>
    mouths.every(
      ({ nodes: inside }) =>
        inside.slice(0, -1).every(({ block }) => !LAST.has(block.type)) && fits(inside),
    ),
  );

/** The names of the places a block has for other blocks, from the top. */
export function mouthNames(block: BlockState): readonly string[] {
  const count = (key: string) => {
    const value = (block.extraState as Record<string, unknown> | undefined)?.[key];
    return typeof value === 'number' ? value : value === true ? 1 : 0;
  };
  const parts = (n: number) => Array.from({ length: n }, (_, index) => `DO${index}`);
  if (HATS_BY_NEXT.has(block.type)) return [UNDER];
  if (LOOPS.has(block.type) || block.type === DEFINE_BLOCK) return ['DO'];
  if (block.type === 'controls_if') {
    return [...parts(1 + count('elseIfCount')), ...(count('hasElse') ? ['ELSE'] : [])];
  }
  if (block.type === 'mp_at_once') return parts(Math.max(2, count('parts')));
  return [];
}

/** A stack of saved blocks, from its first, as nodes. */
export function nodesOf(first: BlockState | undefined): Node[] {
  const out: Node[] = [];
  for (let at = first; at; at = at.next?.block) {
    const names = mouthNames(at);
    const { next, inputs, ...rest } = at;
    const held = Object.entries(inputs ?? {});
    const own = Object.fromEntries(held.filter(([name]) => !names.includes(name)));
    out.push({
      block: { ...rest, ...(Object.keys(own).length > 0 ? { inputs: own } : {}) },
      mouths: names.map((name) => ({
        name,
        nodes: nodesOf(name === UNDER ? next?.block : inputs?.[name]?.block),
      })),
    });
    if (names.includes(UNDER)) break;
  }
  return out;
}

/** The saved block a node stands for, with the blocks inside it (not the ones under it). */
function saved({ block, mouths }: Node): BlockState {
  const inside = mouths.flatMap(({ name, nodes }) => {
    const first = chain(nodes.map(saved));
    return first ? [[name, { block: first }] as const] : [];
  });
  const under = inside.find(([name]) => name === UNDER);
  const inputs = {
    ...block.inputs,
    ...Object.fromEntries(inside.filter((each) => each !== under)),
  };
  return {
    ...block,
    ...(Object.keys(inputs).length > 0 ? { inputs } : {}),
    ...(under ? { next: under[1] } : {}),
  };
}

const runs = (block: BlockState) =>
  block.type === PROGRAM_BLOCK ||
  block.type === DEFINE_BLOCK ||
  (block.type === WHEN_BLOCK && block.enabled !== false);

/** The stacks of a program that run, in the order their blocks are counted. */
export function treeOf(state: WorkspaceState | null | undefined): Tree {
  const tops = (state?.blocks?.blocks ?? []).filter(runs);
  const start = tops.find((block) => block.type === PROGRAM_BLOCK);
  const beside = tops
    .filter((block) => block.type !== PROGRAM_BLOCK)
    .sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  return [...(start ? [start] : []), ...beside].flatMap((top) => nodesOf(top));
}

/** A tree of its own to change, with the same blocks in it. */
export const copyOf = (nodes: readonly Node[]): Node[] =>
  nodes.map(({ block, mouths }) => ({
    block,
    mouths: mouths.map(({ name, nodes: inside }) => ({ name, nodes: copyOf(inside) })),
  }));

/** The program with these stacks in place of its own; blocks that are not joined stay. */
export function withTree(state: WorkspaceState, tree: Tree): WorkspaceState {
  const left = [...tree];
  const of = (top: BlockState) => {
    const at = left.findIndex(({ block }) =>
      top.id === undefined || block.id === undefined
        ? block.type === top.type
        : block.id === top.id,
    );
    return at < 0 ? top : saved(left.splice(at, 1)[0]!);
  };
  return {
    ...state,
    blocks: {
      ...state.blocks,
      blocks: (state.blocks?.blocks ?? []).map((top) => (runs(top) ? of(top) : top)),
    },
  };
}

/** A block with a number, and where it stands. */
export interface Row {
  readonly node: Node;
  /** How far in it stands: 0 under a hat, 1 inside a loop of the program. */
  readonly depth: number;
  /** The block it is inside or under, a hat too; `null` for a hat. */
  readonly parent: Node | null;
  /** The blocks it stands among, and its place there. */
  readonly list: Node[];
  readonly index: number;
}

/** Every block with a number, in reading order. */
export function rowsOf(tree: Tree): Row[] {
  const out: Row[] = [];
  const add = (parent: Node, depth: number) => {
    for (const { nodes } of parent.mouths) {
      nodes.forEach((node, index) => {
        out.push({ node, depth, parent, list: nodes, index });
        add(node, depth + 1);
      });
    }
  };
  tree.forEach((node, index) => {
    const start = node.block.type === PROGRAM_BLOCK;
    if (!start) out.push({ node, depth: 0, parent: null, list: tree, index });
    add(node, start ? 0 : 1);
  });
  return out;
}

/** The blocks with a number, each without the ones inside it and under it. */
export const programBlocks = (state: WorkspaceState | null | undefined): readonly BlockState[] =>
  rowsOf(treeOf(state)).map(({ node }) => node.block);

/** The blocks with a number and how far in each stands, for a list to read. */
export const programRows = (
  state: WorkspaceState | null | undefined,
): readonly { readonly id: string; readonly depth: number }[] =>
  rowsOf(treeOf(state)).map(({ node, depth }) => ({ id: node.block.id ?? '', depth }));

/** What the blocks say, without their ids: two programs that do the same read the same. */
export const treeKey = (tree: Tree): string =>
  JSON.stringify(tree, (key, value: unknown) =>
    key === 'id' || key === 'x' || key === 'y' ? undefined : value,
  );

/** What the program does, as `treeKey`: a block moved about on the page is no change. */
export const programKey = (state: WorkspaceState | null | undefined): string =>
  treeKey(treeOf(state));

/**
 * What a block's number is about: how far, how much it turns, how many times, how long, where to
 * stop or decide, a number kept or handed on, how fast, a place on the mat.
 */
export type NumberKind =
  'mm' | 'angle' | 'times' | 'seconds' | 'limit' | 'value' | 'speed' | 'place';

/** Where numbers sit: a block's type and its input; `ARG_` stands for every input of a call. */
const NUMBER_KINDS: Readonly<Record<string, NumberKind>> = {
  'mp_move.AMOUNT': 'mm',
  'mp_move_turn.ANGLE': 'angle',
  'mp_follow_line.MM': 'mm',
  'controls_repeat_ext.TIMES': 'times',
  'mp_wait_seconds.SECONDS': 'seconds',
  'mp_square_wall.SECONDS': 'seconds',
  'mp_sensor_closer.DISTANCE': 'limit',
  'logic_compare.A': 'limit',
  'logic_compare.B': 'limit',
  'variables_set.VALUE': 'value',
  'math_change.DELTA': 'value',
  'math_arithmetic.A': 'value',
  'math_arithmetic.B': 'value',
  'mp_func_call.ARG_': 'value',
  'mp_move_speed.SPEED': 'speed',
  'mp_nav_drive_to.X': 'place',
  'mp_nav_drive_to.Y': 'place',
  'mp_nav_line.AT': 'place',
};

type Path = readonly string[];

/** A number typed in a block's line, or in a block held in it. */
export interface BlockNumber {
  readonly kind: NumberKind;
  readonly value: number;
  /** Where it is, from the block down. */
  readonly path: Path;
}

/** A menu on a block's line, or on a block held in it. */
export interface BlockMenu {
  /** The type of the block the menu is on. */
  readonly type: string;
  readonly field: string;
  readonly value: string;
  readonly path: Path;
}

function numberKind(block: BlockState, input: string): NumberKind | null {
  const kind = NUMBER_KINDS[`${block.type}.${input.startsWith('ARG_') ? 'ARG_' : input}`];
  // Rotations and seconds are not millimetres: that number is not one to work out.
  return !kind || (block.type === 'mp_move' && block.fields?.UNIT !== 'MM') ? null : kind;
}

/** The numbers of a block's own line, in the order they are read. */
export function numbersIn(block: BlockState): BlockNumber[] {
  const out: BlockNumber[] = [];
  const mouths = mouthNames(block);
  const look = (held: BlockState, path: Path) => {
    for (const [input, { block: over, shadow }] of Object.entries(held.inputs ?? {})) {
      if (path.length === 0 && mouths.includes(input)) continue;
      const inner = over ?? shadow;
      if (!inner) continue;
      const at = [...path, 'inputs', input, over ? 'block' : 'shadow'];
      const typed = Object.entries(inner.fields ?? {}).find(([, v]) => typeof v === 'number');
      const kind = numberKind(held, input);
      if (typed && kind) {
        out.push({ kind, value: typed[1] as number, path: [...at, 'fields', typed[0]] });
      } else look(inner, at);
    }
  };
  look(block, []);
  return out;
}

/** The menus of a block's own line, its own first. */
export function menusIn(block: BlockState): BlockMenu[] {
  const out: BlockMenu[] = [];
  const mouths = mouthNames(block);
  const look = (held: BlockState, path: Path) => {
    for (const [field, value] of Object.entries(held.fields ?? {})) {
      if (typeof value !== 'string') continue;
      out.push({ type: held.type, field, value, path: [...path, 'fields', field] });
    }
    for (const [input, { block: over, shadow }] of Object.entries(held.inputs ?? {})) {
      if (path.length === 0 && mouths.includes(input)) continue;
      const inner = over ?? shadow;
      if (inner) look(inner, [...path, 'inputs', input, over ? 'block' : 'shadow']);
    }
  };
  look(block, []);
  return out;
}

/** The block with something else at a path of `numbersIn` or `menusIn`. */
export function withAt(block: BlockState, path: Path, value: number | string): BlockState {
  const put = (at: unknown, [first, ...rest]: Path): unknown =>
    first === undefined
      ? value
      : { ...(at as object), [first]: put((at as Record<string, unknown>)?.[first], rest) };
  return put(block, path) as BlockState;
}

/** The first number of a block's line, or `null` when it has none the helper can work with. */
export const numberIn = (block: BlockState): BlockNumber | null => numbersIn(block)[0] ?? null;

/** The block with another first number. */
export function withNumber(block: BlockState, value: number): BlockState {
  const number = numberIn(block);
  return number ? withAt(block, number.path, value) : block;
}

/** The block with another choice on one of its menus. */
export const withChoice = (block: BlockState, field: string, value: string): BlockState => ({
  ...block,
  fields: { ...block.fields, [field]: value },
});

/** Whether the child can change a block: a stack a level gives as it is stays as it is. */
export const isOpen = (block: BlockState): boolean =>
  block.editable !== false && block.enabled !== false;
/** Whether the child can take a block out of its place. */
export const isLoose = (block: BlockState): boolean =>
  block.movable !== false && block.deletable !== false && block.enabled !== false;

/** A smaller piece of the program to look at by itself: what the robot does first. */
export interface Smaller {
  /** The first two blocks, the first one, or the first round of a repeat that comes first. */
  readonly kind: 'two' | 'one' | 'round';
  /** The block the piece ends with: once it is done, or its first round. */
  readonly block: string;
}

/** The blocks that bring the robot to another place, or turn it, and are done then. */
const MOVES: ReadonlySet<string> = new Set([
  'mp_move',
  'mp_move_turn',
  'mp_move_until',
  'mp_follow_line',
  'mp_follow_between_until',
  'mp_line_up',
  'mp_square_wall',
  'mp_nav_drive_to',
  'mp_nav_face',
  'mp_func_call',
]);

/**
 * The first piece of a program that takes the robot somewhere and ends, or `null` when it begins
 * with something else, or is nothing but that piece.
 */
export function smallerPiece(state: WorkspaceState | null | undefined): Smaller | null {
  const rows = rowsOf(treeOf(state));
  const [first, second] = rows;
  if (!first || !first.parent || rows.length < 2) return null;
  const block = (row: Row) => row.node.block.id ?? '';
  const moves = ({ node }: Row) => MOVES.has(node.block.type);
  if (
    first.node.block.type === 'controls_repeat_ext' &&
    rows.some((row) => row.depth > 0 && moves(row))
  ) {
    return { kind: 'round', block: block(first) };
  }
  if (first.node.mouths.length > 0) return null;
  if (rows.length > 2 && second && second.list === first.list && moves(second)) {
    return { kind: 'two', block: block(second) };
  }
  return moves(first) ? { kind: 'one', block: block(first) } : null;
}
