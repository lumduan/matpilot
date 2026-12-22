// @vitest-environment jsdom
/**
 * Blocks the generator cannot make Python from (a security review, 2026-12-22): the page must not
 * go on with the program it had before, to run it or to keep it. And what a file could hold that
 * once stopped the generator is refused or made safe as it opens (./upgrade.ts).
 */
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor, type SavedProgram } from './editor';
import { generateTabs, type GeneratedProgram } from './generator';
import { generateSaved } from './headless';
import { NEW_PROGRAM_META } from './program-meta';
import { registerBlocks } from './register';
import TH from './texts/th.json';
import { RefusedProgram, upgradeWorkspace } from './upgrade';

const NO_PYTHON = /^MatPilot cannot make Python from these blocks/;
/** A block with no Python: what a mistake in a new block would be. */
const TYPE = 'not_made_test_block';

const saved = (next: object, more: object = {}): object => ({
  blocks: { languageVersion: 0, blocks: [{ type: 'mp_program', next: { block: next } }] },
  ...more,
});
const printing = (text: string, more: object = {}) => ({
  type: 'mp_print',
  inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: text } } } },
  ...more,
});

beforeAll(() => {
  // What Blockly's drawing asks of a browser and jsdom lacks. Not vi.stubGlobal: the project's
  // Vitest config takes those away after each test, and Blockly asks later too.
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
  registerBlocks();
  Blockly.Blocks[TYPE] = {
    init(this: Blockly.Block) {
      this.setPreviousStatement(true);
    },
  };
});
afterAll(() => delete Blockly.Blocks[TYPE]);
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('a program whose Python cannot be made', () => {
  it('has one problem, which stops it running, and none of its blocks’ Python', () => {
    const program = generateSaved(
      [{ name: 'main', workspace: saved(printing('before', { next: { block: { type: TYPE } } })) }],
      null,
      { steps: true },
    );
    expect(program.problems).toHaveLength(1);
    expect(program.problems[0]?.message).toMatch(NO_PYTHON);
    expect(program.files).toHaveLength(1);
    expect(program.code).toBe(program.files[0]?.code);
    expect(program.code).toMatch(/^# .*\n$/);
    expect(program).not.toHaveProperty('stepped');
    // Said in Thai too.
    expect(TH.words).toHaveProperty([program.problems[0]!.message]);
  });

  it('is what the page is told of, in place of the program it had before', async () => {
    const told: { program: GeneratedProgram; saved: SavedProgram }[] = [];
    const host = document.body.appendChild(document.createElement('div'));
    const editor = createEditor({
      host,
      dark: false,
      saved: { tabs: [{ name: 'main', workspace: saved(printing('the first program')) }] },
      meta: NEW_PROGRAM_META,
      onChange: (program, now) => told.push({ program, saved: now }),
      onMeta: () => undefined,
      onHistory: () => undefined,
      onTabs: () => undefined,
      onProgramChange: () => undefined,
    });
    expect(told.at(-1)?.program.problems).toEqual([]);
    expect(told.at(-1)?.program.code).toContain('the first program');

    editor.open([{ name: 'main', workspace: saved({ type: TYPE }) }], NEW_PROGRAM_META);
    // The editor tells the page once a frame.
    await vi.waitFor(() => expect(told.at(-1)?.program.code).not.toContain('the first program'));
    const last = told.at(-1)!;
    expect(last.program.problems[0]?.message).toMatch(NO_PYTHON);
    expect(JSON.stringify(last.saved)).toContain(TYPE);
    expect(editor.programWithSteps().problems[0]?.message).toMatch(NO_PYTHON);

    editor.open([{ name: 'main', workspace: saved(printing('the next')) }], NEW_PROGRAM_META);
    await vi.waitFor(() => expect(told.at(-1)?.program.code).toContain('the next'));
    expect(told.at(-1)?.program.problems).toEqual([]);
    editor.dispose();
    host.remove();
  });
});

describe('what a file could hold that no page writes', () => {
  const open = (workspace: object) => generateSaved([{ name: 'main', workspace }], null);

  it('is refused when it is a block of a gear bubble', () => {
    for (const type of ['controls_if_else', 'lists_create_with_item', 'procedures_mutatorarg']) {
      expect(() => open(saved({ type }))).toThrow(RefusedProgram);
    }
  });

  it('is a comment all the same when the comment is no text', () => {
    const comment = (text: unknown) => ({
      icons: { comment: { text, pinned: false, height: 80, width: 160 } },
    });
    expect(open(saved(printing('hi', comment(5)))).code).toContain('# 5\n');
    for (const text of [{ a: 1 }, ['x'], true, null]) {
      const program = open(saved(printing('hi', comment(text))));
      expect(program.problems).toEqual([]);
      expect(program.code).toContain("print('hi')");
    }
  });

  it('is a name all the same when half a character is in it', () => {
    const half = 'speed\ud83d';
    const program = open(
      saved(
        {
          type: 'math_change',
          fields: { VAR: { id: 'v' } },
          inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
          next: { block: printing(half) },
        },
        { variables: [{ id: 'v', name: half }] },
      ),
    );
    expect(program.problems).toEqual([]);
    expect(program.code).toContain('speed');
    expect(program.code).not.toMatch(/\p{Surrogate}/u);
  });

  it('is left as it is when there is nothing of that in it', () => {
    const state = saved(printing('an emoji 🚀, ไทย'), { variables: [{ id: 'v', name: '🚀' }] });
    expect(upgradeWorkspace(state)).toEqual(state);
  });

  it('gives Python that is never thrown away for an error, whatever tabs there are', () => {
    expect(generateTabs([]).problems[0]?.message).toMatch(NO_PYTHON);
  });
});
