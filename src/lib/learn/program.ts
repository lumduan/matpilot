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

/** A level's variable's id, so its blocks can name it before the child makes any. */
export const variableId = (name: string) => `var-${name}`;

/** Blocks chained one under the other: the first, with each next one under it. */
export function chain(blocks: readonly BlockState[]): BlockState | undefined {
  return blocks.reduceRight<BlockState | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

/**
 * A workspace with "when the program starts" and `blocks` under it, and blocks of your own (each
 * a "define" block) beside it.
 */
export function programWorkspace(
  blocks: readonly BlockState[],
  defines: readonly BlockState[] = [],
  variables: readonly string[] = [],
): WorkspaceState {
  const body = chain(blocks);
  // Under the program, where a narrow screen still shows them: about 48 px a block.
  let y = 40 + 60 + 48 * blocksIn(body).length;
  const placed = defines.map((block) => {
    const at = { ...block, x: 40, y };
    y += 80 + 48 * blocksIn(block).length;
    return at;
  });
  return {
    blocks: {
      languageVersion: 0,
      blocks: [
        { type: PROGRAM_BLOCK, x: 40, y: 40, ...(body ? { next: { block: body } } : {}) },
        ...placed,
      ],
    },
    ...(variables.length > 0
      ? { variables: variables.map((name) => ({ name, id: variableId(name) })) }
      : {}),
  };
}

/** Every block in a stack and inside it (not shadows), depth first. */
export function blocksIn(block: BlockState | undefined): BlockState[] {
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

/** A block of your own (../blocks/functions.ts): its blocks run when a call runs them. */
export const DEFINE_BLOCK = 'mp_func_define';

/** "when …" (../blocks/events.ts, ADR 0025 D1 C): its blocks run beside the program. */
export const WHEN_BLOCK = 'mp_when';

/** What a saved workspace holds. */
export function programShape(state: WorkspaceState | null | undefined): ProgramShape {
  const tops = state?.blocks?.blocks ?? [];
  const start = tops.find((block) => block.type === PROGRAM_BLOCK);
  const defines = tops.filter((block) => block.type === DEFINE_BLOCK);
  // A "when" block runs while the program does, if it is turned on.
  const whens = tops.filter((block) => block.type === WHEN_BLOCK && block.enabled !== false);
  const running = [
    ...(start ? blocksIn(start).slice(1) : []),
    // A "define" or "when" block and the blocks in it count: they are part of the program.
    ...defines.flatMap((block) => blocksIn(block)),
    ...whens.flatMap((block) => blocksIn(block)),
  ];
  const loose = tops
    .filter((block) => block !== start && !defines.includes(block) && !whens.includes(block))
    .reduce((sum, block) => sum + blocksIn(block).length, 0);
  return {
    blocks: running.filter((block) => block.enabled !== false),
    loose,
    hasStart: Boolean(start),
  };
}
