/**
 * A Learn level's program as Blockly saves it (JSON), read without Blockly (ADR 0022): the blocks
 * under "when the program starts", how many there are, and which kinds. The checker counts these
 * for a level's stars, and asks for a kind of block ("use a repeat") where a level teaches one.
 */

/** A block as Blockly's JSON serialisation writes it. */
export interface BlockState {
  readonly type: string;
  readonly id?: string;
  readonly x?: number;
  readonly y?: number;
  readonly fields?: Readonly<Record<string, unknown>>;
  readonly inputs?: Readonly<
    Record<string, { readonly block?: BlockState; readonly shadow?: BlockState }>
  >;
  readonly next?: { readonly block?: BlockState };
  readonly extraState?: unknown;
  readonly enabled?: boolean;
}

/** A workspace as Blockly's JSON serialisation writes it. */
export interface WorkspaceState {
  readonly blocks?: { readonly languageVersion?: number; readonly blocks?: readonly BlockState[] };
  readonly variables?: readonly unknown[];
}

export const PROGRAM_BLOCK = 'mp_program';

/** Blocks chained one under the other: the first, with each next one under it. */
export function chain(blocks: readonly BlockState[]): BlockState | undefined {
  return blocks.reduceRight<BlockState | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

/** A workspace with "when the program starts" and `blocks` under it. */
export function programWorkspace(blocks: readonly BlockState[]): WorkspaceState {
  const body = chain(blocks);
  return {
    blocks: {
      languageVersion: 0,
      blocks: [{ type: PROGRAM_BLOCK, x: 40, y: 40, ...(body ? { next: { block: body } } : {}) }],
    },
  };
}

/** Every block in a stack and inside it (not shadows), depth first. */
function blocksIn(block: BlockState | undefined): BlockState[] {
  const out: BlockState[] = [];
  let at = block;
  while (at) {
    out.push(at);
    for (const input of Object.values(at.inputs ?? {})) out.push(...blocksIn(input.block));
    at = at.next?.block;
  }
  return out;
}

export interface ProgramShape {
  /** The blocks that run: under "when the program starts" (not counting it, nor shadows). */
  readonly blocks: readonly BlockState[];
  /** Blocks not joined to it, which do not run. */
  readonly loose: number;
  /** There is a "when the program starts". */
  readonly hasStart: boolean;
}

/** What a saved workspace holds. */
export function programShape(state: WorkspaceState | null | undefined): ProgramShape {
  const tops = state?.blocks?.blocks ?? [];
  const start = tops.find((block) => block.type === PROGRAM_BLOCK);
  const running = start ? blocksIn(start).slice(1) : [];
  const loose = tops
    .filter((block) => block !== start)
    .reduce((sum, block) => sum + blocksIn(block).length, 0);
  return {
    blocks: running.filter((block) => block.enabled !== false),
    loose,
    hasStart: Boolean(start),
  };
}
