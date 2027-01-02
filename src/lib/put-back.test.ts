import { describe, expect, it } from 'vitest';
import { putBackAt } from './put-back';

const list = (ids: string) => [...ids].map((id) => ({ id }));
const ids = (each: readonly { id: string }[]) => each.map(({ id }) => id).join('');

describe('something deleted, put back', () => {
  it('stands where it was, and once', () => {
    expect(ids(putBackAt(list('acd'), { id: 'b' }, 1))).toBe('abcd');
    expect(ids(putBackAt(list('bcd'), { id: 'a' }, 0))).toBe('abcd');
    expect(ids(putBackAt([], { id: 'a' }, 0))).toBe('a');
    // The list has changed since: as near as there is a place.
    expect(ids(putBackAt(list('a'), { id: 'd' }, 3))).toBe('ad');
    expect(ids(putBackAt(list('abc'), { id: 'b' }, 0))).toBe('abc');
  });
});
