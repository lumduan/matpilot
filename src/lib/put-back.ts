/**
 * A list with something deleted from it put back where it was (Undo after Delete): the list as it is
 * when it is there again already.
 */
export const putBackAt = <T extends { readonly id: string }>(
  list: readonly T[],
  item: T,
  index: number,
): readonly T[] =>
  list.some((each) => each.id === item.id)
    ? list
    : [...list.slice(0, index), item, ...list.slice(index)];
