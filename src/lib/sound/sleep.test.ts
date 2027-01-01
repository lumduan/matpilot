import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QUIET_MS, sleeper, sleepsUnlessPlayed } from './sleep';

/** An AudioContext as far as sleeping goes: its state changes a moment after it is asked to. */
class FakeEngine extends EventTarget {
  state: AudioContextState = 'running';
  asked: string[] = [];
  private to(state: AudioContextState): Promise<void> {
    this.asked.push(state);
    return Promise.resolve().then(() => {
      this.state = state;
      this.dispatchEvent(new Event('statechange'));
    });
  }
  suspend = () => this.to('suspended');
  resume = () => this.to('running');
}

const engineOf = (state: AudioContextState = 'running') => {
  const engine = new FakeEngine();
  engine.state = state;
  return engine;
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('the sound engine sleeps while nothing sounds', () => {
  it('sleeps once it has been quiet for a while, and wakes for the next sound', async () => {
    const engine = engineOf();
    const sleep = sleeper(engine);
    await vi.advanceTimersByTimeAsync(QUIET_MS - 1);
    expect(engine.state).toBe('running');
    sleep.wake();
    await vi.advanceTimersByTimeAsync(QUIET_MS - 1);
    expect(engine.state).toBe('running');
    await vi.advanceTimersByTimeAsync(1);
    expect(engine.state).toBe('suspended');
    expect(sleep.asleep).toBe(true);
    sleep.wake();
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.state).toBe('running');
    expect(sleep.asleep).toBe(false);
  });

  it('never sleeps while the motors sound', async () => {
    const engine = engineOf();
    const sleep = sleeper(engine);
    const first = sleep.hold();
    const second = sleep.hold();
    first();
    first();
    await vi.advanceTimersByTimeAsync(QUIET_MS * 5);
    expect(engine.state).toBe('running');
    second();
    await vi.advanceTimersByTimeAsync(QUIET_MS);
    expect(engine.state).toBe('suspended');
  });

  it('is silent at once out of sight, and goes on only with what still sounds', async () => {
    const engine = engineOf();
    const sleep = sleeper(engine);
    sleep.away();
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.state).toBe('suspended');
    sleep.back();
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.state).toBe('suspended');

    const release = sleep.hold();
    await vi.advanceTimersByTimeAsync(0);
    sleep.away();
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.state).toBe('suspended');
    sleep.back();
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.state).toBe('running');
    release();
  });

  it('wakes when it is asked to in the moment it falls asleep', async () => {
    const engine = engineOf();
    const sleep = sleeper(engine);
    sleep.away();
    // Its state still says 'running': the sound must be heard all the same.
    expect(engine.state).toBe('running');
    sleep.wake();
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.asked).toEqual(['suspended', 'running']);
    expect(engine.state).toBe('running');
  });

  it('is not asleep where the browser has not let it start', () => {
    const sleep = sleeper(engineOf('suspended'));
    vi.advanceTimersByTime(QUIET_MS * 2);
    expect(sleep.asleep).toBe(false);
  });
});

describe("somebody else's engine", () => {
  it('is put to sleep each time it has run a while', async () => {
    const engine = engineOf('suspended');
    sleepsUnlessPlayed(engine);
    await vi.advanceTimersByTimeAsync(QUIET_MS * 2);
    expect(engine.asked).toEqual([]);
    for (let i = 0; i < 2; i += 1) {
      await engine.resume();
      await vi.advanceTimersByTimeAsync(QUIET_MS - 1);
      expect(engine.state).toBe('running');
      await vi.advanceTimersByTimeAsync(1);
      expect(engine.state).toBe('suspended');
    }
  });

  it('is left alone once it is closed', async () => {
    const engine = engineOf();
    sleepsUnlessPlayed(engine);
    engine.state = 'closed';
    engine.dispatchEvent(new Event('statechange'));
    await vi.advanceTimersByTimeAsync(QUIET_MS * 2);
    expect(engine.asked).toEqual([]);
  });
});
