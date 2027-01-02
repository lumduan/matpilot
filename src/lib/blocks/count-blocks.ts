/** The most blocks of a file that is opened, in all its tabs: as many as one tab may have (./upgrade.ts). */
export const FILE_BLOCKS = 5000;

/**
 * How many blocks a saved program has in all its tabs, each value typed on a block (a shadow) and
 * each part of an "if" or a list counted as one, as `LOAD_LIMITS` counts a tab's (./upgrade.ts). It
 * asks Blockly nothing, so a link or a file can be refused before any block of it is made.
 *
 * Counting stops past `most`: a program made to do harm is not read to its end. A list, not
 * recursion, for one deeper than the call stack.
 */
export function countBlocks(tabs: readonly { readonly workspace: object }[], most: number): number {
  const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  const todo: unknown[] = tabs.flatMap(({ workspace }) => {
    const { blocks } = workspace as { blocks?: { blocks?: unknown } };
    return Array.isArray(blocks?.blocks) ? (blocks.blocks as unknown[]) : [];
  });
  let count = 0;
  while (todo.length > 0 && count <= most) {
    const block = todo.pop();
    if (!isObject(block)) continue;
    count += 1;
    if (isObject(block.extraState))
      for (const parts of [block.extraState.elseIfCount, block.extraState.itemCount])
        if (typeof parts === 'number' && parts > 0) count += parts;
    if (isObject(block.next)) todo.push(block.next.block, block.next.shadow);
    if (isObject(block.inputs))
      for (const input of Object.values(block.inputs))
        if (isObject(input)) todo.push(input.block, input.shadow);
  }
  return count;
}
