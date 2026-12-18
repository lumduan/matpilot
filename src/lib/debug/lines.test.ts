import { describe, expect, it } from 'vitest';
import { isDebugReport, parseDebugLine } from './lines';

describe('the debug copy’s @stp lines (ADR 0036)', () => {
  it('reads the hello', () => {
    expect(parseDebugLine('@stp hi 12')).toEqual({ kind: 'hello', steps: 12 });
    expect(parseDebugLine('@stp hi 12\r')).toEqual({ kind: 'hello', steps: 12 });
  });

  it('reads a step running, paused, and paused after stopping a moving robot', () => {
    expect(parseDebugLine('@stp 3 r')).toEqual({
      kind: 'step',
      n: 3,
      state: 'running',
      values: [],
    });
    expect(parseDebugLine('@stp 0 p')).toMatchObject({ n: 0, state: 'paused' });
    expect(parseDebugLine('@stp 7 m')).toMatchObject({ n: 7, state: 'paused-moving' });
  });

  it('reads the values: names and values one after the other', () => {
    expect(
      parseDebugLine(
        '@stp 4 p ["count",3,"setup.score",1.5,"#Cc","Color.BLACK","on",true,"x",null]',
      ),
    ).toEqual({
      kind: 'step',
      n: 4,
      state: 'paused',
      values: [
        ['count', 3],
        ['setup.score', 1.5],
        ['#Cc', 'Color.BLACK'],
        ['on', true],
        ['x', null],
      ],
    });
    // A text with spaces, quotes and a comma.
    expect(parseDebugLine('@stp 1 r ["word","a \\"b\\", c"]')).toMatchObject({
      values: [['word', 'a "b", c']],
    });
  });

  it('keeps the step but drops values it cannot read', () => {
    for (const bad of ['[nan]', '["a"]', '[1,2]', '{"a":1}', '["a",[1]]', '[']) {
      expect(parseDebugLine(`@stp 2 r ${bad}`), bad).toEqual({
        kind: 'step',
        n: 2,
        state: 'running',
        values: [],
      });
    }
  });

  it('is not anything else', () => {
    for (const line of [
      '@stp',
      '@stp x r',
      '@stp 1 q',
      '@stp hi',
      'stp 1 r',
      '@xbx 1 2',
      'hello',
    ]) {
      expect(parseDebugLine(line), line).toBeNull();
    }
    expect(isDebugReport('@stp 1 q')).toBe(true);
    expect(isDebugReport('  @stp hi 3')).toBe(true);
    expect(isDebugReport('@stpx 1 r')).toBe(false);
    expect(isDebugReport('print @stp')).toBe(false);
  });
});
