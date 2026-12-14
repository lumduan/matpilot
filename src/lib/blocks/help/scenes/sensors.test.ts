// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS } from '../../fields/hints';
import { registerBlocks } from '../../register';
import { conditionsFlyout, sensorsFlyout } from '../../simple-toolbox';
import { inputFlyout, setupFlyout, type FlyoutItem, type ToolboxState } from '../../toolbox';
import { sceneSourceOf } from '../card';
import { drawScene } from '../draw';
import { sceneOf, type Scene } from '../scene';
import { SENSORS } from './sensors';

/** The workspace's devices, as scripts/help-pictures/gallery.ts sets them up. */
const STATE: ToolboxState = {
  devices: [
    { type: 'Motor', variableId: 't-motor', name: 'motor', port: 'C' },
    { type: 'ColorSensor', variableId: 't-colour', name: 'colour sensor', port: 'D' },
    { type: 'UltrasonicSensor', variableId: 't-distance', name: 'distance sensor', port: 'E' },
    { type: 'ForceSensor', variableId: 't-touch', name: 'touch sensor', port: 'F' },
  ],
  variableNames: {
    Motor: ['motor'],
    ColorSensor: ['colour sensor'],
    UltrasonicSensor: ['distance sensor'],
    ForceSensor: ['touch sensor'],
  },
  hasSetupBlock: true,
};

let workspace: Blockly.Workspace;
/** Every block of this group as the toolbox first makes it. */
const made = new Map<string, Blockly.Block>();

beforeAll(() => {
  registerBlocks();
  workspace = new Blockly.Workspace();
  const variables = workspace.getVariableMap();
  variables.createVariable('motor', 'Motor', 't-motor');
  variables.createVariable('colour sensor', 'ColorSensor', 't-colour');
  variables.createVariable('distance sensor', 'UltrasonicSensor', 't-distance');
  variables.createVariable('touch sensor', 'ForceSensor', 't-touch');
  const noHub = { hints: NO_HINTS, movement: null };
  const items: FlyoutItem[] = [
    sensorsFlyout(noHub),
    conditionsFlyout(noHub),
    setupFlyout({ ...STATE, devices: [], hasSetupBlock: false }),
    inputFlyout(STATE),
  ].flat();
  for (const item of items) {
    const type = String(item.type);
    if (item.kind !== 'block' || made.has(type) || !SENSORS.types.includes(type)) continue;
    const { kind: _kind, ...state } = item;
    void _kind;
    made.set(type, make(state));
  }
});

afterAll(() => workspace.dispose());

const make = (state: Record<string, unknown>) =>
  Blockly.serialization.blocks.append(
    state as unknown as Blockly.serialization.blocks.State,
    workspace,
  );

const scene = (state: Record<string, unknown>) => sceneOf(sceneSourceOf(make(state)));

describe('the sensors’ help pictures (2026-12-14)', () => {
  it('has a scene of this group for every block it lists, made as the toolbox makes it', () => {
    expect(SENSORS.types).toHaveLength(21);
    for (const type of SENSORS.types) {
      const block = made.get(type);
      expect(block, `${type} is in the toolbox`).toBeDefined();
      const shown = sceneOf(sceneSourceOf(block!));
      expect(shown && 'group' in shown && shown.group, type).toBe('sensors');
    }
  });

  it('shows the same picture for a Sensors block and its Advanced twin', () => {
    const kindOf = (type: string) => sceneOf(sceneSourceOf(made.get(type)!))?.kind;
    expect(kindOf('mp_sensor_pressed')).toBe('pressed');
    expect(kindOf('mp_force_pressed')).toBe('pressed');
    expect(kindOf('mp_force_touched')).toBe('touched');
    expect(kindOf('mp_sensor_force')).toBe(kindOf('mp_force_force'));
    expect(kindOf('mp_sensor_reflection')).toBe(kindOf('mp_color_reflection'));
    expect(kindOf('mp_sensor_distance')).toBe(kindOf('mp_ultrasonic_distance'));
  });

  it('tilts the way the block says', () => {
    expect(scene({ type: 'mp_hub_tilt' })).toEqual({
      group: 'sensors',
      kind: 'tilt',
      axis: 'pitch',
    });
    expect(scene({ type: 'mp_hub_tilt', fields: { AXIS: '1' } })).toEqual({
      group: 'sensors',
      kind: 'tilt',
      axis: 'roll',
    });
  });

  it('presses the block’s own button', () => {
    expect(scene({ type: 'mp_hub_button', fields: { BUTTON: 'BLUETOOTH' } })).toEqual({
      group: 'sensors',
      kind: 'button',
      button: 'BLUETOOTH',
    });
    expect(scene({ type: 'mp_hub_button', fields: { BUTTON: 'RIGHT' } })).toMatchObject({
      button: 'RIGHT',
    });
  });

  it('looks for the block’s own colour, no colour too', () => {
    expect(scene({ type: 'mp_color_sees', fields: { COLOR: 'BLUE' } })).toEqual({
      group: 'sensors',
      kind: 'sees',
      colour: 'BLUE',
    });
    expect(scene({ type: 'mp_color_sees', fields: { COLOR: 'NONE' } })).toMatchObject({
      colour: 'NONE',
    });
  });

  it('plugs each device into the block’s port, a motor turning its forward way', () => {
    expect(
      scene({
        type: 'mp_setup_motor',
        fields: { PORT: 'C', DIRECTION: 'COUNTERCLOCKWISE' },
      }),
    ).toEqual({ group: 'sensors', kind: 'plug', device: 'motor', port: 'C', clockwise: false });
    expect(scene({ type: 'mp_setup_ultrasonic_sensor', fields: { PORT: 'B' } })).toMatchObject({
      device: 'distance',
      port: 'B',
    });
    expect(scene({ type: 'mp_setup_force_sensor', fields: { PORT: 'A' } })).toMatchObject({
      device: 'touch',
      port: 'A',
    });
    expect(scene({ type: 'mp_setup_color_sensor', fields: { PORT: 'F' } })).toMatchObject({
      device: 'colour',
      port: 'F',
    });
  });

  it('draws every scene without failing, every port, button, axis and colour too', () => {
    const scenes: Scene[] = [...made.values()].map((block) => sceneOf(sceneSourceOf(block))!);
    for (const port of ['A', 'B', 'C', 'D', 'E', 'F']) {
      for (const type of ['mp_setup_motor', 'mp_setup_force_sensor']) {
        scenes.push(scene({ type, fields: { PORT: port } })!);
      }
    }
    for (const button of ['LEFT', 'RIGHT', 'BLUETOOTH']) {
      scenes.push(scene({ type: 'mp_hub_button', fields: { BUTTON: button } })!);
    }
    for (const colour of ['RED', 'YELLOW', 'GREEN', 'BLUE', 'WHITE', 'NONE']) {
      scenes.push(scene({ type: 'mp_color_sees', fields: { COLOR: colour } })!);
    }
    scenes.push(scene({ type: 'mp_hub_tilt', fields: { AXIS: '1' } })!);
    for (const shown of scenes) {
      const svg = drawScene(shown);
      // The stage and more.
      expect(svg.childElementCount, shown.kind).toBeGreaterThan(3);
      // No words: only numbers, units and the port letters (the label "≥ 3 N" too).
      for (const text of svg.querySelectorAll('text')) {
        expect(text.textContent, shown.kind).toMatch(/^[\d ABCDEF%°≥Nms]+$/);
      }
    }
  });

  it('shows the end when drawn still: the last value, the port lit', () => {
    // jsdom has no Element.animate, so every scene is drawn still, at its last frame.
    const visible = (svg: SVGSVGElement) =>
      [...svg.querySelectorAll('text')]
        .filter((text) => text.style.opacity !== '0')
        .map((text) => text.textContent);
    const reset = drawScene(scene({ type: 'mp_timer_reset' })!);
    expect(visible(reset)).toEqual(['0 ms']);
    const distance = drawScene(scene({ type: 'mp_sensor_distance', fields: { PORT: 'E' } })!);
    expect(visible(distance)).toEqual(['100 mm']);
    const plugged = drawScene(scene({ type: 'mp_setup_color_sensor', fields: { PORT: 'B' } })!);
    const lit = [...plugged.querySelectorAll('text')].find(
      (text) => text.style.fill === 'var(--accent-text)',
    );
    expect(lit?.textContent).toBe('B');
  });
});
