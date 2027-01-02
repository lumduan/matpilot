/**
 * What a saved program may hold when it loads (./upgrade.ts `LOAD_LIMITS`; a security review,
 * 2026-12-22): the counts in a block's saved state, the blocks in a tab and how deep they sit. A
 * program made on the page is far inside these; a file can hold anything.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { programPython } from '@/lib/learn/own-proof';
import { compilePython } from '@/lib/pybricks/compiler';
import { newRobot } from '@/lib/robots/profile';
import { generateProgram } from './generator';
import { generateSaved } from './headless';
import { registerBlocks } from './register';
import { LOAD_LIMITS, RefusedProgram, upgradeWorkspace } from './upgrade';

const workspace = (blocks: object[]) => ({ blocks: { languageVersion: 0, blocks } });

/** A program whose one print shows `value`. */
const printing = (value: object) =>
  workspace([
    {
      type: 'mp_program',
      x: 0,
      y: 0,
      next: { block: { type: 'mp_print', inputs: { VALUE: { block: value } } } },
    },
  ]);
const list = (itemCount: unknown) =>
  printing({ type: 'lists_create_with', extraState: { itemCount } });
const join = (itemCount: unknown) => printing({ type: 'text_join', extraState: { itemCount } });
const ifBlock = (elseIfCount: unknown) =>
  workspace([
    {
      type: 'mp_program',
      x: 0,
      y: 0,
      next: { block: { type: 'controls_if', extraState: { elseIfCount, hasElse: true } } },
    },
  ]);

/** A value that must never reach the Python. */
const MARK = 'not_a_count_q7';

beforeEach(() => vi.stubGlobal('fetch', undefined));
afterEach(() => vi.unstubAllGlobals());

describe('the counts in a saved block', () => {
  it('are refused unless each is a whole number in range, and never reach the Python', () => {
    for (const bad of [MARK, '3', 2.5, -1, null, true, [3], { n: 3 }, LOAD_LIMITS.parts + 1]) {
      for (const state of [list(bad), join(bad), ifBlock(bad)]) {
        expect(() => upgradeWorkspace(state)).toThrow(RefusedProgram);
        let code = '';
        expect(() => {
          code = programPython(state as never, newRobot()).code;
        }).toThrow(RefusedProgram);
        expect(() => generateSaved([{ name: 'main', workspace: state }], null)).toThrow(
          RefusedProgram,
        );
        expect(code).not.toContain(MARK);
      }
    }
  });

  it('refuses a huge count at once, before Blockly makes its parts', () => {
    const started = Date.now();
    expect(() => programPython(ifBlock(1e9) as never, newRobot())).toThrow(RefusedProgram);
    expect(() => programPython(list(1e9) as never, newRobot())).toThrow(RefusedProgram);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it('keeps every count a program made on the page has', async () => {
    for (const state of [list(0), list(2), join(3), ifBlock(1), ifBlock(LOAD_LIMITS.parts)]) {
      expect(upgradeWorkspace(state)).toEqual(state);
    }
    const program = programPython(list(2) as never, newRobot());
    expect(program.code).toContain('print([None, None])');
    expect((await compilePython(program.code, { sourceName: 'main.py' })).ok).toBe(true);
  });
});

describe('the blocks of a saved tab', () => {
  /** "when the program starts" and `n` more blocks, in stacks of ten. */
  const many = (n: number) => {
    const stacks: object[] = [{ type: 'mp_program', x: 0, y: 0 }];
    for (let i = 0; i < n; i += 10) {
      let next: object | undefined;
      for (let j = i; j < Math.min(n, i + 10); j += 1) {
        next = { type: 'mp_print', ...(next ? { next: { block: next } } : {}) };
      }
      stacks.push({ ...next, x: 0, y: 100 + i * 10 });
    }
    return workspace(stacks);
  };
  /** "when the program starts" and `n` "repeat forever" blocks, each inside the one before. */
  const nested = (n: number) => {
    let inner: object | undefined;
    for (let i = 0; i < n; i += 1) {
      inner = { type: 'mp_forever', ...(inner ? { inputs: { DO: { block: inner } } } : {}) };
    }
    return workspace([{ type: 'mp_program', x: 0, y: 0, next: { block: inner } }]);
  };

  it('are refused past the limits, which no program made on the page comes near', () => {
    expect(() => upgradeWorkspace(many(LOAD_LIMITS.blocks - 1))).not.toThrow();
    expect(() => upgradeWorkspace(many(LOAD_LIMITS.blocks))).toThrow(RefusedProgram);
    // A stack of shadows, each under the one before: Blockly makes them all the same.
    let under: object = { type: 'mp_sound_beep' };
    for (let n = 0; n < LOAD_LIMITS.blocks; n += 1)
      under = { type: 'mp_sound_beep', next: { shadow: under } };
    expect(() =>
      upgradeWorkspace({ blocks: { languageVersion: 0, blocks: [under] } } as never),
    ).toThrow(RefusedProgram);
    expect(() => upgradeWorkspace(nested(LOAD_LIMITS.depth))).not.toThrow();
    expect(() => upgradeWorkspace(nested(LOAD_LIMITS.depth + 2))).toThrow(RefusedProgram);
  });
});

describe('the Python of "make a list with"', () => {
  it('comes from the items the block has, whatever its count says', () => {
    registerBlocks();
    const ws = new Blockly.Workspace();
    try {
      Blockly.serialization.workspaces.load(
        printing({ type: 'lists_create_with', id: 'list' }),
        ws,
      );
      // The block as Blockly makes it, with three items; then a count that is not one.
      (ws.getBlockById('list') as unknown as { itemCount_: unknown }).itemCount_ = MARK;
      const code = generateProgram(ws).code;
      expect(code).toContain('print([None, None, None])');
      expect(code).not.toContain(MARK);
    } finally {
      ws.dispose();
    }
  });
});
