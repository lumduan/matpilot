import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerBlocks } from '../register';
import { ownWords, sceneSourceOf } from './card';
import { SCENE_TYPES, sceneOf, type SceneSource } from './scene';
import { ENGLISH_HELP, referenceOf } from './texts';

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

let workspace: Blockly.Workspace;

beforeAll(() => {
  registerBlocks();
  workspace = new Blockly.Workspace();
});

afterAll(() => workspace.dispose());

const make = (state: Record<string, unknown>) =>
  Blockly.serialization.blocks.append(
    state as unknown as Blockly.serialization.blocks.State,
    workspace,
  );

const scene = (state: Record<string, unknown>) => sceneOf(sceneSourceOf(make(state)));

describe('a block’s little moving picture (2026-12-14)', () => {
  it('drives as far as the block says, backward too', () => {
    expect(
      scene({
        type: 'mp_move',
        fields: { DIRECTION: 'BACKWARD', UNIT: 'MM' },
        inputs: { AMOUNT: num(300) },
      }),
    ).toEqual({ kind: 'drive', mm: -300, amount: '300 mm' });
    // Wheel turns: about 176 mm each for the picture, and no amount written under it.
    expect(
      scene({
        type: 'mp_move',
        fields: { DIRECTION: 'FORWARD', UNIT: 'ROTATIONS' },
        inputs: { AMOUNT: num(2) },
      }),
    ).toEqual({ kind: 'drive', mm: 352 });
  });

  it('turns the way and as far as the dial says', () => {
    expect(
      scene({
        type: 'mp_move_turn',
        inputs: { ANGLE: { shadow: { type: 'mp_turn_angle', fields: { ANGLE: -45 } } } },
      }),
    ).toEqual({ kind: 'turn', degrees: -45 });
  });

  it('counts a repeat’s times, and keeps going for ever', () => {
    expect(scene({ type: 'controls_repeat_ext', inputs: { TIMES: num(4) } })).toEqual({
      kind: 'repeat',
      times: 4,
    });
    expect(scene({ type: 'mp_forever' })).toEqual({ kind: 'repeat', times: null });
  });

  it('turns a motor its way, by its amount', () => {
    expect(
      scene({
        type: 'mp_motor_run_for',
        fields: { PORT: 'C', DIRECTION: 'COUNTERCLOCKWISE', UNIT: 'DEGREES' },
        inputs: { AMOUNT: num(90) },
      }),
    ).toEqual({ kind: 'motor', turns: -0.25, amount: '90°' });
  });

  it('shows the colour the sensor looks for, and the picture the hub shows', () => {
    expect(scene({ type: 'mp_sensor_color_is', fields: { PORT: 'D', COLOR: 'BLUE' } })).toEqual({
      kind: 'see',
      colour: 'BLUE',
    });
    const picture = scene({ type: 'mp_light_show' });
    expect(picture?.kind).toBe('picture');
    expect(
      picture && !('group' in picture) && picture.kind === 'picture' && picture.matrix,
    ).toHaveLength(25);
  });

  it('has a scene for every block it lists, made as the toolbox makes it', () => {
    for (const type of SCENE_TYPES) expect(scene({ type }), type).not.toBeNull();
  });

  it('has no scene, and does not fail, for a block it does not know', () => {
    const source: SceneSource = { type: 'not_a_block', field: () => null, number: () => null };
    expect(sceneOf(source)).toBeNull();
  });
});

describe('a block’s help card words', () => {
  it('names the block by its own words, without its holes’ “do”', () => {
    expect(
      ownWords(
        make({
          type: 'mp_move',
          fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
          inputs: { AMOUNT: num(300) },
        }),
      ),
    ).toBe('move forward for 300 mm');
    expect(ownWords(make({ type: 'controls_repeat_ext', inputs: { TIMES: num(4) } }))).toBe(
      'repeat 4 times',
    );
  });

  it('explains every block that has a scene, from Every block', () => {
    for (const type of SCENE_TYPES) {
      const words = ENGLISH_HELP.of(type);
      expect(referenceOf(type), type).not.toBeNull();
      expect(words?.what, type).toBeTruthy();
      expect(words?.when, type).toBeTruthy();
    }
  });
});
