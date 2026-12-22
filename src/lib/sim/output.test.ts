import { describe, expect, it } from 'vitest';
import { MAX_ALL_TEXT, MAX_PRINTED, MAX_TEXT, RunOutput, shorten } from './output';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('a run’s output', () => {
  it('keeps each line as it ends, and the time it ended', () => {
    let now = 0;
    const output = new RunOutput(() => now);
    output.print(bytes('one\ntw'));
    now = 20;
    output.print(bytes('o\n\nthree'));
    expect(output.events).toEqual([
      { t: 0, kind: 'print', text: 'one' },
      { t: 20, kind: 'print', text: 'two' },
      { t: 20, kind: 'print', text: '' },
    ]);
    expect(output.cut).toBe(false);
  });

  it('keeps a line of any characters up to its limit, and the start of a longer one', () => {
    for (const each of ['a', 'é', 'ก', '😀']) {
      const line = each.repeat(MAX_TEXT / each.length);
      const output = new RunOutput(() => 0);
      output.print(bytes(`${line}\n`));
      expect(output.events[0]?.text).toBe(line);
      expect(output.cut).toBe(false);
      output.print(bytes(`${line}${line}${line}a\nnext\n`));
      const cut = output.events[1]!.text;
      expect(cut.length).toBeLessThanOrEqual(MAX_TEXT);
      expect(cut.length).toBeGreaterThan(MAX_TEXT - 3);
      expect(cut).toBe(`${line.slice(0, cut.length - 1)}…`);
      expect(cut).not.toMatch(/\p{Surrogate}/u);
      expect(output.events[2]?.text).toBe('next');
      expect(output.cut).toBe(true);
    }
  });

  it('keeps so many characters in all, and lines and the hub’s changes apart', () => {
    const output = new RunOutput(() => 0);
    const line = 'a'.repeat(MAX_TEXT);
    for (let i = 0; i < MAX_ALL_TEXT / MAX_TEXT + 100; i += 1) output.print(bytes(`${line}\n`));
    expect(output.events).toHaveLength(MAX_ALL_TEXT / MAX_TEXT);
    output.print(bytes('short\n'));
    expect(output.events).toHaveLength(MAX_ALL_TEXT / MAX_TEXT);
    expect(output.cut).toBe(true);
    output.hubEvent('light', 'Color.RED');
    expect(output.events.at(-1)).toEqual({ t: 0, kind: 'light', text: 'Color.RED' });
  });

  it('keeps so many of the hub’s changes, and only kinds there are', () => {
    const output = new RunOutput(() => 0);
    output.hubEvent('something else', 'x');
    expect(output.events).toEqual([]);
    for (let i = 0; i <= MAX_PRINTED; i += 1) output.hubEvent('sound', 'beep');
    expect(output.events).toHaveLength(MAX_PRINTED);
    expect(output.cut).toBe(true);
  });

  it('shortens a text to its limit, and never through an emoji', () => {
    expect(shorten('abcdef', 6)).toBe('abcdef');
    expect(shorten('abcdefg', 6)).toBe('abcde…');
    expect(shorten('abcd😀g', 6)).toBe('abcd…');
    expect(shorten('abc😀fg', 6)).toBe('abc😀…');
  });
});
