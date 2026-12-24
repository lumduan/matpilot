/**
 * The child's own program as a list of blocks that can be changed (ADR 0039): the ones under "when
 * the program starts", from the top. Block 3 is the third of them, and that is all the helper ever
 * calls a block, besides the words the block shows.
 *
 * Read from Blockly's saved state, without Blockly. Unit 1's levels have no block with others
 * inside it; when a level that has them gets the helper, `KNOWN_BLOCKS` fails its test first.
 */
import { PROGRAM_BLOCK, chain, type BlockState, type WorkspaceState } from '../program';

/** The blocks under "when the program starts", from the top, each without the ones after it. */
export function programBlocks(state: WorkspaceState | null | undefined): readonly BlockState[] {
  const start = state?.blocks?.blocks?.find((block) => block.type === PROGRAM_BLOCK);
  const out: BlockState[] = [];
  let at = start?.next?.block;
  while (at) {
    const { next, ...block } = at;
    out.push(block);
    at = next?.block;
  }
  return out;
}

/** The same program with other blocks under "when the program starts". */
export function withBlocks(state: WorkspaceState, blocks: readonly BlockState[]): WorkspaceState {
  const first = chain(blocks);
  return {
    ...state,
    blocks: {
      ...state.blocks,
      blocks: (state.blocks?.blocks ?? []).map((top) => {
        if (top.type !== PROGRAM_BLOCK) return top;
        const { next: _next, ...start } = top;
        void _next;
        return first ? { ...start, next: { block: first } } : start;
      }),
    },
  };
}

/** What the blocks say, without their ids: two programs that do the same read the same. */
export const blocksKey = (blocks: readonly BlockState[]): string =>
  JSON.stringify(blocks, (key, value: unknown) =>
    key === 'id' || key === 'x' || key === 'y' ? undefined : value,
  );

/** What the program does, as `blocksKey`: a block moved about on the page is no change. */
export const programKey = (state: WorkspaceState | null | undefined): string =>
  blocksKey(programBlocks(state));

/** What a block's number is about. */
export type NumberKind = 'mm' | 'angle';

/** The blocks the helper knows how to change, and where each one's number is. */
const NUMBER_INPUT: Readonly<Record<string, string>> = {
  mp_move: 'AMOUNT',
  mp_move_turn: 'ANGLE',
};

/** Every block type with small changes to try. A coached level gives no other (scope.test.ts). */
export const KNOWN_BLOCKS: ReadonlySet<string> = new Set(Object.keys(NUMBER_INPUT));

interface BlockNumber {
  readonly kind: NumberKind;
  readonly value: number;
}

/** The number typed in a block, or `null` when it has none the helper can work with. */
export function numberIn(block: BlockState): BlockNumber | null {
  const place = numberPlace(block);
  if (!place) return null;
  if (block.type === 'mp_move_turn') return { kind: 'angle', value: place.value };
  return block.fields?.UNIT === 'MM' ? { kind: 'mm', value: place.value } : null;
}

function numberPlace(block: BlockState) {
  const input = NUMBER_INPUT[block.type];
  const held = input === undefined ? undefined : block.inputs?.[input];
  if (!held || input === undefined) return null;
  const which = held.block ? ('block' as const) : ('shadow' as const);
  const inner = held[which];
  const field = Object.entries(inner?.fields ?? {}).find(([, value]) => typeof value === 'number');
  return inner && field
    ? { input, which, inner, field: field[0], value: field[1] as number }
    : null;
}

/** The block with another number in it. */
export function withNumber(block: BlockState, value: number): BlockState {
  const place = numberPlace(block);
  if (!place) return block;
  const { input, which, inner, field } = place;
  return {
    ...block,
    inputs: {
      ...block.inputs,
      [input]: {
        ...block.inputs?.[input],
        [which]: { ...inner, fields: { ...inner.fields, [field]: value } },
      },
    },
  };
}

/** The block with another choice on one of its menus. */
export const withChoice = (block: BlockState, field: string, value: string): BlockState => ({
  ...block,
  fields: { ...block.fields, [field]: value },
});
