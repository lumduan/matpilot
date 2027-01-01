// @vitest-environment jsdom
/** MatPilot open in two windows (ADR 0031, D15): the Blocks page's program, with the real editor. */
import { act, createElement, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBlocksEditor, type BlocksEditor } from './useBlocksEditor';
import { useFollowOtherWindow } from './useFollowOtherWindow';

const KEY = 'matpilot.blocks.tabs.v2';
const NO_HINTS = {};

const printing = (text: string, type = 'mp_print') => ({
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: 'mp_program',
        id: 'start',
        x: 30,
        y: 30,
        next: {
          block: {
            type,
            id: 'print',
            inputs: { VALUE: { shadow: { type: 'text', id: 'text', fields: { TEXT: text } } } },
          },
        },
      },
    ],
  },
});
/** What another window keeps: a program of two tabs that prints `text`. */
const elsewhere = (text: string, type?: string) =>
  localStorage.setItem(
    KEY,
    JSON.stringify({
      tabs: [
        { name: 'main', workspace: printing(text, type) },
        { name: 'arm', workspace: {} },
      ],
      active: 'main',
    }),
  );
const kept = () => localStorage.getItem(KEY) ?? '';

let editor: BlocksEditor;
let root: Root;
const told = vi.fn();

function Page({ free = true }: { free?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const store = useBlocksEditor(host, NO_HINTS, told);
  useFollowOtherWindow(store.followNewest, store.status === 'ready' && free);
  // The test's hold of the page: read after each step only.
  Object.assign(globalThis, { shownEditor: store });
  // eslint-disable-next-line react-hooks/refs -- JSX's own way with a ref, in a file without JSX.
  return createElement('div', { ref: host });
}
const show = async (free = true) => {
  act(() => root.render(createElement(Page, { free })));
  await vi.waitFor(
    async () => {
      await act(() => new Promise((done) => setTimeout(done, 50)));
      expect(now().status).toBe('ready');
    },
    { timeout: 20_000 },
  );
  await settled();
};
const now = () => (globalThis as unknown as { shownEditor: BlocksEditor }).shownEditor;
/** The editor makes its Python, and keeps the program, a moment after a change. */
const settled = async () => {
  await act(() => new Promise((done) => setTimeout(done, 400)));
  editor = now();
};
const back = async () => {
  act(() => void window.dispatchEvent(new Event('focus')));
  await settled();
};

beforeAll(() => {
  // What Blockly's drawing asks of a browser and jsdom lacks.
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  const all = globalThis as unknown as Record<string, unknown>;
  all.ResizeObserver = Observer;
  all.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const svg = SVGElement.prototype as unknown as Record<string, unknown>;
  svg.getBBox ??= () => ({ x: 0, y: 0, width: 40, height: 20 });
  svg.getComputedTextLength ??= () => 40;
  svg.getScreenCTM ??= () => null;
});
beforeEach(() => {
  (globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  told.mockClear();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
});

describe('the program of two windows', () => {
  it('is the newest when somebody comes back, and Undo gives this window’s own, however often', async () => {
    elsewhere('MINE');
    await show();
    elsewhere('THEIRS ONE');
    await back();
    expect(JSON.stringify(editor.fileText('p', ''))).toContain('THEIRS ONE');
    elsewhere('THEIRS TWO');
    await back();
    expect(JSON.stringify(editor.fileText('p', ''))).toContain('THEIRS TWO');
    expect(told).toHaveBeenCalledTimes(2);
    act(() => editor.undoProgramChange());
    await settled();
    expect(kept()).toContain('MINE');
  }, 40_000);

  it('is not written over by a window that cannot show it', async () => {
    elsewhere('MINE');
    await show();
    elsewhere('FROM A NEWER MATPILOT', 'mp_block_of_tomorrow');
    await back();
    expect(told).not.toHaveBeenCalled();
    // Another tab opened, nothing changed.
    act(() => editor.selectTab(editor.tabs[1]!.id));
    await settled();
    expect(editor.activeTab).toBe(editor.tabs[1]!.id);
    expect(kept()).toContain('FROM A NEWER MATPILOT');
  }, 40_000);

  it('is not written over by a look at another tab while this window’s program runs', async () => {
    elsewhere('MINE');
    await show(false);
    elsewhere('THEIRS');
    await back();
    act(() => editor.selectTab(editor.tabs[1]!.id));
    await settled();
    expect(kept()).toContain('THEIRS');
    // The run is over: now the newest is shown.
    await show(true);
    expect(told).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(editor.fileText('p', ''))).toContain('THEIRS');
  }, 40_000);
});
