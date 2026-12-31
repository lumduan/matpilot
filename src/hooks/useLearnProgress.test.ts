// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST_LEARNER, progressKey } from '@/lib/learn/learners';
import { NO_PROGRESS, withPass, withPlayed } from '@/lib/learn/progress';
import { useLearnProgress } from './useLearn';

const KEY = progressKey(FIRST_LEARNER);
const kept = () => JSON.parse(localStorage.getItem(KEY) ?? 'null') as typeof NO_PROGRESS | null;

/** The hook on a page: how many levels it knows, and a button that keeps something new. */
function Page() {
  const { progress, update } = useLearnProgress();
  return createElement(
    'button',
    { onClick: () => update((was) => withPlayed(was, 'moves-1')) },
    String(Object.keys(progress.levels).length),
  );
}

/** A page the browser had put aside is brought back whole. */
function broughtBack() {
  const shown = new Event('pageshow');
  Object.defineProperty(shown, 'persisted', { value: true });
  window.dispatchEvent(shown);
}

describe('progress on a page brought back with Back', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.clear();
  });

  it('has the stars that were kept meanwhile, and does not write over them', () => {
    localStorage.setItem(KEY, JSON.stringify(withPass(NO_PROGRESS, 'moves-1', 2, 3)));
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    act(() => root.render(createElement(Page)));
    const button = document.querySelector('button')!;
    expect(button.textContent).toBe('1');
    // Another page keeps more while this one is put aside, and nothing tells this one.
    localStorage.setItem(KEY, JSON.stringify(withPass(kept()!, 'moves-2', 3, 2)));
    act(broughtBack);
    expect(button.textContent).toBe('2');
    act(() => button.click());
    expect(Object.keys(kept()!.levels)).toEqual(['moves-1', 'moves-2']);
    expect(kept()!.last).toBe('moves-1');
    act(() => root.unmount());
  });
});
