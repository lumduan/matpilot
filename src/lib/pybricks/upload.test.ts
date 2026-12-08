import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MpyCrossLike } from './compiler';
import { MAIN_MODULE_NAME } from './mpy';
import { compileUpload, refusedForHub } from './upload';

const PLAIN = `from pybricks.tools import wait

print('hello')
wait(100)
`;
/** The same program as the marked copy of Step by step has it (ADR 0028). */
const MARKED = `from pybricks.tools import wait

_mp_step(0)
print('hello')
_mp_step(1, globals(), 'count')
wait(100)
`;

// The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent
// (see ./compiler.golden.test.ts).
beforeEach(() => {
  vi.stubGlobal('fetch', undefined);
});

describe('compileUpload', () => {
  it('compiles and packs a program, main first', async () => {
    const outcome = await compileUpload([
      { name: 'main.py', module: MAIN_MODULE_NAME, code: PLAIN },
      { name: 'moves.py', module: 'moves', code: 'def square():\n    pass\n' },
    ]);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    // Each module: its size, its name and a NUL, then its .mpy (./mpy.ts).
    const name = new TextDecoder().decode(outcome.program.slice(4, 4 + MAIN_MODULE_NAME.length));
    expect(name).toBe(MAIN_MODULE_NAME);
  });

  it('refuses the marked copy of Step by step before compiling anything (ADR 0028)', async () => {
    const compile = vi.fn<MpyCrossLike['compile']>();
    const loadCompiler = () => Promise.resolve({ compile });
    for (const files of [
      [{ name: 'main.py', module: MAIN_MODULE_NAME, code: MARKED }],
      [
        { name: 'main.py', module: MAIN_MODULE_NAME, code: PLAIN },
        { name: 'moves.py', module: 'moves', code: 'def square():\n    _mp_step(4)\n    pass\n' },
      ],
    ]) {
      const outcome = await compileUpload(files, { loadCompiler });
      expect(outcome.ok).toBe(false);
      if (outcome.ok) continue;
      expect(outcome.file).toBe(files.at(-1)!.name);
      expect(outcome.error.message).toContain('_mp_step');
      expect(outcome.error.line).toBe(files.length === 1 ? 3 : 2);
    }
    expect(compile).not.toHaveBeenCalled();
  });

  it('refuses any program that contains `_mp_step(`, and only those', () => {
    const file = (code: string) => ({ name: 'main.py', module: MAIN_MODULE_NAME, code });
    expect(refusedForHub(file(PLAIN))).toBeNull();
    expect(refusedForHub(file('x = 1; _mp_step(2)\n'))).not.toBeNull();
    expect(refusedForHub(file("print('_mp_step(')\n"))).not.toBeNull();
    expect(refusedForHub(file('_mp_step = 1\n'))).toBeNull();
  });

  it('gives a compile error with its file', async () => {
    const outcome = await compileUpload([
      { name: 'main.py', module: MAIN_MODULE_NAME, code: PLAIN },
      { name: 'moves.py', module: 'moves', code: 'def (:\n' },
    ]);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.file).toBe('moves.py');
    expect(outcome.error.message).toMatch(/SyntaxError/);
  });
});
