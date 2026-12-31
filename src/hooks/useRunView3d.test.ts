// @vitest-environment jsdom
/** A run's 3D view on a device that takes its graphics away (ADR 0054, D6), with a pretend view. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AWAY_MS } from '@/lib/ldraw/graphics-lost';
import type { RunViewSetup } from '@/lib/ldraw/view3d';
import { GraphicsLostError } from '@/lib/ldraw/view-error';
import { useRunView3d } from './useRunView3d';

const lost = new WeakSet<HTMLCanvasElement>();
const made: HTMLCanvasElement[] = [];
const take = (canvas: HTMLCanvasElement) => {
  lost.add(canvas);
  canvas.dispatchEvent(new Event('webglcontextlost'));
};
const giveBack = (canvas: HTMLCanvasElement) => {
  lost.delete(canvas);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
};

vi.mock('@/lib/ldraw/view3d', async () => {
  const { watchGraphics } = await import('@/lib/ldraw/graphics-lost');
  return {
    /** As three.js does: it cannot begin on a canvas whose graphics are away. */
    createRunView: (canvas: HTMLCanvasElement, setup: RunViewSetup) => {
      if (lost.has(canvas)) return Promise.reject(new GraphicsLostError());
      made.push(canvas);
      const stop = watchGraphics(canvas, { onBack: () => undefined, onGone: setup.onGone });
      const nothing = () => undefined;
      return Promise.resolve({
        look: nothing,
        ruler: nothing,
        tags: nothing,
        show: nothing,
        dispose: stop,
      });
    },
  };
});

const pose = { xMm: 100, yMm: 100, headingDeg: 0 };
const run = () => ({ frames: [{ atMs: 0, pose }], events: [], problems: [] });
const mat = { widthMm: 1000, heightMm: 800, walls: false, areas: [] };
const robot = {
  id: 'r',
  body: { widthMm: 100, lengthMm: 100, heightMm: 80, behindMm: 50 },
  wheels: { diameterMm: 56, widthMm: 14, trackMm: 112 },
};
const learn = { colours: {}, props: [], snaps: [] };

const shown = { key: '', status: '' };
function Page({ result, level }: { result: object; level: boolean }) {
  const run = result as never;
  const view = useRunView3d(
    true,
    run,
    mat as never,
    robot as never,
    null,
    null,
    0,
    level ? (learn as never) : undefined,
  );
  // The test's look at the page: read after each step only.
  Object.assign(shown, { key: view.canvasKey, status: view.state.status });
  return createElement('canvas', { ref: view.canvasRef, key: view.canvasKey });
}

let root: Root;
const canvas = () => document.querySelector('canvas')!;
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Run pressed: a new result, on the canvas the page has. */
const press = async (level = true) => {
  act(() => root.render(createElement(Page, { result: run(), level })));
  await wait(20);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  sessionStorage.clear();
  made.length = 0;
  document.body.replaceChildren();
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

describe('a 3D view whose graphics the device takes', () => {
  it('begins on a new canvas when Run is pressed while they are away for good', async () => {
    await press();
    expect(shown).toEqual({ key: '3d-0', status: 'ready' });
    take(canvas());
    await wait(AWAY_MS / 2);
    await press();
    expect(shown).toEqual({ key: '3d-0', status: 'loading' });
    await wait(AWAY_MS + 20);
    expect(shown).toEqual({ key: '3d-1', status: 'ready' });
    expect(made).toHaveLength(2);
  });

  it('begins on the same canvas when they come back after Run was pressed', async () => {
    await press();
    take(canvas());
    await press();
    act(() => giveBack(canvas()));
    await wait(20);
    expect(shown).toEqual({ key: '3d-0', status: 'ready' });
    expect(made).toEqual([canvas(), canvas()]);
    await wait(AWAY_MS * 3);
    expect(shown.key).toBe('3d-0');
  });

  it('says on the Mats page that 3D cannot be drawn, once they are taken a third time', async () => {
    await press(false);
    for (const key of ['3d-1', '3d-2']) {
      take(canvas());
      await wait(AWAY_MS + 20);
      expect(shown).toEqual({ key, status: 'ready' });
    }
    take(canvas());
    await wait(AWAY_MS + 20);
    expect(shown).toEqual({ key: '3d-2', status: 'error' });
  });

  it('draws a level from above after the third time, until 3D is asked for', async () => {
    await press();
    for (let i = 0; i < 3; i += 1) {
      take(canvas());
      await wait(AWAY_MS + 20);
    }
    expect(shown.key).toBe('flat');
  });
});
