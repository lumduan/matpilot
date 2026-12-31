// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** What the page draws after a view's pictures took these times, ms, in a visit of its own. */
async function afterPictures(times: readonly number[], asked3d = false) {
  vi.resetModules();
  const { ask3d, slowJudge, useFlatWhy } = await import('./useFlatView');
  let why: unknown;
  const Why = () => {
    why = useFlatWhy();
    return null;
  };
  const root = createRoot(document.createElement('div'));
  act(() => root.render(createElement(Why)));
  const judge = slowJudge();
  const again: boolean[] = [];
  act(() => {
    if (asked3d) ask3d();
    for (const ms of times) again.push(judge(ms));
  });
  act(() => root.unmount());
  return { why, again };
}

describe('when a 3D view is called slow (ADR 0054, D3)', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    sessionStorage.clear();
  });

  it('is not by one slow picture alone: a second decides', async () => {
    expect(await afterPictures([300, 40])).toEqual({ why: null, again: [true, false] });
    expect(await afterPictures([300, 300])).toEqual({ why: 'slow', again: [true, false] });
  });

  it('needs no second picture for a quick one, nor for a very slow one', async () => {
    expect(await afterPictures([40])).toEqual({ why: null, again: [false] });
    expect(await afterPictures([5000])).toEqual({ why: 'slow', again: [false] });
  });

  it('stays in 3D for the visit once the reader asked for it, and no longer', async () => {
    expect((await afterPictures([5000], true)).why).toBeNull();
    // The same tab, another page.
    expect((await afterPictures([5000])).why).toBeNull();
    sessionStorage.clear();
    expect((await afterPictures([5000])).why).toBe('slow');
  });
});
