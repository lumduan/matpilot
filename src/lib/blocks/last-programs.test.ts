import { describe, expect, it } from 'vitest';
import {
  LAST_PROGRAMS_KEY,
  MAX_LAST,
  MAX_VISITS,
  clearShelf,
  lastBeside,
  lastText,
  putOnShelf,
  readLast,
  storedLast,
  withProgram,
  type LastProgram,
} from './last-programs';
import { STARTER_WORKSPACE } from './starter';

const moves = (...amounts: number[]) => ({
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: 'mp_program',
        x: 40,
        y: 40,
        next: {
          block: amounts.reduceRight<object | undefined>(
            (next, mm) => ({
              type: 'mp_move',
              inputs: { AMOUNT: { shadow: { type: 'math_number', fields: { NUM: mm } } } },
              ...(next ? { next: { block: next } } : {}),
            }),
            undefined,
          ),
        },
      },
    ],
  },
});

const program = (mm: number, more: Partial<LastProgram> = {}): LastProgram => ({
  at: `2027-01-02T08:${String(mm % 60).padStart(2, '0')}:00.000Z`,
  name: `Drive ${mm}`,
  tabs: [{ name: 'main', workspace: moves(mm, 90) }],
  robot: null,
  visit: false,
  ...more,
});

/** A browser's storage that holds at most so many letters. */
function shelf(room = Infinity) {
  const kept = new Map<string, string>();
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, text: string) => {
      if (text.length > room) throw new DOMException('full', 'QuotaExceededError');
      kept.set(key, text);
    },
    removeItem: (key: string) => void kept.delete(key),
  };
  return { kept, storage: () => storage };
}

describe('the last programs on this computer', () => {
  it('holds each program once, the newest first', () => {
    const list = [1, 2, 1].reduce(
      (all, mm) => [...withProgram(all, program(mm))],
      [] as LastProgram[],
    );
    expect(list.map((each) => each.name)).toEqual(['Drive 1', 'Drive 2']);
  });

  it('takes blocks with other ids, or moved on the page, for the same program', () => {
    const made = (id: string, x: number, variable = 'v1') => ({
      tabs: [
        {
          name: 'main',
          workspace: {
            blocks: {
              blocks: [
                {
                  type: 'mp_program',
                  id,
                  x,
                  y: 40,
                  next: {
                    block: {
                      type: 'variables_set',
                      id: `${id}2`,
                      fields: { VAR: { id: variable } },
                    },
                  },
                },
              ],
            },
            variables: [
              { name: 'speed', id: 'v1' },
              { name: 'steps', id: 'v2' },
            ],
          },
        },
      ],
    });
    const list = [program(1, made('a', 40))];
    expect(withProgram(list, program(2, made('b', 300)))).toHaveLength(1);
    expect(lastBeside(list, made('b', 300).tabs)).toEqual([]);
    // Another variable is another program.
    expect(withProgram(list, program(2, made('b', 300, 'v2')))).toHaveLength(2);
  });

  it('never holds the starter program or an empty page', () => {
    const starter = program(1, { tabs: [{ name: 'main', workspace: STARTER_WORKSPACE }] });
    const empty = program(1, {
      tabs: [{ name: 'main', workspace: { blocks: { blocks: [{ type: 'mp_program' }] } } }],
    });
    expect(withProgram([], starter)).toEqual([]);
    expect(withProgram([], empty)).toEqual([]);
  });

  it('holds only the last few, and of one page’s visits fewer still', () => {
    let list: readonly LastProgram[] = [];
    for (let mm = 1; mm <= 9; mm += 1) list = withProgram(list, program(mm));
    for (let mm = 20; mm <= 30; mm += 1) list = withProgram(list, program(mm, { visit: true }));
    expect(list.filter((each) => each.visit)).toHaveLength(MAX_VISITS);
    expect(list.filter((each) => !each.visit)).toHaveLength(
      9 - Math.max(0, 9 + MAX_VISITS - MAX_LAST),
    );
    for (let mm = 40; mm <= 59; mm += 1) list = withProgram(list, program(mm));
    expect(list).toHaveLength(MAX_LAST);
  });

  it('does not show the program that is on the page', () => {
    const list = [program(1), program(2)];
    expect(lastBeside(list, program(1).tabs).map((each) => each.name)).toEqual(['Drive 2']);
  });

  it('comes back from storage as it was put there', () => {
    const list = [program(1), program(2, { visit: true })];
    expect(readLast(lastText(list))).toEqual(list);
  });

  it('leaves out what is not a program', () => {
    const good = JSON.parse(lastText([program(1)])) as object[];
    const bad = [
      null,
      7,
      {},
      { tabs: [] },
      { tabs: [{ name: 'main' }] },
      { tabs: [{ name: 'not main', workspace: {} }] },
      { at: 'yesterday', name: '../x', tabs: [{ name: 'main', workspace: {}, more: 1 }] },
    ];
    expect(readLast(JSON.stringify([...bad, ...good]))).toEqual([
      { at: '', name: 'x', tabs: [{ name: 'main', workspace: {} }], robot: null, visit: false },
      program(1),
    ]);
    for (const text of [null, '', '{', '"x"', '{}']) expect(readLast(text)).toEqual([]);
  });

  it('keeps fewer where there is little room, and nothing where there is none', () => {
    const one = lastText([program(1)]).length;
    const little = shelf(50_000);
    const big = (n: number) =>
      program(n, {
        tabs: [{ name: 'main', workspace: moves(...Array.from({ length: 150 }, () => n)) }],
      });
    for (let n = 1; n <= 6; n += 1) putOnShelf(big(n), little.storage);
    const held = storedLast(little.storage);
    expect(held.length).toBeGreaterThan(0);
    expect(held.length).toBeLessThan(6);
    expect(held[0]!.name).toBe('Drive 6');
    const none = shelf(one - 1);
    putOnShelf(program(1), none.storage);
    expect(none.kept.size).toBe(0);
    putOnShelf(program(1), () => {
      throw new Error('storage is off');
    });
  });

  it('keeps the older ones beside a program too long for it', () => {
    const long = program(9, {
      tabs: [{ name: 'main', workspace: moves(...Array.from({ length: 300 }, () => 9)) }],
    });
    const text = lastText([long, program(1), program(2)], lastText([long]).length - 1);
    expect(readLast(text).map((each) => each.name)).toEqual(['Drive 1', 'Drive 2']);
  });

  it('never stops the page, not with a stack too deep to be written as text', () => {
    let next: object = { type: 'mp_sound_beep' };
    for (let n = 0; n < 50_000; n += 1) next = { type: 'mp_sound_beep', next: { block: next } };
    const deep = [
      {
        name: 'main',
        workspace: {
          blocks: { languageVersion: 0, blocks: [{ type: 'mp_program', next: { block: next } }] },
        },
      },
    ];
    expect(() => JSON.stringify(deep, (_, value: unknown) => value)).toThrow(RangeError);
    const some = shelf();
    putOnShelf(program(1), some.storage);
    expect(() => putOnShelf(program(2, { tabs: deep }), some.storage)).not.toThrow();
    expect(lastBeside(storedLast(some.storage), deep).map((each) => each.name)).toEqual([
      'Drive 1',
    ]);
  });

  it('is emptied', () => {
    const some = shelf();
    putOnShelf(program(1), some.storage);
    expect(some.kept.has(LAST_PROGRAMS_KEY)).toBe(true);
    expect(clearShelf(some.storage)).toBe(true);
    expect(storedLast(some.storage)).toEqual([]);
  });
});
