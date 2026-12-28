/**
 * Blocks and pages that were made apart, used together in one program: the list blocks (ADR 0041),
 * "light column … row …" with numbers (ADR 0010, amendment of 2026-12-26), the letters the hub's
 * lights cannot show, the hub's lights as a run keeps them, why a program stopped, a program sent
 * as a link (ADR 0042), and which lines of the Python each block made (ADR 0045).
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { charLights, DARK_LIGHTS, IDLE_LIGHTS } from '../hub/lights';
import { addToList, forEachIn, itemOf, setVariable, variable } from '../learn/blocks';
import { runFilesOnTestMat } from '../sim/expect-runs';
import { packProgram, unpackProgram } from '../share/link';
import { hubAt } from '../sim/hub-lights';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { blockOfLine } from './block-lines';
import { blockLinesOf, generateTabs } from './generator';
import { parseProgramFile, serializeProgramFile } from './program-file';
import { registerBlocks } from './register';
import { MAIN_TAB_ID } from './tabs';
import { disposeOpened, num, openProgram, type State } from './test-programs';
import { upgradeWorkspace } from './upgrade';
import { blockOfTrace, whyStopped } from './why-stopped';

beforeAll(() => registerBlocks());
afterEach(() => disposeOpened());

const states = (...blocks: unknown[]) => blocks as State[];
const place = (value: number) => ({
  shadow: { type: 'mp_light_place', fields: { PLACE: String(value) } },
});
const light = (column: unknown, row = 3, id?: string): State => ({
  type: 'mp_light_pixel',
  ...(id ? { id } : {}),
  inputs: {
    COLUMN: { ...place(3), block: column },
    ROW: place(row),
    BRIGHTNESS: { shadow: { type: 'mp_percent', fields: { PERCENT: 100 } } },
  },
});
const wait = (seconds: number): State => ({
  type: 'mp_wait_seconds',
  inputs: { SECONDS: num(seconds) },
});
const write = (text: string, id?: string): State => ({
  type: 'mp_light_write',
  ...(id ? { id } : {}),
  inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: text } } } },
});
const open = (...blocks: State[]) => openProgram([{ name: 'main', program: blocks, bare: true }]);
const run = async (...blocks: State[]) => {
  const program = generateTabs(open(...blocks), { steps: true });
  expect(program.problems).toEqual([]);
  const result = await runFilesOnTestMat(program.files);
  const end = result.end;
  return {
    result,
    why: end.reason === 'error' ? whyStopped(end.message, result.trace ?? [])?.kind : null,
    block: blockOfTrace(program, result.trace ?? [])?.blockId ?? null,
  };
};
const row3 = (...columns: number[]) =>
  DARK_LIGHTS.map((dark, i) => (columns.some((column) => i === 10 + column - 1) ? 100 : dark));

describe('the blocks of several ideas in one program', () => {
  const places = states(...[1, 3, 5].map((column) => addToList('places', column)));
  const each = states(
    forEachIn('places', 'item', [light(variable('item')), wait(0.5)] as never),
  )[0]!;

  it('lights the places a list holds, one after another, on the hub of the run', async () => {
    const { result } = await run(...places, each);
    expect(result.end).toEqual({ reason: 'finished' });
    const hub = result.hub!;
    expect(hubAt(hub, 100).lights).toEqual(row3(1));
    expect(hubAt(hub, 600).lights).toEqual(row3(1, 3));
    expect(hubAt(hub, 1400).lights).toEqual(row3(1, 3, 5));
    expect(hubAt(hub, 1500).lights).toEqual(IDLE_LIGHTS);
    expect(result.events.map((event) => event.text)).toContain('light column 5 row 3 at 100 %');
  });

  it('reads back from Python as the same blocks', () => {
    const tabs = open(...places, each, light(itemOf('places', 2)));
    const before = generateTabs(tabs).files[0]!.code;
    expect(before).toContain('light_at(item, 3, 100)');
    expect(before).toContain('light_at(list_item(places, 2), 3, 100)');
    const read = readTabPython(tabs, MAIN_TAB_ID, pythonForEditing(tabs, MAIN_TAB_ID).text);
    expect(read.problems).toEqual([]);
    Blockly.serialization.workspaces.load(read.state!, tabs[0]!.workspace);
    expect(generateTabs(tabs).files[0]!.code).toBe(before);
  });

  it('knows whose each line of Python is; the helpers behind the lists are nobody’s', () => {
    const tabs = open(...places, each, light(itemOf('places', 2)));
    const program = generateTabs(tabs);
    const lines = blockLinesOf(tabs, {}, program)!;
    const code = program.files[0]!.code.split('\n');
    /** The types of the blocks the lines with this in them belong to. */
    const whose = (text: string) =>
      code.flatMap((line, i) => {
        if (!line.includes(text)) return [];
        const found = blockOfLine(lines, 'main.py', i + 1);
        return [found && tabs[0]!.workspace.getBlockById(found.blockId)!.type];
      });
    expect(whose('list_add(places, ')).toEqual(places.map(() => 'mp_list_add'));
    expect(whose('for item in ')).toEqual(['mp_list_each']);
    expect(whose('light_at(item, 3, 100)')).toEqual(['mp_light_pixel']);
    expect(whose('light_at(list_item(places, 2), 3, 100)')).toEqual(['mp_light_pixel']);
    expect(whose('def ').every((type) => type === null)).toBe(true);
    expect(whose('def ').length).toBeGreaterThan(1);
  });

  it('goes through a link, Thai letters too, and comes out as the same program', async () => {
    const tabs = open(...places, each, light(itemOf('places', 2)), write('สวัสดี'));
    const file = serializeProgramFile({
      name: 'ไฟ',
      tabs: tabs.map((tab) => ({
        name: tab.name,
        workspace: Blockly.serialization.workspaces.save(tab.workspace),
      })),
      savedBy: '',
      savedAt: '',
      robot: null,
      python: [],
    });
    const packed = await packProgram(file);
    if (!packed.ok) throw new Error(packed.message);
    const opened = await unpackProgram(packed.packed);
    if (!opened.ok) throw new Error(opened.message);
    const read = parseProgramFile(opened.text, '');
    if (!read.ok) throw new Error(read.message);
    const before = generateTabs(tabs);
    expect(before.problems).toEqual([]);
    const [main] = open();
    main!.workspace.clear();
    Blockly.serialization.workspaces.load(
      upgradeWorkspace(read.tabs[0]!.workspace),
      main!.workspace,
    );
    const after = generateTabs([main!]);
    expect(after.problems).toEqual([]);
    expect(after.files).toEqual(before.files);
  });

  it('says which light block got a word, and which one asked a list for too much', async () => {
    const word = states(setVariable('x', { type: 'text', fields: { TEXT: 'abc' } } as never));
    expect(await run(...word, light(variable('x'), 3, 'here'))).toMatchObject({
      why: 'number',
      block: 'here',
    });
    expect(await run(...places, light(itemOf('places', 4), 3, 'here'))).toMatchObject({
      why: 'list',
      block: 'here',
    });
  });

  it('shows the letters before one the hub has no picture of, then says why at the block', async () => {
    const { result, why, block } = await run(write('Hi ก', 'here'));
    expect([why, block]).toEqual(['letters', 'here']);
    const hub = result.hub!;
    expect(hubAt(hub, 100).lights).toEqual(charLights('H'));
    expect(hubAt(hub, 600).lights).toEqual(charLights('i'));
    expect(hubAt(hub, 1200).lights).toEqual(DARK_LIGHTS);
    expect(hubAt(hub, result.timeMs).lights).toEqual(IDLE_LIGHTS);
  });
});
