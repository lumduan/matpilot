// @vitest-environment jsdom
/**
 * `EditorHandle.catchUp`: the program as the blocks are now, on a device whose next frame never
 * comes. (The page's buttons call it: src/hooks/usePressCatchesUp.ts, scripts/e2e/try_on_screen.py
 * and learn_run_controls.py.)
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { newRobot } from '../robots/profile';
import { createEditor } from './editor';
import type { GeneratedProgram } from './generator';
import { NEW_PROGRAM_META } from './program-meta';

const printing = (text: string): object => ({
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: 'mp_program',
        next: {
          block: {
            type: 'mp_print',
            id: 'says',
            inputs: { VALUE: { shadow: { type: 'text', id: 'text', fields: { TEXT: text } } } },
          },
        },
      },
    ],
  },
});

beforeEach(() => {
  // What Blockly's drawing asks of a browser and jsdom lacks (as in ./not-made.test.ts).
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
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
});
afterEach(() => vi.restoreAllMocks());

it('hands over what was just changed, once', () => {
  const told: GeneratedProgram[] = [];
  const editor = createEditor({
    host: document.body.appendChild(document.createElement('div')),
    dark: false,
    saved: { tabs: [{ name: 'main', workspace: printing('first') }] },
    meta: NEW_PROGRAM_META,
    onChange: (program) => told.push(program),
    onMeta: () => undefined,
    onHistory: () => undefined,
    onTabs: () => undefined,
    onProgramChange: () => undefined,
  });
  expect(told).toHaveLength(1);
  // Nothing changed: the program the page has, and nothing to tell.
  expect(editor.catchUp()).toBe(told[0]);
  expect(told).toHaveLength(1);

  const text = Blockly.Workspace.getAll().flatMap((each) => each.getBlockById('text') ?? [])[0]!;
  text.setFieldValue('second', 'TEXT');
  expect(told.at(-1)?.code).toContain('first');
  expect(editor.catchUp()?.code).toContain('second');
  expect(told).toHaveLength(2);
  expect(editor.catchUp()).toBe(told[1]);
  expect(told).toHaveLength(2);

  editor.dispose();
});

it('has a loose block just put in the program, and not one just taken out', () => {
  const told: GeneratedProgram[] = [];
  const text = { type: 'text', id: 'text', fields: { TEXT: 'first' } };
  const says = { type: 'mp_print', id: 'says', inputs: { VALUE: { shadow: text } } };
  const loose = { ...says, x: 300, y: 300, disabledReasons: ['ORPHANED_BLOCK'] };
  const workspace = { blocks: { languageVersion: 0, blocks: [{ type: 'mp_program' }, loose] } };
  const editor = createEditor({
    host: document.body.appendChild(document.createElement('div')),
    dark: false,
    saved: { tabs: [{ name: 'main', workspace }] },
    meta: NEW_PROGRAM_META,
    onChange: (program) => told.push(program),
    onMeta: () => undefined,
    onHistory: () => undefined,
    onTabs: () => undefined,
    onProgramChange: () => undefined,
  });
  const block = Blockly.Workspace.getAll().flatMap((each) => each.getBlockById('says') ?? [])[0]!;
  expect(told.at(-1)?.code).not.toContain('first');
  block.workspace
    .getBlocksByType('mp_program')[0]!
    .nextConnection!.connect(block.previousConnection!);
  expect(editor.catchUp()?.code).toContain('first');
  expect(block.isEnabled()).toBe(true);
  block.unplug();
  expect(editor.catchUp()?.code).not.toContain('first');
  expect(block.isEnabled()).toBe(false);
  editor.dispose();
});

it('has the robot just chosen, though the blocks are the same', () => {
  const told: GeneratedProgram[] = [];
  const workspace = {
    blocks: {
      languageVersion: 0,
      blocks: [{ type: 'mp_program', next: { block: { type: 'mp_move' } } }],
    },
  };
  const editor = createEditor({
    host: document.body.appendChild(document.createElement('div')),
    dark: false,
    saved: { tabs: [{ name: 'main', workspace }] },
    meta: NEW_PROGRAM_META,
    onChange: (program) => told.push(program),
    onMeta: () => undefined,
    onHistory: () => undefined,
    onTabs: () => undefined,
    onProgramChange: () => undefined,
  });
  editor.setMeta({ ...NEW_PROGRAM_META, robot: newRobot('Rover') });
  expect(told).toHaveLength(1);
  const now = editor.catchUp();
  expect(told).toHaveLength(2);
  expect(now?.code).not.toBe(told[0]?.code);
  editor.dispose();
});
