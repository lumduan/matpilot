/**
 * The letters the hub's lights can show: which ones the "write" blocks warn about, in English and
 * in Thai, when the warning goes, and what a run on the mat does with them, at the same moment as
 * the hub (./pybricks.ts says where the firmware does it).
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { lettersNotShown } from './display-letters';
import { generateProgram, type GenerateOptions } from './generator';
import {
  ENGLISH_BLOCKS,
  applyBlockLanguage,
  loadBlockLanguage,
  loadWorkspace,
  registerBlocks,
} from './register';
import { chain, type State } from './test-programs';
import { runResultOnTestMat } from '../sim/expect-runs';

const typed = (value: string): State => ({ shadow: { type: 'text', fields: { TEXT: value } } });
const under = (block: State): State => ({ ...typed(''), block });
const write = (text: State): State => ({ type: 'mp_light_write', inputs: { TEXT: text } });
const writeDetailed = (text: State): State => ({
  type: 'mp_hub_display_text',
  inputs: { TEXT: text },
});
const join = (...parts: State[]): State => ({
  type: 'text_join',
  extraState: { itemCount: parts.length },
  inputs: Object.fromEntries(parts.map((part, index) => [`ADD${index}`, part])),
});
const print = (value: string): State => ({ type: 'mp_print', inputs: { VALUE: typed(value) } });

const program = (blocks: State[]): State => ({
  variables: [{ name: 'word', id: 'v-word', type: '' }],
  blocks: {
    languageVersion: 0,
    blocks: [{ type: 'mp_program', x: 0, y: 0, next: { block: chain(blocks) } }],
  },
});

const open: Blockly.Workspace[] = [];
function load(blocks: State[]): Blockly.Workspace {
  const workspace = new Blockly.Workspace();
  open.push(workspace);
  loadWorkspace(workspace, program(blocks));
  return workspace;
}
const generate = (blocks: State[], options: GenerateOptions = {}) =>
  generateProgram(load(blocks), options);
const warningsOf = (blocks: State[]) => generate(blocks).warnings.map((warning) => warning.message);

const says = (letters: string) =>
  `The hub’s lights can’t show ${letters}, so the program would stop here. Use A to Z, 0 to 9 or signs such as ! and ?, or show a picture.`;

beforeAll(() => registerBlocks());

// The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
beforeEach(() => {
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => {
  for (const workspace of open.splice(0)) workspace.dispose();
  applyBlockLanguage(ENGLISH_BLOCKS);
});

describe('the letters the hub’s lights cannot show', () => {
  it('are none of the 95 the font has: a space to ~', () => {
    const all = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
    expect(all.startsWith(' !"#') && all.endsWith('|}~')).toBe(true);
    expect(lettersNotShown(all)).toEqual([]);
    expect(lettersNotShown('')).toEqual([]);
  });

  it('are the ones just outside, and every other script, accent and picture', () => {
    for (const letter of ['\x1f', '\x7f', '\t', '\n', 'é', '°', '’', 'ก', 'Ж', '中', '🙂']) {
      expect(lettersNotShown(`Hi ${letter}!`), JSON.stringify(letter)).toEqual([letter]);
    }
  });

  it('are counted as a reader sees them, each once, in the order of the text', () => {
    // A tone mark or a vowel above goes with its letter; so does an accent typed on its own.
    expect(lettersNotShown('สวัสดี OK สวัสดี')).toEqual(['ส', 'วั', 'ดี']);
    expect(lettersNotShown('cafe\u0301')).toEqual(['e\u0301']);
    expect(lettersNotShown('👍🏽 ok 👨‍👩‍👧')).toEqual(['👍🏽', '👨‍👩‍👧']);
  });

  it('are found without Intl.Segmenter too (an older browser)', () => {
    vi.stubGlobal('Intl', {});
    try {
      expect(lettersNotShown('Hé!')).toEqual(['é']);
      expect(lettersNotShown('Hi!')).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('the blocks that write on the hub’s lights', () => {
  it('say which typed letters will not work, and still run', () => {
    for (const block of [write, writeDetailed]) {
      const { warnings, problems, code } = generate([block(typed('é ok'))]);
      expect(warnings.map((warning) => warning.message)).toEqual([says('“é”')]);
      expect(warnings[0]!.blockId).toBeTruthy();
      expect(problems).toEqual([]);
      expect(code).toContain("hub.display.text('é ok')");
      expect(warningsOf([block(typed('Hello, 42!'))])).toEqual([]);
    }
  });

  it('name three letters at most', () => {
    expect(warningsOf([write(typed('สวัสดี'))])).toEqual([says('“ส” “วั” “ดี”')]);
    expect(warningsOf([write(typed('ไปกันเลย'))])).toEqual([says('“ไ” “ป” “กั” …')]);
  });

  it('do not quote a letter nobody can see', () => {
    expect(warningsOf([write(typed('Hi\u200b'))])).toEqual([says('a hidden letter')]);
    expect(warningsOf([write(typed('\u00a0Hi é'))])).toEqual([says('“é”')]);
  });

  it('say it in Thai when the blocks are in Thai', async () => {
    applyBlockLanguage(await loadBlockLanguage('th'));
    expect(warningsOf([write(typed('ไปกันเลย'))])).toEqual([
      'ไฟของฮับแสดง “ไ” “ป” “กั” … ไม่ได้ โปรแกรมจะหยุดตรงนี้ ใช้ A ถึง Z, 0 ถึง 9 หรือเครื่องหมายอย่าง ! กับ ? หรือแสดงเป็นรูปแทน',
    ]);
    expect(warningsOf([write(typed('Hi\u200b'))])[0]).toContain('แสดง ตัวอักษรที่มองไม่เห็น ไม่ได้');
  });

  it('look at the texts typed into “create text with”, but not at what only the run knows', () => {
    const inside = join(typed('Go '), under(join(typed('ก'), typed('é'))));
    expect(warningsOf([write(under(inside))])).toEqual([says('“ก” “é”')]);
    expect(warningsOf([write(under(join(typed('a'), typed('b'))))])).toEqual([]);

    const word: State = { type: 'variables_get', fields: { VAR: { id: 'v-word' } } };
    const set: State = {
      type: 'variables_set',
      fields: { VAR: { id: 'v-word' } },
      inputs: { VALUE: typed('ก') },
    };
    expect(warningsOf([set, write(under(word))])).toEqual([]);
    // The text under a block put on top of it is not shown, so it does not count.
    expect(warningsOf([write({ ...typed('ก'), block: word })])).toEqual([]);
  });

  it('are quiet again once the text is changed', () => {
    const workspace = load([write(typed('สวัสดี'))]);
    expect(generateProgram(workspace).warnings).toHaveLength(1);
    workspace.getBlocksByType('text')[0]!.setFieldValue('Sawasdee', 'TEXT');
    expect(generateProgram(workspace).warnings).toEqual([]);
  });

  it('leave “print” alone: the Monitor shows every letter', () => {
    expect(warningsOf([print('สวัสดี')])).toEqual([]);
  });
});

describe('a letter the lights cannot show, on the mat', () => {
  const REFUSED = { reason: 'error', message: 'ValueError: Invalid argument' };
  /** The line of main.py that writes, from 1. */
  const lineOf = (code: string) =>
    code.split('\n').findIndex((line) => line.includes('hub.display.text(')) + 1;
  const shown = (events: readonly { kind: string; text: string }[]) =>
    events.filter((event) => event.kind === 'display').map((event) => event.text);

  it('stops the program when its turn comes, after the letters before it', async () => {
    const { code } = generate([print('start'), write(typed('Hi ก!')), print('never')]);
    const result = await runResultOnTestMat(code);
    expect(result.end).toEqual({ ...REFUSED, file: 'main.py', line: lineOf(code) });
    // "H", "i" and the space, each on for 500 ms and off for 50 ms.
    expect(result.timeMs).toBe(3 * 550);
    expect(shown(result.events)).toEqual(['Hi ']);
    expect(result.events.filter((event) => event.kind === 'print').map((e) => e.text)).toEqual([
      'start',
    ]);
  });

  it('stops it at once when it is the first, with nothing shown', async () => {
    const { code } = generate([write(typed('ก'))]);
    const result = await runResultOnTestMat(code);
    expect(result.end).toMatchObject(REFUSED);
    expect(result.timeMs).toBe(0);
    expect(shown(result.events)).toEqual([]);
  });

  it('does the same in a program that runs with run_task', async () => {
    const { code } = generate([write(typed('Hi ก')), print('never')], { runTask: true });
    expect(code).toContain("await hub.display.text('Hi ก')");
    const outcome = await compilePython(code);
    expect(outcome.ok).toBe(true);
    const result = await runResultOnTestMat(code);
    expect(result.end).toEqual({ ...REFUSED, file: 'main.py', line: lineOf(code) });
    expect(result.timeMs).toBeGreaterThanOrEqual(3 * 550);
    expect(result.timeMs).toBeLessThan(3 * 550 + 20);
    expect(shown(result.events)).toEqual(['Hi ']);
  });

  it('is never reached when a newer text takes its place first', async () => {
    const result = await runResultOnTestMat(`from pybricks.hubs import PrimeHub
from pybricks.tools import multitask, run_task, wait
hub = PrimeHub()
async def first():
    await hub.display.text('Hi ก')
async def second():
    await wait(600)
    await hub.display.text('ok')
async def main():
    await multitask(first(), second())
    print('done')
run_task(main())
`);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(result.events.at(-1)?.text).toBe('done');
  });

  it('is an error for hub.display.char() too, which takes one letter', async () => {
    const char = async (text: string) =>
      (
        await runResultOnTestMat(
          `from pybricks.hubs import PrimeHub\nhub = PrimeHub()\nhub.display.char('${text}')\n`,
        )
      ).end;
    expect(await char('~')).toEqual({ reason: 'finished' });
    for (const text of ['ก', '', 'ab']) expect(await char(text), text).toMatchObject(REFUSED);
  });

  it('leaves every other text as it was: all its letters, all its time', async () => {
    const { code } = generate([write(typed('Go 1!')), writeDetailed(typed(''))]);
    const result = await runResultOnTestMat(code);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(result.timeMs).toBe(5 * 550);
    expect(shown(result.events)).toEqual(['Go 1!', '']);
  });
});
