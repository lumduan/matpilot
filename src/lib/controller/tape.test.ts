import { describe, expect, it } from 'vitest';
import { momentAt, stateAt, tapeProblems, type ControllerTape } from './tape';

const TAPE: ControllerTape = [
  { atMs: 0, words: 'connects' },
  { atMs: 500, left: [0, 100], words: 'forward' },
  { atMs: 1500, right: [-40, 20], triggers: [10, 90], buttons: ['A', 'LB'], words: 'many' },
  { atMs: 2000, buttons: ['MENU'], words: 'menu' },
];

describe('a recorded controller', () => {
  it('holds each moment until the next one', () => {
    expect(momentAt(TAPE, -1)).toBeNull();
    expect(momentAt(TAPE, 0)?.words).toBe('connects');
    expect(momentAt(TAPE, 499)?.words).toBe('connects');
    expect(momentAt(TAPE, 500)?.words).toBe('forward');
    expect(momentAt(TAPE, 1499)?.words).toBe('forward');
    expect(momentAt(TAPE, 99_999)?.words).toBe('menu');
  });

  it('reads as the program reads the controller: let go unless the moment says otherwise', () => {
    expect(stateAt(TAPE, -5)).toEqual({ values: [0, 0, 0, 0, 0, 0], buttons: [] });
    expect(stateAt(TAPE, 600)).toEqual({ values: [0, 100, 0, 0, 0, 0], buttons: [] });
    expect(stateAt(TAPE, 1600)).toEqual({ values: [0, 0, -40, 20, 10, 90], buttons: ['A', 'LB'] });
    expect(stateAt(TAPE, 2000)).toEqual({ values: [0, 0, 0, 0, 0, 0], buttons: ['MENU'] });
  });

  it('finds a badly made recording', () => {
    expect(tapeProblems(TAPE)).toEqual([]);
    expect(
      tapeProblems([
        { atMs: 10, left: [0, 120], words: '' },
        { atMs: 10, triggers: [-1, 50], words: '' },
        { atMs: 20, buttons: ['Q' as 'A'], words: '' },
      ]),
    ).toEqual([
      'the first moment is not at 0 ms',
      'moment 1: a stick is past ±100',
      'moment 2 is not after the one before',
      'moment 2: a trigger is outside 0 to 100',
      'moment 3: no button Q',
    ]);
  });
});
