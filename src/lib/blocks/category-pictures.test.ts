import { describe, expect, it } from 'vitest';
import { CATEGORY_PICTURES } from './category-pictures';
import { TOOLBOX } from './toolbox';

interface Category {
  readonly kind: string;
  readonly name?: string;
  readonly picture?: string;
  readonly contents?: readonly Category[];
}

const categories = (items: readonly Category[]): Category[] =>
  items.flatMap((item) =>
    item.kind === 'category' ? [item, ...categories(item.contents ?? [])] : [],
  );

describe('the block categories’ pictures', () => {
  const all = categories(TOOLBOX.contents as unknown as readonly Category[]);

  it('gives every category one', () => {
    expect(all.length).toBeGreaterThan(15);
    expect(all.filter(({ picture }) => !picture || !(picture in CATEGORY_PICTURES))).toEqual([]);
  });

  it('gives no two categories side by side the same one', () => {
    const top = (TOOLBOX.contents as unknown as readonly Category[]).flatMap(
      ({ picture }) => picture ?? [],
    );
    expect(new Set(top).size).toBe(top.length);
  });
});
