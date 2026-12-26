// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS } from '../../fields/hints';
import { SMILE_MATRIX } from '../../fields/matrix-value';
import { registerBlocks } from '../../register';
import {
  conditionsFlyout,
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  sensorsFlyout,
} from '../../simple-toolbox';
import {
  inputFlyout,
  outputFlyout,
  setupFlyout,
  staticToolboxBlocks,
  type FlyoutItem,
  type ToolboxState,
} from '../../toolbox';
import { sceneSourceOf } from '../card';
import { drawScene } from '../draw';
import { sceneOf } from '../scene';
import { HUB, compareRows, glyph, iconLights, numberLights, type HubScene } from './hub';

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });
const percent = (value: number) => ({
  shadow: { type: 'mp_percent', fields: { PERCENT: value } },
});
const text = (value: string) => ({ shadow: { type: 'text', fields: { TEXT: value } } });

/** As ../../../../../scripts/help-pictures/gallery.ts makes the toolbox. */
const STATE: ToolboxState = {
  devices: [],
  variableNames: { Motor: [], ColorSensor: [], UltrasonicSensor: [], ForceSensor: [] },
  hasSetupBlock: false,
};

let workspace: Blockly.Workspace;
/** Each of this group's block types as the toolbox first makes it, or bare if it has none. */
const madeByToolbox = new Map<string, Record<string, unknown>>();

beforeAll(() => {
  registerBlocks();
  workspace = new Blockly.Workspace();
  const noHub = { hints: NO_HINTS, movement: null };
  const items: FlyoutItem[] = [
    movementFlyout(noHub),
    motorsFlyout(noHub),
    conditionsFlyout(noHub),
    sensorsFlyout(noHub),
    controllerFlyout(noHub),
    setupFlyout(STATE),
    outputFlyout(STATE),
    inputFlyout(STATE),
    staticToolboxBlocks(),
  ].flat();
  for (const item of items) {
    if (item.kind !== 'block' || madeByToolbox.has(String(item.type))) continue;
    const { kind: _kind, ...state } = item;
    void _kind;
    madeByToolbox.set(String(item.type), state);
  }
});

afterAll(() => workspace.dispose());

const make = (state: Record<string, unknown>) =>
  Blockly.serialization.blocks.append(
    state as unknown as Blockly.serialization.blocks.State,
    workspace,
  );

const scene = (state: Record<string, unknown>) => sceneOf(sceneSourceOf(make(state)));

const asToolboxMakesIt = (type: string) => scene(madeByToolbox.get(type) ?? { type });

/** The lights a still picture shows lit (a colour of their own), by their index, row by row. */
const litLights = (svg: SVGSVGElement) =>
  [...svg.querySelectorAll('.bh-pixel')]
    .map((cell, index) => [(cell as SVGElement).style.getPropertyValue('fill'), index] as const)
    .filter(([fill]) => fill !== '' && !fill.startsWith('var('))
    .map(([, index]) => index);

describe('the hub group’s pictures (2026-12-14)', () => {
  it('pictures every block it lists, made as the toolbox makes it', () => {
    expect(HUB.types).toHaveLength(24);
    for (const type of HUB.types) {
      const made = asToolboxMakesIt(type);
      expect(made, type).not.toBeNull();
      expect(made && 'group' in made && made.group, type).toBe('hub');
    }
  });

  it('reads the blocks’ own values', () => {
    const light = (COLUMN: object, ROW: object) =>
      scene({ type: 'mp_light_pixel', inputs: { COLUMN, ROW, BRIGHTNESS: percent(30) } });
    const place = (value: number) => ({
      shadow: { type: 'mp_light_place', fields: { PLACE: String(value) } },
    });
    const pixel = { group: 'hub', kind: 'pixel', brightness: 30 };
    expect(light(place(2), place(4))).toEqual({ ...pixel, column: 2, row: 4 });
    // Numbers as the block rounds them, and 0 or 6 for any place that is no light.
    expect(light(num(2.5), num(3.5))).toEqual({ ...pixel, column: 2, row: 4 });
    expect(light(num(-40), num(257))).toEqual({ ...pixel, column: 0, row: 6 });
    // A sum is no number to read: its place changes.
    const sum = {
      ...place(3),
      block: { type: 'math_arithmetic', inputs: { A: num(1), B: num(2) } },
    };
    expect(light(sum, place(4))).toEqual({ ...pixel, column: null, row: 4 });
    expect(scene({ type: 'mp_hub_display_text', inputs: { TEXT: text('Hi') } })).toEqual({
      group: 'hub',
      kind: 'text',
      text: 'Hi',
    });
    expect(scene({ type: 'mp_hub_display_number', inputs: { NUMBER: num(-7) } })).toEqual({
      group: 'hub',
      kind: 'number',
      value: -7,
    });
    expect(scene({ type: 'mp_hub_light_on', fields: { COLOR: 'RED' } })).toEqual({
      group: 'hub',
      kind: 'buttonOn',
      colour: 'RED',
    });
    expect(scene({ type: 'mp_sound_volume', inputs: { VOLUME: percent(35) } })).toEqual({
      group: 'hub',
      kind: 'volume',
      percent: 35,
    });
    expect(
      scene({ type: 'logic_compare', fields: { OP: 'LT' }, inputs: { A: num(3), B: num(5) } }),
    ).toEqual({ group: 'hub', kind: 'compare', op: 'LT', a: 3, b: 5 });
    expect(scene({ type: 'logic_operation', fields: { OP: 'OR' } })).toMatchObject({ op: 'OR' });
    expect(scene({ type: 'logic_boolean', fields: { BOOL: 'FALSE' } })).toMatchObject({
      value: false,
    });
    expect(
      scene({ type: 'mp_at_once', extraState: { parts: 2 }, fields: { MODE: 'RACE' } }),
    ).toMatchObject({ kind: 'atOnce', race: true });
    expect(scene({ type: 'controls_flow_statements', fields: { FLOW: 'CONTINUE' } })).toEqual({
      group: 'hub',
      kind: 'flow',
      jump: 'continue',
    });
    expect(scene({ type: 'mp_color', fields: { COLOR: 'NONE' } })).toMatchObject({
      colour: 'NONE',
    });
    expect(scene({ type: 'mp_print', inputs: { VALUE: text('Hello') } })).toMatchObject({
      length: 5,
    });
    expect(
      scene({ type: 'mp_plot', fields: { LABEL: 'distance' }, inputs: { VALUE: num(7) } }),
    ).toEqual({ group: 'hub', kind: 'plot', name: 'distance', value: 7 });
  });

  it('uses the toolbox’s values when the block has them', () => {
    expect(asToolboxMakesIt('mp_light_write')).toMatchObject({ kind: 'text', text: 'Hello' });
    expect(asToolboxMakesIt('mp_hub_display_number')).toMatchObject({ value: 42 });
    expect(asToolboxMakesIt('mp_light_pixel')).toMatchObject({
      column: 3,
      row: 3,
      brightness: 100,
    });
    expect(asToolboxMakesIt('logic_compare')).toMatchObject({ op: 'EQ', a: 0 });
  });

  it('shows a number as the hub does: two slim digits, the fraction dropped', () => {
    // 42: the slim 4 in the first two columns, the slim 2 in the last two, the middle dark.
    expect(
      numberLights(42)
        .map((light) => (light > 0 ? 1 : 0))
        .join(''),
    ).toBe(['10011', '11001', '11011', '01010', '01011'].join(''));
    expect(numberLights(4.7)).toEqual(numberLights(4));
    // Negative: the faint middle light.
    expect(numberLights(-7)[12]).toBe(50);
    expect(numberLights(150)).toEqual(glyph('>').map((lit) => (lit ? 100 : 0)));
  });

  it('draws text in its font, a small letter as its capital, any other as a block', () => {
    expect(glyph('h')).toEqual(glyph('H'));
    expect(glyph('ก')).toEqual(glyph('€'));
    expect(glyph('ก').filter(Boolean)).toHaveLength(9);
    expect(iconLights('HAPPY').filter((light) => light > 0)).toHaveLength(13);
  });

  it('compares the block’s numbers beside examples that show the operator', () => {
    expect(compareRows('EQ', 0, 50)).toEqual([
      { a: 50, b: 50, holds: true },
      { a: 0, b: 50, holds: false },
    ]);
    expect(compareRows('LTE', null, 50).map((row) => [row.a, row.holds])).toEqual([
      [40, true],
      [50, true],
      [60, false],
    ]);
    expect(compareRows('GT', 1000, 3.5).map((row) => [row.a, row.holds])).toEqual([
      [1000, true],
      [2.5, false],
    ]);
  });

  it('draws every scene without failing, still, ending as the block leaves things', () => {
    const scenes: HubScene[] = [
      ...HUB.types.map((type) => asToolboxMakesIt(type) as HubScene),
      { group: 'hub', kind: 'atOnce', race: true },
      { group: 'hub', kind: 'flow', jump: 'continue' },
      { group: 'hub', kind: 'compare', op: 'GTE', a: null, b: 3.5 },
      { group: 'hub', kind: 'operation', op: 'OR' },
      { group: 'hub', kind: 'boolean', value: false },
      { group: 'hub', kind: 'colour', colour: 'NONE' },
      { group: 'hub', kind: 'volume', percent: 0 },
      { group: 'hub', kind: 'number', value: -150 },
      { group: 'hub', kind: 'text', text: 'สวัสดี, a long text' },
      { group: 'hub', kind: 'icon', icon: 'NOT_AN_ICON' },
      { group: 'hub', kind: 'pixel', column: 5, row: 1, brightness: 0 },
      { group: 'hub', kind: 'pixel', column: null, row: null, brightness: 50 },
      { group: 'hub', kind: 'pixel', column: null, row: 6, brightness: 100 },
      { group: 'hub', kind: 'plot', name: 'a very long name indeed', value: null },
    ];
    for (const one of scenes) {
      const svg = drawScene(one);
      expect(svg.childElementCount, one.kind).toBeGreaterThan(1);
      // No words: only numbers, signs and the block's own text.
      const own = one.kind === 'text' ? one.text : one.kind === 'plot' ? one.name : '';
      for (const words of svg.querySelectorAll('text')) {
        const said = (words.textContent ?? '').replace(/[\s\d.%?↻…-]/g, '');
        expect(
          [...said].every((char) => own.includes(char)),
          `${one.kind}: ${said}`,
        ).toBe(true);
      }
    }
    // Drawn still, the text shows its first letter, the picture its icon, and "off" a dark hub.
    const still = (one: HubScene) => drawScene(one);
    const first = still({ group: 'hub', kind: 'text', text: 'Hi' });
    expect(litLights(first)).toEqual(glyph('H').flatMap((lit, index) => (lit ? [index] : [])));
    const heart = still({ group: 'hub', kind: 'icon', icon: 'HEART' });
    expect(litLights(heart)).toHaveLength(iconLights('HEART').filter(Boolean).length);
    // One light where the marks meet; with a variable, those it went through; none outside.
    const light = (column: number | null, row: number | null) =>
      litLights(still({ group: 'hub', kind: 'pixel', column, row, brightness: 100 }));
    expect(light(2, 4)).toEqual([16]);
    expect(light(null, 4)).toEqual([15, 16, 17, 18, 19]);
    expect(light(5, null)).toEqual([4, 9, 14, 19, 24]);
    expect(light(null, null)).toEqual([0, 6, 12, 18, 24]);
    expect(light(6, 1)).toEqual([]);
    expect(light(null, 0)).toEqual([]);
    const off = still({ group: 'hub', kind: 'lightsOff' });
    expect(litLights(off)).toEqual([]);
    expect([...SMILE_MATRIX].some((level) => level !== '0')).toBe(true);
  });
});
