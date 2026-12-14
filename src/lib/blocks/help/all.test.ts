// @vitest-environment jsdom
/**
 * Every block of "Every block" has a help picture (the maintainer's ask of 2026-12-14: "ทำต่อ
 * ทั้งหมดได้เลย"), made as the toolbox makes it, and every picture's animation is one a browser
 * takes: Element.animate throws on keyframes out of order or outside 0 to 1, and one throw stops
 * every card after it (scripts/help-pictures/gallery.ts saw it).
 */
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NO_HINTS } from '../fields/hints';
import { referenceEntries } from '../reference';
import { registerBlocks } from '../register';
import {
  conditionsFlyout,
  controllerFlyout,
  MESSAGES_CONTENTS,
  motorsFlyout,
  movementFlyout,
  NAVIGATOR_CONTENTS,
  sensorsFlyout,
} from '../simple-toolbox';
import {
  inputFlyout,
  outputFlyout,
  setupFlyout,
  staticToolboxBlocks,
  type FlyoutItem,
  type ToolboxState,
} from '../toolbox';
import { sceneSourceOf } from './card';
import { drawScene } from './draw';
import { sceneOf, SCENE_TYPES } from './scene';

const STATE: ToolboxState = {
  devices: [
    { type: 'Motor', variableId: 'a-motor', name: 'motor', port: 'C' },
    { type: 'ColorSensor', variableId: 'a-colour', name: 'colour sensor', port: 'D' },
    { type: 'UltrasonicSensor', variableId: 'a-distance', name: 'distance sensor', port: 'E' },
    { type: 'ForceSensor', variableId: 'a-touch', name: 'touch sensor', port: 'F' },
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
const made = new Map<string, Blockly.Block>();

beforeAll(() => {
  registerBlocks();
  workspace = new Blockly.Workspace();
  const variables = workspace.getVariableMap();
  variables.createVariable('motor', 'Motor', 'a-motor');
  variables.createVariable('colour sensor', 'ColorSensor', 'a-colour');
  variables.createVariable('distance sensor', 'UltrasonicSensor', 'a-distance');
  variables.createVariable('touch sensor', 'ForceSensor', 'a-touch');
  variables.createVariable('count', '', 'a-count');
  const noHub = { hints: NO_HINTS, movement: null };
  const items: FlyoutItem[] = [
    movementFlyout(noHub),
    motorsFlyout(noHub),
    conditionsFlyout(noHub),
    sensorsFlyout(noHub),
    controllerFlyout(noHub),
    [...NAVIGATOR_CONTENTS, ...MESSAGES_CONTENTS] as FlyoutItem[],
    setupFlyout({ ...STATE, devices: [], hasSetupBlock: false }),
    outputFlyout(STATE),
    inputFlyout(STATE),
    staticToolboxBlocks(),
  ]
    .flat()
    .filter((item) => item.kind === 'block');
  for (const item of items) {
    if (made.has(String(item.type))) continue;
    const { kind: _kind, ...state } = item;
    void _kind;
    try {
      made.set(
        String(item.type),
        Blockly.serialization.blocks.append(
          state as unknown as Blockly.serialization.blocks.State,
          workspace,
        ),
      );
    } catch {
      // Made bare below.
    }
  }
});

afterAll(() => workspace.dispose());

const TYPES = [...new Set(referenceEntries().map(({ block }) => block.type))];

const blockOf = (type: string): Blockly.Block => made.get(type) ?? workspace.newBlock(type);

describe('every block’s help picture (2026-12-14)', () => {
  it('has a picture for every block of Every block', () => {
    const missing = TYPES.filter((type) => !sceneOf(sceneSourceOf(blockOf(type))));
    expect(missing).toEqual([]);
    expect(TYPES.length).toBeGreaterThan(120);
  });

  it('lists every pictured type once', () => {
    expect(new Set(SCENE_TYPES).size).toBe(SCENE_TYPES.length);
    expect(TYPES.filter((type) => !SCENE_TYPES.includes(type))).toEqual([]);
  });

  it('draws every picture with animations a browser takes', () => {
    const problems: string[] = [];
    // jsdom has no Element.animate: a stand-in that checks what a browser would.
    const check = function (this: Element, frames: unknown, options: unknown) {
      const list = (Array.isArray(frames) ? frames : []) as Keyframe[];
      const duration =
        typeof options === 'number'
          ? options
          : Number((options as { duration?: number })?.duration);
      let last = -1;
      for (const frame of list) {
        const at = frame.offset;
        if (at === undefined || at === null) continue;
        if (!(at >= 0 && at <= 1) || at < last) problems.push(`offset ${at} after ${last}`);
        last = at;
        for (const [name, value] of Object.entries(frame)) {
          if (typeof value === 'number' && !Number.isFinite(value))
            problems.push(`${name} ${value}`);
          if (typeof value === 'string' && /NaN|Infinity|undefined/.test(value)) {
            problems.push(`${name} ${value}`);
          }
        }
      }
      if (!(duration > 0)) problems.push(`duration ${duration}`);
      return {} as Animation;
    };
    const proto = Element.prototype as unknown as { animate?: unknown };
    const had = proto.animate;
    proto.animate = vi.fn(check);
    try {
      for (const type of TYPES) {
        const scene = sceneOf(sceneSourceOf(blockOf(type)));
        if (!scene) continue;
        const before = problems.length;
        expect(() => drawScene(scene), type).not.toThrow();
        if (problems.length > before) problems.splice(before, 0, `— ${type}:`);
      }
    } finally {
      proto.animate = had;
    }
    expect(problems).toEqual([]);
  });
});
