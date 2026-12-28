import { beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '../pybricks/compiler';
import { generateSaved } from './headless';
import { LONGEST_NAME, shortEnough } from './python-names';

// The compiler's loader reads the .wasm from disk only when fetch is absent.
beforeEach(() => vi.stubGlobal('fetch', undefined));

/** A program that sets each of these variables to a number of its own, and prints them. */
function pythonOf(names: readonly string[]): string {
  const chain = names.flatMap((_, k) => [
    {
      type: 'variables_set',
      fields: { VAR: { id: `v${k}` } },
      inputs: { VALUE: { block: { type: 'math_number', fields: { NUM: k + 1 } } } },
    },
  ]);
  const stack = chain.reduceRight<object | undefined>(
    (next, block) => ({ ...block, ...(next ? { next: { block: next } } : {}) }),
    undefined,
  );
  const workspace = {
    variables: names.map((name, k) => ({ name, id: `v${k}` })),
    blocks: {
      languageVersion: 0,
      blocks: [{ type: 'mp_program', x: 0, y: 0, next: { block: stack } }],
    },
  };
  const made = generateSaved([{ name: 'main', workspace }], null);
  expect(made.problems).toEqual([]);
  return made.code;
}

const nameSet = (code: string, value: number) =>
  new RegExp(`^ *(\\w+) = ${value}$`, 'm').exec(code)?.[1];

describe('the Python name of a variable', () => {
  it('stays as it was when it is not too long', () => {
    for (const name of ['count', 'left motor', 'ความเร็ว', '🚀', 'a'.repeat(LONGEST_NAME)]) {
      expect(shortEnough(name)).toBe(name);
    }
    expect(nameSet(pythonOf(['left motor']), 1)).toBe('left_motor');
    expect(nameSet(pythonOf(['นับ']), 1)).toBe('_E0_B8_99_E0_B8_B1_E0_B8_9A');
  });

  it.each([
    ['Thai', 'ความเร็วของมอเตอร์ซ้ายตอนที่หุ่นวิ่งขึ้นเนิน'],
    ['Latin', 'speed '.repeat(60)],
    ['signs', '🚀'.repeat(80)],
  ])('is short enough for the hub: %s', async (_, name) => {
    const code = pythonOf([name]);
    expect(nameSet(code, 1)!.length).toBeLessThanOrEqual(LONGEST_NAME);
    expect(await compilePython(code)).toMatchObject({ ok: true });
  });

  it('is another one for each of two names that begin the same', async () => {
    const long = 'ความเร็วของมอเตอร์ซ้ายตอนที่หุ่นวิ่ง';
    const code = pythonOf([`${long}ขึ้นเนิน`, `${long}ลงเนิน`]);
    expect(nameSet(code, 1)).not.toBe(nameSet(code, 2));
    expect(await compilePython(code)).toMatchObject({ ok: true });
  });
});
