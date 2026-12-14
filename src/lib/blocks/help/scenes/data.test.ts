// @vitest-environment jsdom
/**
 * The pictures of the controller, messages, numbers and words, variables and blocks of your own
 * (./data.ts): every block, made as the toolbox makes it, has its picture, with its own values,
 * and every picture draws in the theme's colours, with no character a font might lack.
 */
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INPUT_OPTIONS } from '../../../controller/layout';
import { XBOX_BUTTONS } from '../../../controller/xbox';
import { NO_HINTS } from '../../fields/hints';
import { registerBlocks } from '../../register';
import { MESSAGES_CONTENTS, controllerFlyout } from '../../simple-toolbox';
import { staticToolboxBlocks, type FlyoutItem } from '../../toolbox';
import { sceneSourceOf } from '../card';
import { drawScene } from '../draw';
import { COLOURS } from '../kit';
import { sceneOf } from '../scene';
import type { SceneSource } from '../types';
import {
  DATA,
  arithmetic,
  motorsOf,
  pythonModulo,
  pythonRound,
  shownNumber,
  type DataScene,
} from './data';

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });
const text = (value: string) => ({ shadow: { type: 'text', fields: { TEXT: value } } });

let workspace: Blockly.Workspace;

beforeAll(() => {
  registerBlocks();
  workspace = new Blockly.Workspace();
  const variables = workspace.getVariableMap();
  variables.createVariable('count', '', 'v-count');
  variables.createVariable('laps', 'shared', 'v-laps');
});

afterAll(() => workspace.dispose());

const make = (state: Record<string, unknown>) =>
  Blockly.serialization.blocks.append(
    state as unknown as Blockly.serialization.blocks.State,
    workspace,
  );

const scene = (state: Record<string, unknown>) => sceneOf(sceneSourceOf(make(state)));

/** The blocks of the custom categories (Variables, Functions), as their flyouts make them. */
const CUSTOM: readonly Record<string, unknown>[] = [
  { type: 'variables_set', fields: { VAR: { id: 'v-count' } }, inputs: { VALUE: num(0) } },
  { type: 'math_change', fields: { VAR: { id: 'v-count' } }, inputs: { DELTA: num(1) } },
  { type: 'variables_get', fields: { VAR: { id: 'v-count' } } },
  { type: 'mp_shared_set', fields: { VAR: { id: 'v-laps' } }, inputs: { VALUE: num(0) } },
  { type: 'mp_shared_change', fields: { VAR: { id: 'v-laps' } }, inputs: { DELTA: num(1) } },
  { type: 'mp_shared_get', fields: { VAR: { id: 'v-laps' } } },
  { type: 'mp_func_define', id: 'f-square', fields: { NAME: 'square' } },
  { type: 'mp_func_call', extraState: { name: 'square', inputs: [] } },
  { type: 'mp_func_input', extraState: { input: 'i-side', name: 'side' } },
];

/** Each of the group's blocks as the toolbox first makes it. */
function toolboxStates(): Map<string, Record<string, unknown>> {
  const items: FlyoutItem[] = [
    ...controllerFlyout({ hints: NO_HINTS, movement: null }),
    ...MESSAGES_CONTENTS,
    ...staticToolboxBlocks(),
  ];
  const states = new Map<string, Record<string, unknown>>();
  for (const item of items) {
    if (item.kind !== 'block' || !DATA.types.includes(String(item.type))) continue;
    if (states.has(String(item.type))) continue;
    const { kind: _kind, ...state } = item;
    void _kind;
    states.set(String(item.type), state);
  }
  for (const state of CUSTOM) states.set(String(state.type), state);
  return states;
}

/** A block whose fields are these, read as ../card.ts reads one (a variable's field: its name). */
const fields = (type: string, values: Readonly<Record<string, string>>): SceneSource => ({
  type,
  field: (name) => values[name] ?? null,
  number: () => null,
});

/** And with its fields' shown words, as the card may give them through `shown`. */
const named = (
  type: string,
  shown: Readonly<Record<string, string>>,
): SceneSource & { shown(name: string): string | null } => ({
  ...fields(type, {}),
  shown: (name) => shown[name] ?? null,
});

describe('the data group’s pictures: which block shows what', () => {
  it('has a picture of this group for every block it lists, made as the toolbox makes it', () => {
    const states = toolboxStates();
    for (const type of DATA.types) {
      const state = states.get(type);
      expect(state, type).toBeDefined();
      expect(scene(state!), type).toMatchObject({ group: 'data' });
    }
  });

  it('reads the controller blocks’ choices', () => {
    expect(scene({ type: 'mp_ctrl_drive', fields: { STYLE: 'TANK' } })).toMatchObject({
      kind: 'ctrlDrive',
      style: 'TANK',
    });
    expect(
      scene({ type: 'mp_ctrl_motor', fields: { SOURCE: 'TRIGGERS', MOTORS: 'D+F-' } }),
    ).toEqual({
      group: 'data',
      kind: 'ctrlMotor',
      input: 'TRIGGERS',
      motors: [
        { port: 'D', reverse: false },
        { port: 'F', reverse: true },
      ],
    });
    expect(scene({ type: 'mp_ctrl_clicked', fields: { BUTTON: 'Y' } })).toMatchObject({
      kind: 'ctrlButton',
      button: 'Y',
      once: true,
    });
    expect(scene({ type: 'mp_ctrl_pressed', fields: { BUTTON: 'LB' } })).toMatchObject({
      button: 'LB',
      once: false,
    });
    expect(scene({ type: 'mp_ctrl_value', fields: { VALUE: 'RT' } })).toMatchObject({
      kind: 'ctrlValue',
      input: 'RT',
    });
    expect(scene({ type: 'mp_ctrl_rumble', fields: { KIND: 'TWICE' } })).toMatchObject({
      rumble: 'TWICE',
    });
  });

  it('shows the message the child typed, a word or a number', () => {
    expect(scene({ type: 'mp_message_send', inputs: { MESSAGE: text('left') } })).toMatchObject({
      kind: 'messageSend',
      message: 'left',
      quoted: true,
    });
    expect(scene({ type: 'mp_message_wait', inputs: { MESSAGE: num(3) } })).toMatchObject({
      kind: 'messageWait',
      message: '3',
      quoted: false,
    });
  });

  it('works sums out with the block’s numbers and operator', () => {
    expect(
      scene({
        type: 'math_arithmetic',
        fields: { OP: 'MULTIPLY' },
        inputs: { A: num(6), B: num(7) },
      }),
    ).toEqual({ group: 'data', kind: 'arithmetic', op: 'MULTIPLY', a: 6, b: 7 });
    expect(
      scene({ type: 'math_round', fields: { OP: 'ROUNDUP' }, inputs: { NUM: num(3.1) } }),
    ).toMatchObject({ kind: 'round', value: 3.1, op: 'ROUNDUP' });
    expect(
      scene({ type: 'math_modulo', inputs: { DIVIDEND: num(10), DIVISOR: num(3) } }),
    ).toMatchObject({ kind: 'modulo', dividend: 10, divisor: 3 });
    expect(
      scene({ type: 'math_random_int', inputs: { FROM: num(1), TO: num(100) } }),
    ).toMatchObject({ kind: 'random', from: 1, to: 100 });
    // Empty holes: the pictures' own examples.
    expect(scene({ type: 'math_round' })).toMatchObject({ value: 3.6, op: 'ROUND' });
    expect(scene({ type: 'math_modulo' })).toMatchObject({ dividend: 7, divisor: 3 });
  });

  it('shows the words typed, and the pieces joined', () => {
    expect(scene({ type: 'text', fields: { TEXT: 'Hello' } })).toMatchObject({
      kind: 'text',
      text: 'Hello',
    });
    expect(
      scene({
        type: 'text_join',
        extraState: { itemCount: 2 },
        inputs: { ADD0: text('score '), ADD1: num(5) },
      }),
    ).toMatchObject({ kind: 'join', parts: ['score ', '5'] });
    expect(scene({ type: 'text_join' })).toMatchObject({ kind: 'join', parts: [] });
  });

  it('changes a variable by the block’s step, shared or not', () => {
    expect(
      scene({
        type: 'math_change',
        fields: { VAR: { id: 'v-count' } },
        inputs: { DELTA: num(-2) },
      }),
    ).toMatchObject({ kind: 'variable', action: 'change', step: -2, shared: false });
    expect(
      scene({
        type: 'mp_shared_set',
        fields: { VAR: { id: 'v-laps' } },
        inputs: { VALUE: text('fast') },
      }),
    ).toMatchObject({ kind: 'variable', action: 'set', value: 'fast', shared: true });
  });

  it('names a variable as its field gives it, and a function call only by its shown words', () => {
    for (const type of ['variables_set', 'math_change', 'variables_get']) {
      expect(DATA.pick(fields(type, { VAR: 'count' })), type).toMatchObject({
        name: 'count',
        shared: false,
      });
    }
    for (const type of ['mp_shared_set', 'mp_shared_change', 'mp_shared_get']) {
      expect(DATA.pick(fields(type, { VAR: 'laps' })), type).toMatchObject({
        name: 'laps',
        shared: true,
      });
    }
    // A call's field holds the define block's id: never shown as a name.
    expect(DATA.pick(fields('mp_func_call', { FUNC: 'f-square' }))).toEqual({
      group: 'data',
      kind: 'call',
      name: null,
    });
    expect(DATA.pick(named('mp_func_call', { FUNC: 'square (tab moves)' }))).toMatchObject({
      kind: 'call',
      name: 'square',
    });
  });

  it('names a block of your own and its input', () => {
    expect(scene({ type: 'mp_func_define', fields: { NAME: 'zigzag' } })).toMatchObject({
      kind: 'define',
      name: 'zigzag',
    });
    expect(
      scene({ type: 'mp_func_input', extraState: { input: 'i-side', name: 'side' } }),
    ).toMatchObject({ kind: 'input', name: 'side' });
  });

  it('works numbers out as Python does', () => {
    expect([pythonRound(2.5), pythonRound(3.5), pythonRound(-2.5), pythonRound(3.6)]).toEqual([
      2, 4, -2, 4,
    ]);
    expect([pythonModulo(10, 3), pythonModulo(-7, 3), pythonModulo(7, -3)]).toEqual([1, 2, -2]);
    expect(pythonModulo(1, 0)).toBeNull();
    expect(arithmetic('DIVIDE', 1, 0)).toBeNull();
    expect(arithmetic('POWER', 2, 3)).toBe(8);
    expect([shownNumber(1 / 3), shownNumber(-12), shownNumber(Infinity)]).toEqual([
      '0.33',
      '-12',
      '?',
    ]);
    expect(motorsOf('nonsense')).toEqual([{ port: 'C', reverse: false }]);
  });
});

/** Every kind of picture, with the values that change how it is drawn. */
function variants(): DataScene[] {
  const group = 'data' as const;
  const scenes: DataScene[] = [
    { group, kind: 'ctrlUse' },
    { group, kind: 'messageLast' },
  ];
  for (const style of ['ONE_STICK', 'TANK', 'RACING'] as const) {
    scenes.push({ group, kind: 'ctrlDrive', style });
  }
  for (const option of INPUT_OPTIONS) {
    scenes.push(
      { group, kind: 'ctrlMotor', input: option.value, motors: motorsOf('D-F+') },
      { group, kind: 'ctrlValue', input: option.value },
    );
  }
  scenes.push({ group, kind: 'ctrlMotor', input: 'nonsense', motors: motorsOf('C+') });
  for (const rumble of ['SHORT', 'LONG', 'TWICE'] as const) {
    scenes.push({ group, kind: 'ctrlRumble', rumble });
  }
  for (const { python } of XBOX_BUTTONS) {
    scenes.push(
      { group, kind: 'ctrlButton', button: python, once: false },
      { group, kind: 'ctrlButton', button: python, once: true },
    );
  }
  for (const [message, quoted] of [
    ['', false],
    ['go', true],
    ['3', false],
    ['abcdefghijklmnopqrstuvwx', true],
  ] as const) {
    scenes.push(
      { group, kind: 'messageSend', message, quoted },
      { group, kind: 'messageWait', message, quoted },
    );
  }
  for (const value of ['0', '-12.5', '123456789012345'])
    scenes.push({ group, kind: 'number', value });
  for (const op of ['ADD', 'MINUS', 'MULTIPLY', 'DIVIDE', 'POWER']) {
    scenes.push({ group, kind: 'arithmetic', op, a: 12, b: 0.5 });
  }
  scenes.push({ group, kind: 'arithmetic', op: 'DIVIDE', a: 1, b: 0 });
  for (const [from, to] of [
    [1, 10],
    [10, 1],
    [5, 5],
    [1, 1000000],
  ] as const) {
    scenes.push({ group, kind: 'random', from, to });
  }
  for (const op of ['ROUND', 'ROUNDUP', 'ROUNDDOWN'] as const) {
    for (const value of [3.1, 3.5, -2.5, 4]) scenes.push({ group, kind: 'round', value, op });
  }
  for (const [dividend, divisor] of [
    [10, 3],
    [7, 3],
    [0, 3],
    [30, 1],
    [10, 0],
    [-7, 3],
    [1000, 7],
    [2.5, 1],
  ] as const) {
    scenes.push({ group, kind: 'modulo', dividend, divisor });
  }
  for (const words of ['', 'Hello', 'a long sentence that does not fit at all']) {
    scenes.push({ group, kind: 'text', text: words });
  }
  for (const parts of [[], ['score '], ['5', '5'], ['a', 'b', 'c', 'd', 'e']]) {
    scenes.push({ group, kind: 'join', parts });
  }
  for (const shared of [false, true]) {
    for (const name of [null, 'count', 'a very long variable name']) {
      for (const value of [null, '0', 'hello']) {
        scenes.push({ group, kind: 'variable', action: 'set', name, shared, value });
      }
      for (const step of [1, -2, 0.5]) {
        scenes.push({ group, kind: 'variable', action: 'change', name, shared, step });
      }
      scenes.push({ group, kind: 'variable', action: 'get', name, shared });
    }
  }
  for (const name of ['square', 'a_very_long_function_name_indeed']) {
    scenes.push(
      { group, kind: 'define', name },
      { group, kind: 'call', name },
      { group, kind: 'input', name },
    );
  }
  scenes.push({ group, kind: 'call', name: null });
  return scenes;
}

/** Symbols a font may lack: geometric shapes, miscellaneous symbols, dingbats, emoji. */
const MISSING_GLYPHS = /[■-➿\u{1F000}-\u{1FFFF}]/u;
/** The mat's colours, as written and as the CSSOM gives them back (rgb). */
const MAT_COLOURS = new Set(
  Object.values(COLOURS).flatMap((hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    return [hex, `rgb(${r}, ${g}, ${b})`];
  }),
);
const THEME_COLOUR =
  /^var\(--(bg|surface|text|muted|border|accent|accent-text|ok-text|error-text|warn-text)\)$/;

/** Keyframes the browser would refuse, or that a device asking for less motion cannot show. */
function badFrames(frames: Keyframe[], options: unknown): string | null {
  let last = 0;
  for (const frame of frames) {
    const offset = frame.offset;
    if (offset !== undefined && offset !== null) {
      if (offset < 0 || offset > 1) return `offset ${offset} outside 0 to 1`;
      if (offset < last) return `offset ${offset} after ${last}`;
      last = offset;
    }
    for (const name of Object.keys(frame)) {
      // kit's `play` sets the last frame's properties with the CSSOM: one-word names only.
      if (!['offset', 'easing', 'transform', 'opacity', 'fill', 'stroke'].includes(name)) {
        return `property ${name}`;
      }
    }
  }
  const duration =
    typeof options === 'number' ? options : (options as KeyframeAnimationOptions)?.duration;
  if (typeof duration !== 'number' || !(duration > 0)) return `duration ${String(duration)}`;
  return null;
}

describe('the data group’s pictures: drawing them', () => {
  it('moves only with keyframes a browser accepts', () => {
    const problems: string[] = [];
    let current = '';
    // jsdom has no Web Animations: check what each picture would ask the browser for.
    const animate = function (this: Element, frames: Keyframe[], options: unknown) {
      const problem = badFrames(frames, options);
      if (problem) problems.push(`${current}: ${problem}`);
      return {} as Animation;
    };
    Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true });
    try {
      for (const one of variants()) {
        current = JSON.stringify(one);
        drawScene(one);
      }
    } finally {
      Reflect.deleteProperty(Element.prototype, 'animate');
    }
    expect(problems).toEqual([]);
  });

  it('draws every picture, from the toolbox’s blocks and every variant', () => {
    const states = toolboxStates();
    const scenes = [...DATA.types.map((type) => scene(states.get(type)!)), ...variants()];
    for (const one of scenes) {
      expect(one).not.toBeNull();
      const svg = drawScene(one!);
      const what = JSON.stringify(one);
      // More than the stage.
      expect(svg.childElementCount, what).toBeGreaterThan(1);
      for (const node of svg.querySelectorAll('text')) {
        expect(node.textContent ?? '', what).not.toMatch(MISSING_GLYPHS);
      }
      // Colours only from the theme (through classes and the CSSOM) or the mat's.
      for (const node of svg.querySelectorAll('*')) {
        for (const name of ['fill', 'stroke']) {
          const value = node.getAttribute(name);
          if (value !== null && value !== 'none') expect(MAT_COLOURS, what).toContain(value);
          const styled = node instanceof SVGElement ? node.style.getPropertyValue(name) : '';
          if (styled !== '' && styled !== 'none' && !MAT_COLOURS.has(styled)) {
            expect(styled, what).toMatch(THEME_COLOUR);
          }
        }
      }
    }
  });
});
