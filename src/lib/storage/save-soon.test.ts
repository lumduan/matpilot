import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveSoon } from './save-soon';

describe('saving what changes many times in a row', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const made = () => {
    const saved: string[] = [];
    return { saved, soon: new SaveSoon<string>((value) => saved.push(value), 300) };
  };

  it('saves the first change at once', () => {
    const { saved, soon } = made();
    soon.change('a', 'walls off');
    expect(saved).toEqual(['walls off']);
    vi.advanceTimersByTime(1000);
    expect(saved).toEqual(['walls off']);
  });

  it('saves a drag every now and then, and always its end', () => {
    const { saved, soon } = made();
    for (let step = 0; step <= 10; step += 1) {
      soon.change('a', `at ${step}`);
      vi.advanceTimersByTime(100);
    }
    vi.advanceTimersByTime(1000);
    expect(saved).toEqual(['at 0', 'at 2', 'at 5', 'at 8', 'at 10']);
  });

  it('saves what is waiting when the page is left, once', () => {
    const { saved, soon } = made();
    soon.change('a', 'one');
    soon.change('a', 'two');
    soon.change('b', 'other');
    soon.saveNow();
    expect(saved).toEqual(['one', 'other', 'two']);
    vi.advanceTimersByTime(1000);
    soon.saveNow();
    expect(saved).toEqual(['one', 'other', 'two']);
  });

  it('keeps each thing’s changes apart, and forgets one that is deleted', () => {
    const { saved, soon } = made();
    soon.change('a', 'a1');
    soon.change('b', 'b1');
    soon.change('a', 'a2');
    soon.change('b', 'b2');
    soon.forget('a');
    vi.advanceTimersByTime(1000);
    expect(saved).toEqual(['a1', 'b1', 'b2']);
  });
});
