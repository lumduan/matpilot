/**
 * A program in a few coloured bars, as one sees it from far away: each block a bar in its category's
 * colour, as long as it has things on it, and what is inside a loop set in from the left. So a child
 * knows their own program among others without reading (the Load window, ./last-programs.ts).
 * Worked out from the saved blocks alone: Blockly is not asked.
 */

export interface Bar {
  readonly type: string;
  /** How far inside other blocks it is: 0 for the program's own. */
  readonly deep: number;
  /** How long: 1 for a block with nothing on it, at most 5. */
  readonly long: number;
}

interface SavedBlock {
  readonly type?: unknown;
  readonly fields?: unknown;
  readonly inputs?: unknown;
  readonly next?: unknown;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The inputs that hold a stack of blocks, not a value: "do", "do" of a case, "else", the devices. */
const HOLDS_BLOCKS = /^(DO\d*|ELSE|DEVICES)$/;
const DEEPEST = 4;

/** The bars of a tab, from the top, at most `most`: the stack that runs, then what stands beside it. */
export function tinyPicture(workspace: unknown, most = 9): Bar[] {
  const bars: Bar[] = [];
  const stack = (first: unknown, deep: number) => {
    let at: unknown = first;
    while (isObject(at) && bars.length < most) {
      const block: SavedBlock = at;
      const inputs = isObject(block.inputs) ? Object.entries(block.inputs) : [];
      const fields = isObject(block.fields) ? Object.keys(block.fields).length : 0;
      const values = inputs.filter(([name]) => !HOLDS_BLOCKS.test(name)).length;
      bars.push({
        type: typeof block.type === 'string' ? block.type : '',
        deep: Math.min(deep, DEEPEST),
        long: Math.min(5, 1 + fields + values),
      });
      for (const [name, input] of inputs)
        if (HOLDS_BLOCKS.test(name) && isObject(input)) stack(input.block, deep + 1);
      at = isObject(block.next) ? block.next.block : undefined;
    }
  };
  const blocks = isObject(workspace) && isObject(workspace.blocks) ? workspace.blocks.blocks : null;
  const tops = Array.isArray(blocks) ? (blocks as unknown[]).filter(isObject) : [];
  const runs = (block: Record<string, unknown>) => (block.type === 'mp_program' ? 0 : 1);
  for (const top of [...tops].sort((a, b) => runs(a) - runs(b))) stack(top, 0);
  return bars;
}
