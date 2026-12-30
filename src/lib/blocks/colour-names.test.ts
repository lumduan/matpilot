import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { nameColours } from './colour-names';
import type { Picture } from './fields/images';
import { generateTabs } from './generator';
import {
  ALL_JSON_BLOCK_DEFINITIONS,
  ENGLISH_BLOCKS,
  applyBlockLanguage,
  loadBlockLanguage,
  registerBlocks,
  remakeBlocks,
} from './register';
import { STARTER_WORKSPACE } from './starter';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';

/** The switch, as a page with it on has it (src/lib/theme/colour-names.ts). */
const switched = vi.hoisted(() => ({ on: false }));
vi.mock('../theme/colour-names', () => ({ colourNames: () => switched.on }));

beforeAll(() => registerBlocks());
afterEach(() => {
  switched.on = false;
  applyBlockLanguage(ENGLISH_BLOCKS);
});

/** The pictures a block's colour list offers, with the words drawn in them. */
function circles(type: string) {
  const workspace = new Blockly.Workspace();
  try {
    const field = workspace.newBlock(type).getField('COLOR') as Blockly.FieldDropdown;
    return field.getOptions(false).map((option) => {
      const picture = option[0] as unknown as Picture;
      const drawn = decodeURIComponent(picture.src);
      return { said: /<text[^>]*>([^<]*)<\/text>/.exec(drawn)?.[1] ?? null, picture };
    });
  } finally {
    workspace.dispose();
  }
}

const WITH_CIRCLES = ['mp_sensor_color_is', 'mp_color', 'mp_light_button'];

describe('the colours’ names on the blocks (ADR 0052)', () => {
  it('are on every circle there is, and off by default', () => {
    // Every JSON block that shows a colour as a circle: a new one is in the list by itself.
    const named = ALL_JSON_BLOCK_DEFINITIONS.filter((json) => nameColours(json) !== json);
    expect(named.map((json) => json.type).sort()).toEqual([...WITH_CIRCLES].sort());
    for (const type of WITH_CIRCLES) {
      expect(circles(type).every((each) => each.said === null)).toBe(true);
      switched.on = true;
      for (const { said, picture } of circles(type)) {
        expect(said).toBe(picture.alt);
        expect(picture.width).toBeGreaterThan(22 + 9 * (said?.length ?? 0));
        expect(picture.height).toBe(22);
      }
      switched.on = false;
    }
  });

  it('stand beside the same circle, "no colour" crossed out as ever', () => {
    const lines = (picture: Picture) =>
      / (fill="none" .*?)>(.*?)<\/(?:svg|g)>/.exec(decodeURIComponent(picture.src))!.slice(1);
    const plain = circles('mp_sensor_color_is').map((each) => lines(each.picture));
    switched.on = true;
    expect(circles('mp_sensor_color_is').map((each) => lines(each.picture))).toEqual(plain);
    expect(plain.at(-1)![1]).toContain('<path');
  });

  it('are in the words the blocks speak', async () => {
    switched.on = true;
    expect(circles('mp_sensor_color_is').map((each) => each.said)).toEqual([
      'red',
      'yellow',
      'green',
      'blue',
      'white',
      'no colour',
    ]);
    applyBlockLanguage(await loadBlockLanguage('th'));
    const thai = circles('mp_sensor_color_is').map((each) => each.said);
    expect(new Set(thai).size).toBe(6);
    for (const said of thai) expect(said).toMatch(/^[฀-๿]+$/);
  });

  it('change nothing in the program: the same blocks, values and Python', () => {
    const workspace = new Blockly.Workspace();
    const tab: ProgramTab = { id: MAIN_TAB_ID, name: 'main', workspace };
    linkTab(workspace, () => [tab]);
    Blockly.serialization.workspaces.load(STARTER_WORKSPACE, workspace);
    const program = workspace.getBlocksByType('mp_program', false)[0]!;
    Blockly.serialization.blocks.append(
      {
        type: 'mp_wait_until',
        inputs: {
          CONDITION: {
            block: { type: 'mp_sensor_color_is', fields: { PORT: 'D', COLOR: 'GREEN' } },
          },
        },
        next: { block: { type: 'mp_light_button', fields: { COLOR: 'MAGENTA' } } },
      },
      workspace,
    );
    const stack = workspace.getBlocksByType('mp_wait_until', false)[0]!;
    program.nextConnection!.connect(stack.previousConnection!);
    const saved = () => JSON.stringify(Blockly.serialization.workspaces.save(workspace));
    const python = () => generateTabs([tab]).files.map((file) => file.code);
    const before = { saved: saved(), python: python() };
    expect(before.python.join('\n')).toMatch(/Color\.GREEN[\s\S]*Color\.MAGENTA/);
    switched.on = true;
    remakeBlocks(workspace);
    expect(saved()).toBe(before.saved);
    expect(python()).toEqual(before.python);
    workspace.dispose();
  });
});
