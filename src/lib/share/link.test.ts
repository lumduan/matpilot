import { constants, deflateRawSync, deflateSync } from 'node:zlib';
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { FUNCTION_BLOCKS } from '../blocks/functions';
import { generateTabs, type GenerateOptions } from '../blocks/generator';
import { generateSaved } from '../blocks/headless';
import {
  parseProgramFile,
  serializeProgramFile,
  type ProgramTabState,
} from '../blocks/program-file';
import { registerBlocks } from '../blocks/register';
import { STARTER_WORKSPACE } from '../blocks/starter';
import {
  asStatements,
  disposeOpened,
  num,
  openProgram,
  toolboxGroups,
  type State,
} from '../blocks/test-programs';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { upgradeWorkspace } from '../blocks/upgrade';
import { newRobot, type RobotProfile } from '../robots/profile';
import { leanTabs, packProgram, shareLink, sharedPart, unpackProgram } from './link';
import { SHARE_LIMITS } from './part';
import { WORDS_1 } from './words';

const PAGE = 'https://matpilot.org/blocks';
const robot: RobotProfile = {
  ...newRobot('Robot 1'),
  notes: 'The left wheel is loose.',
  sensors: [{ type: 'color', port: 'D', xMm: 24, yMm: 16, facing: 'down' }],
  model: { fileName: 'claw.ldr', text: '0 a model', turned: false },
};

const fileOf = (
  tabs: readonly ProgramTabState[],
  extra: Partial<Parameters<typeof serializeProgramFile>[0]> = {},
) =>
  serializeProgramFile({
    name: 'Robot car',
    tabs,
    savedBy: 'Ploy',
    savedAt: '2026-12-26T06:00:00.000Z',
    robot: null,
    python: [{ name: 'main.py', code: 'print("hello")\n' }],
    ...extra,
  });

const savedTabs = (program: readonly ProgramTab[]): ProgramTabState[] =>
  program.map((tab) => ({
    name: tab.name,
    workspace: Blockly.serialization.workspaces.save(tab.workspace),
  }));

/** The Python of the tabs opened, each loaded as the editor loads it (../blocks/editor.ts). */
function pythonOf(tabs: readonly ProgramTabState[], options: GenerateOptions = {}) {
  const program = tabs.map((tab, index): ProgramTab => ({
    id: index === 0 ? MAIN_TAB_ID : `tab-${index}`,
    name: tab.name,
    workspace: new Blockly.Workspace(),
  }));
  for (const [index, { workspace }] of program.entries()) {
    linkTab(workspace, () => program, null);
    const state = upgradeWorkspace(tabs[index]!.workspace);
    Blockly.serialization.workspaces.load(state, workspace);
  }
  const { files, problems } = generateTabs(program, options);
  for (const { workspace } of program) workspace.dispose();
  // A block without an id got a new one: what is wrong is compared by its words.
  return {
    problems: problems.map((each) => each.message),
    code: files.map((file) => `# ${file.name}\n${file.code}`),
  };
}

/** Out and back, as a friend gets it; the tabs and robot of the file it opens. */
async function sent(file: string) {
  const packed = await packProgram(file);
  if (!packed.ok) throw new Error(packed.message);
  const link = shareLink(PAGE, packed.packed);
  // Only what every app leaves alone, and a letter last.
  expect(link).toMatch(/^https:\/\/matpilot\.org\/blocks#share=1\.[\w-]+\.z$/);
  const part = sharedPart(new URL(link).hash);
  const opened = await unpackProgram(part!);
  if (!opened.ok) throw new Error(opened.message);
  const read = parseProgramFile(opened.text, '');
  if (!read.ok) throw new Error(read.message);
  return { link, opened, read };
}

/** The part of a link for any packed text, with the site's own packing or not. */
const part = (json: string, deflated = deflateSync(json)) =>
  `1.${deflated.toString('base64url')}.z`;
const TINY = { format: 'matpilot-blocks', version: 2, name: 'Tiny', tabs: [] as object[] };
const EMPTY_TAB = { name: 'main', workspace: { blocks: { languageVersion: 0, blocks: [] } } };

beforeAll(() => registerBlocks());
afterEach(() => {
  disposeOpened();
  vi.unstubAllGlobals();
});

describe('a program sent as a link', () => {
  it('every toolbox block comes out with the same blocks and the same Python', async () => {
    for (const group of toolboxGroups()) {
      const program = openProgram([{ name: 'main', program: asStatements(group) }]);
      const tabs = savedTabs(program);
      const { read } = await sent(fileOf(tabs, { robot }));
      expect(read.tabs).toEqual(leanTabs(tabs));
      expect(pythonOf(read.tabs, { robot: read.robot! })).toEqual(pythonOf(tabs, { robot }));
    }
  });

  it('blocks of your own in other tabs are still found by their calls', async () => {
    const define: State = {
      type: FUNCTION_BLOCKS.define,
      id: 'the-define-block-id0',
      fields: { NAME: 'square' },
      extraState: { inputs: [{ id: 'in-1', name: 'side' }] },
      inputs: {
        DO: { block: { type: 'mp_print', id: 'an-id-nobody-names-1', inputs: { VALUE: num(1) } } },
      },
    };
    const call: State = {
      type: FUNCTION_BLOCKS.call,
      id: 'an-id-nobody-names-2',
      extraState: { name: 'square', inputs: [{ id: 'in-1', name: 'side' }] },
      fields: { FUNC: 'the-define-block-id0' },
      inputs: { 'ARG_in-1': num(200) },
    };
    const program = openProgram([
      { name: 'main', program: [call], bare: true },
      { name: 'moves', blocks: [define], bare: true },
    ]);
    const tabs = savedTabs(program);
    const { read, opened } = await sent(fileOf(tabs));
    expect(opened.text).toContain('the-define-block-id0');
    expect(opened.text).not.toContain('an-id-nobody-names');
    const python = pythonOf(read.tabs);
    expect(python.problems).toEqual([]);
    expect(python).toEqual(pythonOf(tabs));
    expect(python.code.join('')).toContain('moves.square(200)');
  });

  it('any text comes out as it was: Thai, quotes, control characters, half a character', async () => {
    const texts = ['สวัสดี “หุ่น” 🤖', '\u0000\u0001\u001f\n\t', '\\u0001"\'', '\ud800', '~{}|'];
    const tabs = [
      {
        name: 'main',
        workspace: {
          blocks: {
            languageVersion: 0,
            blocks: texts.map((TEXT) => ({ type: 'text', fields: { TEXT } })),
          },
        },
      },
    ];
    expect((await sent(fileOf(tabs))).read.tabs).toEqual(tabs);
  });

  it('has the name and the robot, and nobody’s name, notes, Python or LEGO model', async () => {
    const tabs = [{ name: 'main', workspace: STARTER_WORKSPACE }];
    const { opened, read } = await sent(fileOf(tabs, { robot }));
    expect(opened.name).toBe('Robot car');
    expect(read.robot).toEqual({ ...robot, notes: '', model: null });
    expect(read).toMatchObject({ savedBy: '', savedAt: '' });
    expect(Object.keys(JSON.parse(opened.text) as object).sort()).toEqual(
      ['format', 'name', 'robot', 'tabs', 'version'].sort(),
    );
    expect(opened.text).not.toMatch(/Ploy|2026-12-26|loose|claw|hello/);
  });

  it('is short: the starter program with a robot, a link of under 500 characters', async () => {
    const tabs = [{ name: 'main', workspace: STARTER_WORKSPACE }];
    expect((await sent(fileOf(tabs, { robot }))).link.length).toBeLessThan(500);
  });

  it('a big program is refused in words, before a link is made that nobody can send', async () => {
    let next: State | undefined;
    // Numbers of all kinds, so that packing cannot make them short.
    for (let i = 0; i < 1500; i += 1) {
      const wait: State = { type: 'mp_wait_seconds', inputs: { SECONDS: num((i * 7919) % 9973) } };
      next = next ? { ...wait, next: { block: next } } : wait;
    }
    const workspace = { blocks: { languageVersion: 0, blocks: [{ type: 'mp_program', next }] } };
    const packed = await packProgram(fileOf([{ name: 'main', workspace }] as never));
    expect(packed).toMatchObject({ ok: false, said: { key: 'share.tooBigLink' } });
  });

  it('a stack too deep to be written at all is refused in words too', async () => {
    const deep = `${'{"type":"mp_beep","next":{"block":'.repeat(50_000)}null${'}}'.repeat(50_000)}`;
    const file = `{"format":"matpilot-blocks","version":2,"name":"Deep","tabs":[{"name":"main","workspace":{"blocks":{"languageVersion":0,"blocks":[${deep}]}}}]}`;
    expect(await packProgram(file)).toMatchObject({ ok: false, said: { key: 'share.tooBigLink' } });
  });
});

/**
 * Links already sent out must go on opening. This one was made on 2026-12-26, with version 1. If
 * this test fails, the change belongs in a version 2 beside it (./words.ts, ./link.ts).
 */
describe('a link made on 2026-12-26', () => {
  const OLD = [
    '1.eJxdj9tLwzAUh73fQFFBZHNeOM9R2lon9m1bgxTLCuumgozStdlWTJOSZswx-r9LOpnOA3k4h5zv-521ewQsTAlY',
    '0OEDLm-iUMCmuB1xGhN2vZjpsKXXtW1D03Z0Q9t91PZ03dhvAAKRjMYSLGgepCROJikUCFIuucjB-ugjyAnLF80c5C',
    'xTmohTLgBBxoXatA8N80ivH8d8yk7YhNLTdcNEMAPLMDfOzKIoENjeZZoFJTcQExYMS8AwITTOwZrDlYpiOx3c6jpe',
    'GyxouV7r5c3xMSDotZ2u8uDnDsb--ZNWKGYto1yuQNxGE7tgQchGlFy8NtwermjKPqA8-lQ_fg5YRsl4nsiEs_9ZFo',
    'JpmMggJxFncV71cctr235Fu3sofgvVMpEwWS1lajkfhzGf_nFJ8rWasovf1TUxZwSWnH75vgFbe47h.z',
  ].join('');

  it('still opens as the same program', async () => {
    const opened = await unpackProgram(OLD);
    expect(opened).toMatchObject({ ok: true, name: 'Robot car' });
    const read = parseProgramFile(opened.ok ? opened.text : '', '');
    expect(read).toMatchObject({
      ok: true,
      tabs: leanTabs([{ name: 'main', workspace: STARTER_WORKSPACE }]),
      robot: { name: 'Robot 1', sensors: [{ type: 'color', port: 'D' }] },
    });
  });
});

describe('a link that is not whole or not ours', () => {
  const whole = async () => {
    const packed = await packProgram(
      fileOf([{ name: 'main', workspace: STARTER_WORKSPACE }], { robot }),
    );
    return packed.ok ? packed.packed : '';
  };
  const said = async (text: string) => {
    const read = await unpackProgram(text);
    return read.ok ? 'opened' : read.said.key;
  };

  it('cut anywhere, it says that part of it is missing', async () => {
    const good = await whole();
    expect(await said(good)).toBe('opened');
    for (let length = 0; length < good.length; length += 7) {
      expect(await said(good.slice(0, length)), `${length}`).toBe('share.broken');
    }
    expect(await said(good.slice(0, -1))).toBe('share.broken');
  });

  it('with any one character changed, it is refused, never another program', async () => {
    const good = await whole();
    const before = await unpackProgram(good);
    for (let i = 2; i < good.length; i += 3) {
      const changed = `${good.slice(0, i)}${good[i] === 'A' ? 'B' : 'A'}${good.slice(i + 1)}`;
      const read = await unpackProgram(changed);
      // The bits base64 leaves over at the end say nothing: such a change is no change.
      if (read.ok) expect(read).toEqual(before);
      else expect(read.said.key, `${i}`).toBe('share.broken');
    }
  });

  it('text that is no packed program at all', async () => {
    for (const text of ['', '1', '1.', '1..z', '1.z', 'x.AAAA.z', '0.AAAA.z', '1.%20.z', '1.A.z']) {
      expect(await said(text), text).toBe('share.broken');
    }
    // Good packing round something else; without the checksum; with bytes after the end.
    expect(await said(part('hello'))).toBe('share.broken');
    expect(await said(part('[]'))).toBe('share.broken');
    expect(await said(part('{"format":"other"}'))).toBe('share.broken');
    expect(await said(part(JSON.stringify(TINY)))).toBe('share.broken');
    const tiny = JSON.stringify({ ...TINY, tabs: [EMPTY_TAB] });
    expect(await said(part(tiny))).toBe('opened');
    expect(await said(part(tiny, deflateRawSync(tiny)))).toBe('share.broken');
    expect(await said(part(tiny, Buffer.concat([deflateSync(tiny), Buffer.from('more')])))).toBe(
      'share.broken',
    );
    // Bytes that are no UTF-8.
    expect(await said(part('', deflateSync(Buffer.from([0xff, 0xfe, 0x41]))))).toBe('share.broken');
  });

  it('a newer version of the packing, or of the program file, asks for a reload', async () => {
    expect(await said('2.AAAA.z')).toBe('files.newer');
    expect(await said('17.whatever comes then')).toBe('files.newer');
    expect(await said(part(JSON.stringify({ ...TINY, version: 99 })))).toBe('files.newer');
  });

  it('is another part of the address when it does not start with share', () => {
    expect(sharedPart('')).toBeNull();
    expect(sharedPart('#place-title')).toBeNull();
    expect(sharedPart('#share')).toBeNull();
    expect(sharedPart('#share=1.a.z')).toBe('1.a.z');
  });
});

describe('a link made to do harm', () => {
  it('longer than any link of ours, it is refused before it is unpacked', async () => {
    const read = await unpackProgram(`1.${'A'.repeat(SHARE_LIMITS.packed + 1)}.z`);
    expect(read).toMatchObject({ ok: false, said: { key: 'share.tooBigOpen' } });
  });

  it('that unpacks into something huge, it is stopped on the way', async () => {
    // 2.5 million spaces are a link of 3,300 characters.
    const bomb = part(
      '',
      deflateSync(' '.repeat(2_500_000), { level: constants.Z_BEST_COMPRESSION }),
    );
    expect(bomb.length).toBeLessThan(SHARE_LIMITS.packed);
    let out = 0;
    const real = globalThis.DecompressionStream;
    vi.stubGlobal(
      'DecompressionStream',
      class {
        readonly writable: WritableStream;
        readonly readable: ReadableStream;
        constructor(format: CompressionFormat) {
          const stream = new real(format);
          this.writable = stream.writable;
          this.readable = stream.readable.pipeThrough(
            new TransformStream<Uint8Array, Uint8Array>({
              transform(chunk, controller) {
                out += chunk.length;
                controller.enqueue(chunk);
              },
            }),
          );
        }
      },
    );
    const read = await unpackProgram(bomb);
    expect(read).toMatchObject({ ok: false, said: { key: 'share.tooBigOpen' } });
    expect(out).toBeGreaterThan(SHARE_LIMITS.text);
    expect(out).toBeLessThan(2_200_000);
  });

  it('with the same small block thousands of times, it is refused before a block is made', async () => {
    // A few hundred characters that froze the page for half a minute (a review of 2027-01-02).
    const stack = (blocks: number) =>
      Array.from({ length: blocks }, () => ({ type: 'mp_beep' }) as State).reduceRight(
        (next, block) => ({ ...block, next: { block: next } }),
      );
    const program = (tabs: number, blocks: number) =>
      part(
        JSON.stringify({
          ...TINY,
          tabs: Array.from({ length: tabs }, (_, k) => ({
            name: k === 0 ? 'main' : `tab ${k}`,
            workspace: { blocks: { languageVersion: 0, blocks: [stack(blocks)] } },
          })),
        }),
      );
    const bomb = program(5, 400);
    expect(bomb.length).toBeLessThan(1000);
    expect(await unpackProgram(bomb)).toMatchObject({
      ok: false,
      said: { key: 'share.tooBigOpen' },
    });
    expect(await unpackProgram(program(1, SHARE_LIMITS.blocks))).toMatchObject({ ok: true });
    expect(await unpackProgram(program(1, SHARE_LIMITS.blocks + 1))).toMatchObject({ ok: false });
  });

  it('that the words table would make huge, it is refused before it is made', async () => {
    const longest = WORDS_1.reduce(
      (best, word, i) => (word.length > WORDS_1[Number(best)]!.length ? String(i) : best),
      '0',
    );
    const bomb = part(String.fromCharCode(Number(longest)).repeat(100_000));
    const read = await unpackProgram(bomb);
    expect(read).toMatchObject({ ok: false, said: { key: 'share.tooBigOpen' } });
  });

  it('gives the text of a program file and nothing else: its blocks are the file’s to check', async () => {
    // A block that is no block of a program: the editor refuses it as it refuses such a file.
    const tab = {
      name: 'main',
      workspace: { blocks: { languageVersion: 0, blocks: [{ type: 'lists_create_with_item' }] } },
    };
    const read = await unpackProgram(part(JSON.stringify({ ...TINY, tabs: [tab] })));
    expect(read).toMatchObject({ ok: true, name: 'Tiny' });
    const file = parseProgramFile(read.ok ? read.text : '', '');
    expect(() => generateSaved(file.ok ? file.tabs : [], null)).toThrow(/cannot be opened/);
  });
});

describe('a browser without the streams', () => {
  it('says so, both ways', async () => {
    const good = part(JSON.stringify({ ...TINY, tabs: [EMPTY_TAB] }));
    vi.stubGlobal('DecompressionStream', undefined);
    expect(await unpackProgram(good)).toMatchObject({
      ok: false,
      said: { key: 'share.oldBrowserOpen' },
    });
    expect(await packProgram(fileOf([EMPTY_TAB]))).toMatchObject({
      ok: false,
      said: { key: 'share.oldBrowserMake' },
    });
  });
});

describe('the words table', () => {
  it('has 32 words, each once, none with a character of the table itself', () => {
    expect(WORDS_1).toHaveLength(32);
    expect(new Set(WORDS_1).size).toBe(32);
    for (const word of WORDS_1) expect(word).toMatch(/^[\x20-\x7e]{2,}$/);
  });
});
