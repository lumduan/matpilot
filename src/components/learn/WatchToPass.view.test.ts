// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useFlatWhy } from '@/hooks/useFlatView';
import { chooseLocaleHere } from '@/lib/i18n/store';
import { LEVELS } from '@/lib/learn/course';
import { WatchPanel } from './WatchToPass';

/** What the panel's view was given to draw, in order. */
const drawn = vi.hoisted((): string[] => []);
const failing = vi.hoisted(() => ({ on: false }));

vi.mock('@/lib/learn/scene-picture', () => ({
  sceneCanvas: () => ({}),
  scenePicture: () => Promise.resolve(null),
  visitedPicture: () => ({}),
}));
vi.mock('@/lib/ldraw/view3d', () => ({
  createRunView: (_: unknown, setup: { mat: { picture: { closed: boolean } } }) => {
    // What a canvas does with a picture that was closed, or a page whose 3D code did not come.
    if (failing.on || setup.mat.picture.closed) return Promise.reject(new Error('cannot be drawn'));
    drawn.push('3d');
    return Promise.resolve(VIEW);
  },
}));
vi.mock('@/lib/ldraw/flat-view', () => ({
  createFlatView: () => {
    drawn.push('flat');
    return VIEW;
  },
}));
const VIEW = vi.hoisted(() => ({
  show() {},
  ruler() {},
  look() {},
  tags() {},
  robotBox: () => null,
  dispose() {},
}));

/** Why the whole visit is drawn from above, if it is. */
function Why() {
  return createElement('output', null, String(useFlatWhy()));
}
const why = () => document.querySelector('output')?.textContent;

/** Lets the page work until so many views were drawn, and a little longer for one too many. */
async function drawnTimes(count: number) {
  await vi.waitFor(
    async () => {
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(drawn.length).toBeGreaterThanOrEqual(count);
    },
    { timeout: 10_000 },
  );
  await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
}

function openPanel() {
  const level = LEVELS.find((each) => each.id === 'moves-3')!;
  const robot = {
    id: 'r',
    name: 'r',
    sensors: [],
    body: { frontMm: 90, backMm: 60, leftMm: 60, rightMm: 60, heightMm: 90 },
    wheels: { diameterMm: 56, widthMm: 14, trackMm: 112 },
    drive: { left: 'B', right: 'A', mirrored: false, motor: 'medium' },
  };
  const still = { frames: [{ t: 0, pose: level.start }], events: [], timeMs: 1000 };
  const panel = createElement(WatchPanel, {
    state: { status: 'ready', run: { robot: still, partners: [], timeMs: 1000 } } as never,
    level,
    robot: robot as never,
    table: null,
    time: 0,
    playing: false,
    onToggle() {},
    onClose() {},
    versions: null,
  });
  document.body.replaceChildren();
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root.render(createElement('div', null, createElement(Why), panel)));
  return root;
}

describe('the view of Watch how to pass', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    vi.stubGlobal('createImageBitmap', () => {
      const made = { closed: false, close: () => void (made.closed = true) };
      return Promise.resolve(made);
    });
    drawn.length = 0;
    failing.on = false;
    chooseLocaleHere('en');
  });

  it('stays in 3D when the language is changed', async () => {
    const root = openPanel();
    await drawnTimes(1);
    act(() => chooseLocaleHere('th'));
    await drawnTimes(2);
    expect(drawn).not.toContain('flat');
    act(() => root.unmount());
  });

  it('is seen from above when 3D fails, and the next one tries 3D again', async () => {
    failing.on = true;
    const root = openPanel();
    await drawnTimes(1);
    expect(drawn).toEqual(['flat']);
    expect(why()).toBe('null');
    act(() => root.unmount());
    failing.on = false;
    const next = openPanel();
    await drawnTimes(2);
    expect(drawn).toEqual(['flat', '3d']);
    act(() => next.unmount());
  });
});
