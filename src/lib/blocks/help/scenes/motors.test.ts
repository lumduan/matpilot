// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS } from '../../fields/hints';
import { registerBlocks } from '../../register';
import { motorsFlyout } from '../../simple-toolbox';
import { inputFlyout, outputFlyout, type FlyoutItem, type ToolboxState } from '../../toolbox';
import { sceneSourceOf } from '../card';
import { drawScene } from '../draw';
import { sceneOf, type Scene, type SceneSource } from '../scene';
import { MOTORS } from './motors';

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

/** A program with one motor set up, as scripts/help-pictures/gallery.ts makes the toolbox. */
const STATE: ToolboxState = {
  devices: [{ type: 'Motor', variableId: 'm-motor', name: 'motor', port: 'C' }],
  variableNames: { Motor: ['motor'], ColorSensor: [], UltrasonicSensor: [], ForceSensor: [] },
  hasSetupBlock: true,
};

let workspace: Blockly.Workspace;

beforeAll(() => {
  registerBlocks();
  workspace = new Blockly.Workspace();
  workspace.getVariableMap().createVariable('motor', 'Motor', 'm-motor');
});

afterAll(() => workspace.dispose());

const make = (state: Record<string, unknown>) =>
  Blockly.serialization.blocks.append(
    state as unknown as Blockly.serialization.blocks.State,
    workspace,
  );

const scene = (state: Record<string, unknown>) => sceneOf(sceneSourceOf(make(state)));

/** The toolbox's own blocks of this group, each as the toolbox first makes it. */
function toolboxBlocks(): Map<string, Record<string, unknown>> {
  const items: FlyoutItem[] = [
    motorsFlyout({ hints: NO_HINTS, movement: null }),
    outputFlyout(STATE),
    inputFlyout(STATE),
  ].flat();
  const made = new Map<string, Record<string, unknown>>();
  for (const item of items) {
    if (item.kind !== 'block' || !MOTORS.types.includes(String(item.type))) continue;
    const { kind: _kind, ...state } = item;
    void _kind;
    if (!made.has(String(item.type))) made.set(String(item.type), state);
  }
  return made;
}

/** A source with these fields and numbers, for what the toolbox never makes. */
const source = (
  type: string,
  fields: Record<string, string> = {},
  numbers: Record<string, number> = {},
): SceneSource => ({
  type,
  field: (name) => fields[name] ?? null,
  number: (name) => numbers[name] ?? null,
});

describe('the motor blocks’ moving pictures (2026-12-14)', () => {
  it('has a picture of this group for every block it lists, made as the toolbox makes it', () => {
    const made = toolboxBlocks();
    expect([...made.keys()].sort()).toEqual([...MOTORS.types].sort());
    for (const [type, state] of made) {
      expect(scene(state), type).toMatchObject({ group: 'motors' });
    }
    expect(new Set(MOTORS.types).size).toBe(16);
  });

  it('reads the port, the speed and the stop', () => {
    expect(
      scene({ type: 'mp_motor_set_speed', fields: { PORT: 'D' }, inputs: { SPEED: num(20) } }),
    ).toEqual({ group: 'motors', kind: 'setSpeed', port: 'D', percent: 20 });
    expect(scene({ type: 'mp_motor_stop', fields: { MODE: 'hold' } })).toEqual({
      group: 'motors',
      kind: 'stop',
      ports: [],
      ending: 'hold',
    });
    // "stop (coast)" is the mode called stop.
    expect(scene({ type: 'mp_motor_stop', fields: { MODE: 'stop' } })).toMatchObject({
      ending: 'coast',
    });
    // Every motor ⊕ added stops too: their ports, in order.
    expect(
      MOTORS.pick(source('mp_motor_stop_simple', { PORT: 'A', PORT1: 'B', PORT2: 'E' })),
    ).toMatchObject({ kind: 'stop', ports: ['A', 'B', 'E'], ending: 'brake' });
  });

  it('turns as far, as fast and the way the Advanced blocks say', () => {
    expect(
      scene({
        type: 'mp_motor_run_angle',
        fields: { MOTOR: { id: 'm-motor' }, THEN: 'COAST', WAIT: 'TRUE' },
        inputs: { SPEED: num(300), ANGLE: num(-90) },
      }),
    ).toEqual({ group: 'motors', kind: 'turnBy', degrees: -90, speed: 300, hold: false });
    expect(
      scene({
        type: 'mp_motor_run_time',
        fields: { MOTOR: { id: 'm-motor' }, THEN: 'HOLD', WAIT: 'TRUE' },
        inputs: { SPEED: num(-200), TIME: num(1500) },
      }),
    ).toEqual({ group: 'motors', kind: 'turnFor', ms: 1500, speed: -200, hold: true });
    expect(
      scene({
        type: 'mp_motor_run_target',
        fields: { MOTOR: { id: 'm-motor' }, THEN: 'BRAKE', WAIT: 'TRUE' },
        inputs: { SPEED: num(500), TARGET: num(90) },
      }),
    ).toEqual({ group: 'motors', kind: 'goTo', port: null, target: 90, speed: 500, hold: false });
    expect(
      scene({
        type: 'mp_motor_dc',
        fields: { MOTOR: { id: 'm-motor' } },
        inputs: { DUTY: num(-150) },
      }),
    ).toEqual({ group: 'motors', kind: 'power', percent: -100 });
  });

  it('reads the position to go to or count from, and how a stalling motor turns', () => {
    expect(
      scene({ type: 'mp_motor_run_to', fields: { PORT: 'B' }, inputs: { ANGLE: num(-45) } }),
    ).toMatchObject({ kind: 'goTo', port: 'B', target: -45, speed: null });
    expect(
      scene({
        type: 'mp_motor_reset_angle',
        fields: { MOTOR: { id: 'm-motor' } },
        inputs: { ANGLE: num(90) },
      }),
    ).toEqual({ group: 'motors', kind: 'reset', port: null, angle: 90 });
    expect(
      scene({
        type: 'mp_motor_run_until_stalled',
        fields: { PORT: 'F', DIRECTION: 'COUNTERCLOCKWISE', STRENGTH: 70 },
      }),
    ).toEqual({ group: 'motors', kind: 'untilStalled', port: 'F', clockwise: false, strength: 70 });
  });

  it('uses the blocks’ usual values when an input is empty', () => {
    expect(scene({ type: 'mp_motor_set_speed', fields: { PORT: 'A' } })).toMatchObject({
      percent: 50,
    });
    expect(
      scene({ type: 'mp_motor_run_angle', fields: { MOTOR: { id: 'm-motor' } } }),
    ).toMatchObject({ degrees: 360, speed: 500, hold: true });
  });

  it('draws every picture without failing, still where the page cannot animate', () => {
    const scenes: Scene[] = [...toolboxBlocks().values()].map((state) => scene(state)!);
    const odd: SceneSource[] = [
      source('mp_motor_stop_simple', { PORT: 'A', PORT1: 'B', PORT2: 'C', PORT3: 'D' }),
      source('mp_motor_stop', { MODE: 'brake' }),
      source('mp_motor_stop', { MODE: 'hold' }),
      source('mp_motor_set_speed', { PORT: 'A' }, { SPEED: 0 }),
      source('mp_motor_run_until_stalled', { PORT: 'A', DIRECTION: 'COUNTERCLOCKWISE' }),
      source('mp_motor_run_angle', { THEN: 'HOLD' }, { SPEED: 0, ANGLE: 720 }),
      source('mp_motor_run_angle', {}, { SPEED: -500, ANGLE: 5000 }),
      source('mp_motor_run_target', {}, { SPEED: 0, TARGET: 720 }),
      source('mp_motor_run_time', {}, { SPEED: 2000, TIME: 60000 }),
      source('mp_motor_run', {}, { SPEED: 0 }),
      source('mp_motor_dc', {}, { DUTY: 0 }),
      source('mp_motor_reset_angle', {}, { ANGLE: -1000 }),
    ];
    for (const one of odd) scenes.push(MOTORS.pick(one)!);
    for (const each of scenes) {
      const svg = drawScene(each);
      expect(svg.querySelectorAll('*').length, each.kind).toBeGreaterThan(3);
      // No words: only numbers, arrows, units and port letters.
      for (const text of svg.querySelectorAll('text')) {
        expect(text.textContent ?? '', each.kind).toMatch(/^[\d\s.\-°%/smA-F↻↺]*$/);
      }
    }
  });
});
