import { describe, expect, it } from 'vitest';
import { blockCue, type BlockFacts } from './block-cues';

const drop = (connected: boolean, more: Partial<BlockFacts> = {}): BlockFacts =>
  ({ type: 'move', recordUndo: true, reason: ['drag'], connected, ...more }) as BlockFacts;

const change = (
  field: 'number' | 'angle' | 'steering' | 'throttle' | 'choice' | 'other',
  value: unknown,
  more: {
    input?: string | null;
    block?: string | null;
    type?: 'change' | 'typing';
    undo?: boolean;
  } = {},
): BlockFacts => ({
  type: more.type ?? 'change',
  recordUndo: more.undo ?? true,
  field,
  input: more.input ?? null,
  block: more.block ?? null,
  value,
});

describe('the sound a change to the blocks makes', () => {
  it('clicks when a dropped block joins another, and knocks when it is put down alone', () => {
    expect(blockCue(drop(true))).toEqual({ kind: 'snap' });
    expect(blockCue(drop(false))).toEqual({ kind: 'place' });
    expect(blockCue(drop(true, { reason: ['drag', 'connect'] } as Partial<BlockFacts>))).toEqual({
      kind: 'snap',
    });
  });

  it('is silent for moves nobody dragged: Undo, Redo, a bump, a block joined by code', () => {
    expect(blockCue(drop(true, { recordUndo: false }))).toBeNull();
    expect(blockCue(drop(true, { reason: ['connect'] } as Partial<BlockFacts>))).toBeNull();
    expect(blockCue(drop(false, { reason: ['bump'] } as Partial<BlockFacts>))).toBeNull();
  });

  it('crumples when a block goes in the bin, but not when Undo takes it away', () => {
    expect(blockCue({ type: 'delete', recordUndo: true })).toEqual({ kind: 'remove' });
    expect(blockCue({ type: 'delete', recordUndo: false })).toBeNull();
  });

  it('clicks like a knob for a turn, a dial, a time or a distance', () => {
    expect(blockCue(change('angle', 45))).toEqual({ kind: 'tick' });
    expect(blockCue(change('steering', -20))).toEqual({ kind: 'tick' });
    expect(blockCue(change('number', 2, { input: 'SECONDS' }))).toEqual({ kind: 'tick' });
    expect(blockCue(change('number', 300, { input: 'AMOUNT' }))).toEqual({ kind: 'tick' });
    // While a number is typed: one click a key.
    expect(blockCue(change('number', 3, { type: 'typing', undo: false }))).toEqual({
      kind: 'tick',
    });
  });

  it('revs for a speed, higher for faster', () => {
    expect(blockCue(change('throttle', 75))).toEqual({ kind: 'rev', share: 0.75 });
    expect(blockCue(change('number', 40, { input: 'SPEED', block: 'mp_move_speed' }))).toEqual({
      kind: 'rev',
      share: 0.4,
    });
    // A detailed block's speed, mm/s or °/s: against a motor's top speed.
    expect(blockCue(change('number', -500, { input: 'SPEED', block: 'drive_speed' }))).toEqual({
      kind: 'rev',
      share: 0.5,
    });
    expect(blockCue(change('number', 5000, { input: 'SPEED', block: 'x' }))).toEqual({
      kind: 'rev',
      share: 1,
    });
    expect(blockCue(change('number', 'abc', { input: 'SPEED' }))).toEqual({ kind: 'tick' });
  });

  it('taps for a choice from a list, once it is chosen', () => {
    expect(blockCue(change('choice', 'B'))).toEqual({ kind: 'select' });
    expect(blockCue(change('choice', 'B', { type: 'typing', undo: false }))).toBeNull();
  });

  it('is silent for Undo’s changes and for words typed in', () => {
    expect(blockCue(change('angle', 45, { undo: false }))).toBeNull();
    expect(blockCue(change('choice', 'B', { undo: false }))).toBeNull();
    expect(blockCue(change('other', 'hello'))).toBeNull();
  });
});
