// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { columnScroll, showUnderGoal } from './result-place';

describe('columnScroll', () => {
  // A column 700 px high whose goal starts 200 px down.
  const at = (now: number, resultBottom: number) => columnScroll(now, 700, 200, resultBottom);

  it('stays where it is when the result can be read under the goal', () => {
    expect(at(0, 600)).toBe(0);
    expect(at(120, 600)).toBe(120);
    expect(at(200, 890)).toBe(200);
  });

  it('goes down just as far as the end of the result', () => {
    expect(at(0, 750)).toBe(58);
    expect(at(30, 750)).toBe(58);
  });

  it('comes back up to the goal from the hints under it', () => {
    expect(at(640, 600)).toBe(200);
    expect(at(640, 750)).toBe(200);
  });

  it('keeps the goal at the top over a result too long for both', () => {
    expect(at(0, 2000)).toBe(200);
    expect(at(900, 2000)).toBe(200);
  });

  it('never goes above the top', () => {
    expect(columnScroll(0, 700, 0, 300)).toBe(0);
  });
});

describe('showUnderGoal', () => {
  /** A column 50 px down the window, 700 px high, scrolled this far; its goal 200 px down it. */
  function drawn(scrolled: number, resultBottom: number) {
    const column = document.createElement('section');
    Object.defineProperty(column, 'clientHeight', { value: 700 });
    column.scrollTop = scrolled;
    const box = (top: number, bottom: number) => {
      const element = document.createElement('div');
      element.getBoundingClientRect = () =>
        ({ top: 50 + top - column.scrollTop, bottom: 50 + bottom - column.scrollTop }) as DOMRect;
      return element;
    };
    column.getBoundingClientRect = () => ({ top: 50, bottom: 750 }) as DOMRect;
    return { column, goal: box(200, 260), result: box(270, resultBottom) };
  }

  it('scrolls the column to the end of the result, and is done after one go', () => {
    const { column, goal, result } = drawn(0, 760);
    showUnderGoal(column, goal, result);
    expect(column.scrollTop).toBe(68);
    showUnderGoal(column, goal, result);
    expect(column.scrollTop).toBe(68);
  });

  it('brings the goal back when the hints were being read', () => {
    const { column, goal, result } = drawn(500, 600);
    showUnderGoal(column, goal, result);
    expect(column.scrollTop).toBe(200);
  });
});
