import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_CONNECTION_SNAPSHOT, type ConnectionSnapshot } from './hub-connection';
import { HUB_RUN_AGAIN_AFTER_MS, RunGuard, programActive } from './run-guard';

type ProgramState = ConnectionSnapshot['program'];

/** A hub whose snapshot the test sets; the page's one Run/Stop button, and a program to start. */
function setup() {
  let snapshot: ConnectionSnapshot = INITIAL_CONNECTION_SNAPSHOT;
  const listeners = new Set<(next: ConnectionSnapshot) => void>();
  const hub = {
    getSnapshot: () => snapshot,
    subscribe: (listener: (next: ConnectionSnapshot) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const set = (phase: ProgramState['phase'], userProgramRunning: boolean) => {
    const program: ProgramState = phase === 'uploading' ? { phase, sent: 0, total: 40 } : { phase };
    snapshot = {
      ...snapshot,
      program,
      flags: { ...snapshot.flags, programRunning: userProgramRunning, userProgramRunning },
    };
    for (const listener of listeners) listener(snapshot);
  };
  const guard = new RunGuard(hub);
  const unwatch = guard.watch();
  /** The hub takes this long to end a program after STOP. */
  const answerMs = { stop: 200 };
  const pressed: string[] = [];
  // The page's button: Stop while a program is active, else Run, off while the guard waits.
  const press = () => {
    if (programActive(snapshot)) {
      pressed.push('stop');
      guard.stopPressed();
      set('stopping', true);
      setTimeout(() => set('idle', false), answerMs.stop);
    } else if (!guard.mayStart()) {
      pressed.push('nothing');
    } else {
      pressed.push('run');
      set('running', true);
    }
  };
  return { guard, set, press, pressed, unwatch, answerMs, watchers: () => listeners.size };
}

describe('RunGuard', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('lets a program start when none has run', () => {
    const { guard, press, pressed } = setup();
    expect(guard.waiting()).toBe(false);
    press();
    expect(pressed).toEqual(['run']);
  });

  it('a second press of Stop starts nothing, however late the hub answers', () => {
    for (const stop of [5, 200, 900, 3000]) {
      const { press, pressed, answerMs } = setup();
      answerMs.stop = stop;
      press();
      press();
      vi.advanceTimersByTime(stop); // the hub has stopped: the button is Run now
      vi.advanceTimersByTime(HUB_RUN_AGAIN_AFTER_MS - 1);
      press();
      expect(pressed).toEqual(['run', 'stop', 'nothing']);
      vi.advanceTimersByTime(HUB_RUN_AGAIN_AFTER_MS);
      press();
      expect(pressed.at(-1)).toBe('run');
    }
  });

  it('pressing on and on starts nothing, until the presses have stopped for the whole wait', () => {
    for (const every of [50, 150, 250, 400, HUB_RUN_AGAIN_AFTER_MS - 1]) {
      const { press, pressed } = setup();
      press();
      for (let ms = 0; ms < 10_000; ms += every) {
        press();
        vi.advanceTimersByTime(every);
      }
      expect(pressed.filter((what) => what === 'run')).toHaveLength(1);
      expect(pressed.at(-1)).toBe('nothing');
      vi.advanceTimersByTime(HUB_RUN_AGAIN_AFTER_MS);
      press();
      expect(pressed.at(-1)).toBe('run');
    }
  });

  it('a press meant for Stop, just after the program ended by itself, starts nothing', () => {
    const { set, press, pressed } = setup();
    set('running', true);
    set('idle', false);
    press();
    expect(pressed).toEqual(['nothing']);
  });

  it('waits after an upload or a failed start too: the button was Stop until then', () => {
    for (const phase of ['uploading', 'starting'] as const) {
      const { guard, set } = setup();
      set(phase, false);
      expect(guard.waiting()).toBe(false);
      set('idle', false);
      expect(guard.waiting()).toBe(true);
    }
  });

  it('does not wait while a program is sent, started and running', () => {
    const { guard, set } = setup();
    set('uploading', false);
    set('starting', false);
    set('starting', true);
    set('running', true);
    set('running', true);
    expect(guard.waiting()).toBe(false);
  });

  it('tells the page when the wait begins and when it is over', () => {
    const { guard } = setup();
    const seen: boolean[] = [];
    guard.subscribe(() => seen.push(guard.waiting()));
    guard.stopPressed();
    vi.advanceTimersByTime(HUB_RUN_AGAIN_AFTER_MS);
    expect(seen).toEqual([true, false]);
  });

  it('lets go of the hub and of its timer when the page does', () => {
    const { guard, unwatch, watchers } = setup();
    guard.stopPressed();
    unwatch();
    expect(watchers()).toBe(0);
    expect(guard.waiting()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
