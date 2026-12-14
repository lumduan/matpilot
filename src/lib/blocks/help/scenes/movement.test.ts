// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS } from '../../fields/hints';
import { registerBlocks } from '../../register';
import { NAVIGATOR_CONTENTS, movementFlyout } from '../../simple-toolbox';
import type { FlyoutItem } from '../../toolbox';
import { sceneSourceOf } from '../card';
import { sceneOf } from '../scene';
import { MOVEMENT, type MovementScene } from './movement';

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

/** Each block type as the toolbox first makes it (as scripts/help-pictures/gallery.ts does). */
function toolboxStates(): Map<string, Record<string, unknown>> {
  const items: FlyoutItem[] = [
    ...movementFlyout({ hints: NO_HINTS, movement: null }),
    ...NAVIGATOR_CONTENTS,
  ];
  const states = new Map<string, Record<string, unknown>>();
  for (const item of items) {
    if (item.kind !== 'block' || states.has(String(item.type))) continue;
    const { kind: _kind, ...state } = item;
    void _kind;
    states.set(String(item.type), state);
  }
  return states;
}

describe('the Movement and Where am I blocks’ pictures (2026-12-14)', () => {
  it('has a scene of its own for every block it lists, made as the toolbox makes it', () => {
    const states = toolboxStates();
    expect(MOVEMENT.types).toHaveLength(18);
    for (const type of MOVEMENT.types) {
      const state = states.get(type);
      expect(state, type).toBeDefined();
      const made = scene(state!);
      expect(made && 'group' in made ? made.group : null, type).toBe('movement');
    }
  });

  it('reads the toolbox’s own values', () => {
    const states = toolboxStates();
    const of = (type: string) => scene(states.get(type)!);
    expect(of('mp_line_set')).toEqual({
      group: 'movement',
      kind: 'lineSet',
      onLine: 10,
      onMat: 90,
    });
    expect(of('mp_follow_line')).toEqual({
      group: 'movement',
      kind: 'followEdge',
      edge: 'LEFT',
      mm: 300,
    });
    expect(of('mp_follow_line_until')).toEqual({
      group: 'movement',
      kind: 'followEdge',
      edge: 'LEFT',
    });
    expect(of('mp_follow_between_until')).toEqual({ group: 'movement', kind: 'followBetween' });
    expect(of('mp_square_wall')).toEqual({
      group: 'movement',
      kind: 'squareWall',
      backward: true,
      seconds: 1,
    });
    expect(of('mp_move_start_steering')).toEqual({
      group: 'movement',
      kind: 'steer',
      steering: 30,
    });
    expect(of('mp_move_speed')).toEqual({ group: 'movement', kind: 'speed', percent: 50 });
    expect(of('mp_move_motors')).toEqual({
      group: 'movement',
      kind: 'motors',
      left: 'A',
      right: 'B',
    });
    expect(of('mp_move_wheels')).toEqual({
      group: 'movement',
      kind: 'wheels',
      wheel: 56,
      track: 112,
    });
    expect(of('mp_nav_start')).toEqual({
      group: 'movement',
      kind: 'navStart',
      x: 200,
      y: 300,
      facing: 0,
    });
    expect(of('mp_nav_drive_to')).toEqual({
      group: 'movement',
      kind: 'navDriveTo',
      x: 800,
      y: 300,
    });
  });

  it('follows the edge the block says, for its distance', () => {
    expect(
      scene({
        type: 'mp_follow_line',
        fields: { PORT: 'D', EDGE: 'RIGHT' },
        inputs: { MM: num(450) },
      }),
    ).toEqual({ group: 'movement', kind: 'followEdge', edge: 'RIGHT', mm: 450 });
    expect(
      scene({
        type: 'mp_follow_between',
        fields: { LEFT_PORT: 'C', RIGHT_PORT: 'D' },
        inputs: { MM: num(120) },
      }),
    ).toEqual({ group: 'movement', kind: 'followBetween', mm: 120 });
  });

  it('reads the line’s numbers, the way to the line or wall, and the seconds', () => {
    expect(scene({ type: 'mp_line_set', inputs: { ON_LINE: num(15), ON_MAT: num(70) } })).toEqual({
      group: 'movement',
      kind: 'lineSet',
      onLine: 15,
      onMat: 70,
    });
    expect(
      scene({
        type: 'mp_line_up',
        fields: { DIRECTION: 'BACKWARD', LEFT_PORT: 'C', RIGHT_PORT: 'D' },
      }),
    ).toEqual({ group: 'movement', kind: 'lineUp', backward: true });
    expect(
      scene({
        type: 'mp_square_wall',
        fields: { DIRECTION: 'FORWARD' },
        inputs: { SECONDS: num(2) },
      }),
    ).toEqual({ group: 'movement', kind: 'squareWall', backward: false, seconds: 2 });
  });

  it('steers by the picture number, and sets the speed, motors and wheels the block says', () => {
    expect(
      scene({
        type: 'mp_move_start_steering',
        inputs: { STEERING: { shadow: { type: 'mp_steering', fields: { STEERING: -40 } } } },
      }),
    ).toEqual({ group: 'movement', kind: 'steer', steering: -40 });
    expect(
      scene({
        type: 'mp_move_speed',
        inputs: { SPEED: { shadow: { type: 'mp_percent', fields: { PERCENT: 75 } } } },
      }),
    ).toEqual({ group: 'movement', kind: 'speed', percent: 75 });
    expect(scene({ type: 'mp_move_motors', fields: { PORTS: 'CD' } })).toEqual({
      group: 'movement',
      kind: 'motors',
      left: 'C',
      right: 'D',
    });
    expect(scene({ type: 'mp_move_wheels', fields: { WHEEL: 62, TRACK: 120 } })).toEqual({
      group: 'movement',
      kind: 'wheels',
      wheel: 62,
      track: 120,
    });
  });

  it('reads the Where am I blocks’ lines, numbers and ways', () => {
    expect(scene({ type: 'mp_nav_line', fields: { AXIS: 'Y' }, inputs: { AT: num(300) } })).toEqual(
      { group: 'movement', kind: 'navLine', axis: 'Y', at: 300 },
    );
    expect(scene({ type: 'mp_nav_where', fields: { WHAT: 'FACING' } })).toEqual({
      group: 'movement',
      kind: 'navWhere',
      what: 'FACING',
    });
    expect(scene({ type: 'mp_nav_face', inputs: { FACING: num(180) } })).toEqual({
      group: 'movement',
      kind: 'navFace',
      facing: 180,
    });
  });

  it('uses the toolbox’s numbers when an input is empty', () => {
    expect(scene({ type: 'mp_follow_line', fields: { EDGE: 'LEFT' } })).toMatchObject({ mm: 300 });
    expect(scene({ type: 'mp_move_start_steering' })).toMatchObject({ steering: 30 });
    expect(scene({ type: 'mp_nav_start' })).toMatchObject({ x: 200, y: 300, facing: 0 });
    expect(scene({ type: 'mp_nav_line' })).toMatchObject({ axis: 'X', at: 600 });
  });

  it('has no scene for another group’s block', () => {
    expect(MOVEMENT.pick({ type: 'mp_move', field: () => null, number: () => null })).toBeNull();
  });
});

describe('drawing the Movement and Where am I pictures', () => {
  const g = 'movement' as const;
  /** Every scene the toolbox makes, and values at and past the ends of what the blocks take. */
  let scenes: MovementScene[] = [];
  const extremes: MovementScene[] = [
    { group: g, kind: 'lineSet', onLine: 0, onMat: 100 },
    { group: g, kind: 'lineSet', onLine: 150, onMat: -20 },
    { group: g, kind: 'followEdge', edge: 'RIGHT', mm: 0 },
    { group: g, kind: 'followEdge', edge: 'RIGHT' },
    { group: g, kind: 'followEdge', edge: 'LEFT', mm: -5000 },
    { group: g, kind: 'followBetween', mm: 99999 },
    { group: g, kind: 'lineUp', backward: false },
    { group: g, kind: 'lineUp', backward: true },
    { group: g, kind: 'squareWall', backward: false, seconds: 0 },
    { group: g, kind: 'squareWall', backward: true, seconds: 60 },
    ...[-100, -99, -60, -5, 0, 1, 30, 50, 95, 100].map((steering): MovementScene => ({
      group: g,
      kind: 'steer',
      steering,
    })),
    { group: g, kind: 'speed', percent: 0 },
    { group: g, kind: 'speed', percent: 400 },
    { group: g, kind: 'motors', left: 'E', right: 'F' },
    { group: g, kind: 'wheels', wheel: 300, track: 10 },
    { group: g, kind: 'wheels', wheel: 10, track: 500 },
    { group: g, kind: 'wheels', wheel: 56, track: 0 },
    ...[
      [0, 0, 180],
      [2400, 1200, 45],
      [-500, 9000, 270],
      [1200, 600, 90],
    ].map(([x, y, facing]): MovementScene => ({
      group: g,
      kind: 'navStart',
      x: x!,
      y: y!,
      facing: facing!,
    })),
    ...[0, 150, 600, 1200, 2250, 2400, 5000].flatMap((at): MovementScene[] => [
      { group: g, kind: 'navLine', axis: 'X', at },
      { group: g, kind: 'navLine', axis: 'Y', at },
    ]),
    { group: g, kind: 'navWhere', what: 'X' },
    { group: g, kind: 'navWhere', what: 'Y' },
    { group: g, kind: 'navWhere', what: 'FACING' },
    ...[
      [300, 900],
      [2100, 300],
      [1200, 600],
      [-100, 5000],
    ].map(([x, y]): MovementScene => ({ group: g, kind: 'navDriveTo', x: x!, y: y! })),
    ...[0, 90, 180, 270, -45, 725].map((facing): MovementScene => ({
      group: g,
      kind: 'navFace',
      facing,
    })),
  ];

  beforeAll(() => {
    const made: MovementScene[] = [];
    for (const state of toolboxStates().values()) {
      const picked = MOVEMENT.pick(sceneSourceOf(make(state)));
      if (picked) made.push(picked);
    }
    expect(made).toHaveLength(18);
    scenes = [...made, ...extremes];
  });

  const stage = () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    document.body.append(svg);
    return svg;
  };

  /** Every attribute, style and text of a picture, to look for numbers that went wrong. */
  const everything = (svg: SVGSVGElement) =>
    [svg, ...svg.querySelectorAll('*')].flatMap((node) => [
      ...[...node.attributes].map((attribute) => attribute.value),
    ]);

  afterEach(() => {
    document.body.replaceChildren();
    delete (Element.prototype as Partial<Element>).animate;
  });

  it('draws every scene still (as for less motion) with no number gone wrong', () => {
    expect(scenes.length).toBeGreaterThan(60);
    for (const one of scenes) {
      const svg = stage();
      expect(() => MOVEMENT.draw(svg, one), JSON.stringify(one)).not.toThrow();
      expect(svg.childElementCount, JSON.stringify(one)).toBeGreaterThan(1);
      for (const value of everything(svg)) {
        expect(value, JSON.stringify(one)).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it('moves through keyframes in order, every one a number', () => {
    const played: { frames: Keyframe[]; duration: number }[] = [];
    Object.defineProperty(Element.prototype, 'animate', {
      configurable: true,
      writable: true,
      value(frames: Keyframe[], options: { duration: number }) {
        played.push({ frames, duration: options.duration });
        return {} as Animation;
      },
    });
    for (const one of scenes) {
      played.length = 0;
      MOVEMENT.draw(stage(), one);
      expect(played.length, JSON.stringify(one)).toBeGreaterThan(0);
      for (const { frames, duration } of played) {
        expect(duration, JSON.stringify(one)).toBeGreaterThan(0);
        expect(Number.isFinite(duration)).toBe(true);
        let last = 0;
        for (const frame of frames) {
          if (frame.offset !== undefined && frame.offset !== null) {
            expect(frame.offset, JSON.stringify(one)).toBeGreaterThanOrEqual(last);
            expect(frame.offset).toBeLessThanOrEqual(1);
            last = frame.offset;
          }
          expect(JSON.stringify(frame), JSON.stringify(one)).not.toMatch(/NaN|Infinity|undefined/);
        }
      }
    }
  });

  it('says nothing in words: numbers, arrows, units and the block’s own letters only', () => {
    for (const one of scenes) {
      const svg = stage();
      MOVEMENT.draw(svg, one);
      for (const text of svg.querySelectorAll('text')) {
        expect(text.textContent, JSON.stringify(one)).toMatch(
          /^(?:[-\d.,%°↻↺= ]|mm|s|x|y|[A-F])*$/,
        );
      }
    }
  });
});
