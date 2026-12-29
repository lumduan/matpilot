// @vitest-environment jsdom
/** Try on screen's note, taken by the page that opens next (./useTryOnScreen.ts). */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TRY_KEY, TRY_MAX_AGE_MS, type TryNote } from '@/lib/sim/try-on-screen';
import { leaveTryNote, useTryOnScreen } from './useTryOnScreen';

let root: Root;
let page: HTMLElement;
const step = vi.fn<(note: TryNote) => 'wait' | 'done'>();

function Page() {
  return useTryOnScreen(step) ? 'asked' : 'opened by itself';
}
const render = () => act(async () => root.render(createElement(Page)));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['Date'], now: 1_000_000 });
  window.sessionStorage.clear();
  step.mockReset().mockReturnValue('wait');
  page = document.createElement('div');
  root = createRoot(page);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
});

describe('the Mats page after Try on screen', () => {
  it('does the next thing after each render until it is done, and the note is gone at once', async () => {
    leaveTryNote('robot-1');
    await render();
    expect(window.sessionStorage.getItem(TRY_KEY)).toBeNull();
    expect(step).toHaveBeenCalledWith({ robotId: 'robot-1' });
    expect(page.textContent).toBe('asked');
    step.mockClear().mockReturnValue('done');
    await render();
    expect(step).toHaveBeenCalledTimes(1);
    await render();
    expect(step).toHaveBeenCalledTimes(1);
    expect(page.textContent).toBe('asked');
  });

  it('gives up after a minute: no run begins by itself long after the press', async () => {
    leaveTryNote(null);
    await render();
    step.mockClear();
    vi.setSystemTime(1_000_001 + TRY_MAX_AGE_MS);
    await render();
    expect(step).not.toHaveBeenCalled();
    vi.setSystemTime(1_000_002);
    await render();
    expect(step).not.toHaveBeenCalled();
  });

  it('does nothing on a page opened any other way', async () => {
    await render();
    expect(step).not.toHaveBeenCalled();
    expect(page.textContent).toBe('opened by itself');
  });
});
