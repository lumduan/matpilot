// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EditorHandle } from '@/lib/blocks/editor';
import type { GeneratedProgram } from '@/lib/blocks/generator';
import { usePressCatchesUp } from './usePressCatchesUp';

const program = (code: string) => ({ code }) as GeneratedProgram;

let root: Root;
/** The program in the editor; the page is told of it only by a press. */
let inEditor: GeneratedProgram;
let ran: (string | undefined)[];

const host = { current: null as HTMLDivElement | null };
const editor = { current: { catchUp: () => inEditor } as EditorHandle };

function Page() {
  const [shown, setShown] = useState<GeneratedProgram | null>(null);
  const [on, setOn] = useState(false);
  usePressCatchesUp(host, editor, setShown);
  return createElement(
    'div',
    null,
    createElement('div', { ref: host }, createElement('i')),
    createElement('button', { type: 'button', onClick: () => ran.push(shown?.code) }),
    createElement('input', { type: 'checkbox', checked: on, onChange: () => setOn(!on) }),
    createElement('p', null, `${shown?.code ?? 'nothing'}, ${on ? 'on' : 'off'}`),
  );
}

const press = (what: string) => act(() => document.querySelector<HTMLElement>(what)!.click());
const says = () => document.querySelector('p')!.textContent;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  ran = [];
  inEditor = program('new');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root.render(createElement(Page)));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
});

it('gives the button pressed the program in the editor', () => {
  press('button');
  inEditor = program('newer');
  press('button');
  expect(ran).toEqual(['new', 'newer']);
});

it('does nothing for a press on the blocks', () => {
  press('i');
  expect(says()).toBe('nothing, off');
});

it('leaves a press on a checkbox to do its work', () => {
  press('input');
  expect(says()).toBe('nothing, on');
  expect(document.querySelector('input')!.checked).toBe(true);
});
