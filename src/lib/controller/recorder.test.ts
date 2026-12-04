import { describe, expect, it } from 'vitest';
import {
  MAX_MOMENT_WORDS,
  MAX_RECORDING_MS,
  MAX_TAPE_MOMENTS,
  MIN_MOMENT_MS,
  handsOf,
  tapeFromSamples,
  type GamepadSample,
} from './recorder';
import { tapeProblems } from './tape';

const buttons = (pressed: Record<number, number> = {}) =>
  Array.from({ length: 17 }, (_, i) => pressed[i] ?? 0);
const sample = (t: number, axes: number[], pressed?: Record<number, number>): GamepadSample => ({
  t,
  axes,
  buttons: buttons(pressed),
});

describe('a gamepad as the program reads it', () => {
  it('turns the sticks’ y over, scales to percent, and keeps steps of 5', () => {
    expect(handsOf(sample(0, [0.5, -1, -0.33, 0.62]))).toEqual({
      left: [50, 100],
      right: [-35, -60],
      triggers: [0, 0],
      buttons: [],
    });
  });

  it('takes small values as 0, as the hub’s dead zone does', () => {
    expect(handsOf(sample(0, [0.08, -0.09, 0, 0])).left).toEqual([0, 0]);
  });

  it('reads the triggers as values and the buttons by the standard layout', () => {
    const hands = handsOf(sample(0, [0, 0, 0, 0], { 0: 1, 5: 1, 6: 0.4, 7: 1, 12: 1 }));
    expect(hands.triggers).toEqual([40, 100]);
    expect(hands.buttons).toEqual(['A', 'RB', 'UP']);
  });
});

describe('a recording from the samples', () => {
  it('keeps the moments where the hands change, after the beeps, and ends with Menu', () => {
    const tape = tapeFromSamples([
      sample(0, [0, 0, 0, 0]),
      sample(16, [0, 0, 0, 0]),
      sample(100, [0, -1, 0, 0]),
      sample(116, [0, -1, 0, 0]),
      sample(1600, [0, 0, 0, 0]),
      sample(2000, [0, 0, 0, 0], { 0: 1 }),
      sample(2400, [0, 0, 0, 0]),
    ]);
    expect(tape).toEqual([
      { atMs: 0, words: 'The controller connects: two beeps' },
      { atMs: 600, left: [0, 100], words: 'left stick 0 across, 100 up' },
      { atMs: 2100, words: 'nothing pressed' },
      { atMs: 2500, buttons: ['A'], words: 'A' },
      { atMs: 2900, words: 'nothing pressed' },
      { atMs: 3000, buttons: ['MENU'], words: 'Menu: the program ends' },
    ]);
    expect(tapeProblems(tape)).toEqual([]);
  });

  it('leaves Menu to the end, and nothing past two minutes', () => {
    const tape = tapeFromSamples([
      sample(0, [0, 0, 0, 0], { 9: 1 }),
      sample(200_000, [1, 0, 0, 0]),
    ]);
    expect(tape.map((moment) => moment.words)).toEqual([
      'The controller connects: two beeps',
      'Menu: the program ends',
    ]);
    expect(tapeProblems(tape)).toEqual([]);
  });
});

describe('a long, busy recording', () => {
  it('keeps a moment at least 100 ms, and fits a made level’s file however fast the screen draws', () => {
    // Two minutes of steering both sticks at 144 frames a second, a little different each frame.
    const samples: GamepadSample[] = [];
    for (let t = 0; t < MAX_RECORDING_MS; t += 1000 / 144) {
      const wobble = Math.sin(t / 37) * 0.6;
      samples.push(sample(t, [wobble, -0.8, -wobble, 0.7]));
    }
    const tape = tapeFromSamples(samples);
    expect(tape.length).toBeLessThanOrEqual(MAX_TAPE_MOMENTS);
    expect(tape.length).toBeGreaterThan(500);
    for (let k = 2; k < tape.length - 1; k += 1) {
      expect(tape[k]!.atMs - tape[k - 1]!.atMs).toBeGreaterThanOrEqual(MIN_MOMENT_MS);
    }
    expect(tape.at(-1)!.buttons).toEqual(['MENU']);
    expect(tapeProblems(tape)).toEqual([]);
  });

  it('cuts a moment’s words to fit', () => {
    const every = Object.fromEntries(Array.from({ length: 16 }, (_, k) => [k, 1]));
    const tape = tapeFromSamples([sample(0, [1, 1, -1, -1], every), sample(500, [0, 0, 0, 0])]);
    const words = tape[1]!.words;
    expect(words.length).toBe(MAX_MOMENT_WORDS);
    expect(words.endsWith('…')).toBe(true);
  });
});
