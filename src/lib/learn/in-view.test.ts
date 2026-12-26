// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bringIntoWindow, ONE_COLUMN, wholeInWindow } from './in-view';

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

  it('moves nothing side by side, nor with nothing to show', () => {
    const view = placed(-300, 366, false);
    bringIntoWindow(view, false);
    expect(view.scrollIntoView).not.toHaveBeenCalled();
    expect(() => bringIntoWindow(null, false)).not.toThrow();
  });

  it('goes at once when the device asks for less motion', () => {
    const view = placed(-300, 366);
    bringIntoWindow(view, true);
    expect(view.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('counts a half pixel as in the window', () => {
    expect(wholeInWindow({ top: -0.4, bottom: 844.5 }, 844)).toBe(true);
    expect(wholeInWindow({ top: -9, bottom: 300 }, 844)).toBe(false);
  });

  it('is one column where the style sheet has it so', () => {
    // The level's grid starts at 900 px: change both together.
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toMatch(/@media \(min-width: 900px\) \{[^@]*?\.learn-body \{[^}]*display: grid/);
    expect(ONE_COLUMN).toBe('(max-width: 899px)');
  });
});
