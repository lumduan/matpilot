// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bringIntoWindow, ONE_COLUMN, showOpened, wellInWindow } from './in-view';

/** An element this far down a window 844 px high, on a page of one column or not. */
function placed(top: number, height: number, oneColumn = true) {
  const element = document.createElement('div');
  element.getBoundingClientRect = () => ({ top, bottom: top + height }) as DOMRect;
  element.scrollIntoView = vi.fn();
  vi.stubGlobal('innerHeight', 844);
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === ONE_COLUMN && oneColumn }));
  return element;
}

afterEach(() => vi.unstubAllGlobals());

describe('bringIntoWindow', () => {
  it('goes to a view that is above the window, or half in it', () => {
    for (const top of [-300, -122, 700]) {
      const view = placed(top, 366);
      bringIntoWindow(view, false);
      expect(view.scrollIntoView, String(top)).toHaveBeenCalledExactlyOnceWith({
        behavior: 'smooth',
        block: 'start',
      });
    }
  });

  it('moves nothing when all of it can be seen', () => {
    const view = placed(200, 366);
    bringIntoWindow(view, false);
    expect(view.scrollIntoView).not.toHaveBeenCalled();
  });

  it('goes to it side by side too, in a window so low that the page scrolls', () => {
    const view = placed(-99, 166, false);
    bringIntoWindow(view, false);
    expect(view.scrollIntoView).toHaveBeenCalledOnce();
    const whole = placed(59, 231, false);
    bringIntoWindow(whole, false);
    expect(whole.scrollIntoView).not.toHaveBeenCalled();
    expect(() => bringIntoWindow(null, false)).not.toThrow();
  });

  it('goes at once when the device asks for less motion', () => {
    const view = placed(-300, 366);
    bringIntoWindow(view, true);
    expect(view.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('leaves the page alone when only an edge is cut: Run stays under the finger', () => {
    expect(wellInWindow({ top: -3, bottom: 239 }, 844)).toBe(true);
    expect(wellInWindow({ top: 620, bottom: 862 }, 844)).toBe(true);
    expect(wellInWindow({ top: -40, bottom: 202 }, 844)).toBe(false);
    expect(wellInWindow({ top: 660, bottom: 902 }, 844)).toBe(false);
    expect(wellInWindow({ top: -500, bottom: -258 }, 844)).toBe(false);
  });

  it('puts what belongs above it in the window too: the versions of a level’s mat', () => {
    const view = placed(-300, 242);
    const stage = placed(-340, 1200);
    bringIntoWindow(view, false, stage);
    expect(stage.scrollIntoView).toHaveBeenCalledOnce();
    expect(view.scrollIntoView).not.toHaveBeenCalled();
  });

  it('shows what a press opened below a low window, side by side only', () => {
    const below = placed(800, 158, false);
    showOpened(below, false);
    expect(below.scrollIntoView).toHaveBeenCalledExactlyOnceWith({
      behavior: 'smooth',
      block: 'nearest',
    });
    const seen = placed(600, 158, false);
    showOpened(seen, false);
    expect(seen.scrollIntoView).not.toHaveBeenCalled();
    const phone = placed(800, 158);
    showOpened(phone, false);
    expect(phone.scrollIntoView).not.toHaveBeenCalled();
    expect(() => showOpened(null, true)).not.toThrow();
  });

  it('is one column where the style sheet has it so', () => {
    // The level's grid starts at 900 px, or as much more as the reader's text is larger, and at a
    // height that leaves the robot room: change both together.
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toMatch(
      /@media \(min-width: 60rem\), \(min-width: 56\.25rem\) and \(min-height: 32rem\) \{[^@]*?\.learn-body \{[^}]*display: grid/,
    );
    expect(ONE_COLUMN).toBe(
      '(max-width: 56.24rem), (max-width: 59.99rem) and (max-height: 31.99rem)',
    );
    expect(css).toContain(`@media ${ONE_COLUMN} {`);
  });
});
