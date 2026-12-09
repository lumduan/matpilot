import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SOUND_KEYS,
  setSoundSetting,
  soundSettings,
  storedSwitch,
  subscribeSoundSettings,
} from './settings';

/** A pretend window: its storage, and its "storage" events. */
function fakeWindow() {
  const stored = new Map<string, string>();
  const listeners = new Set<(event: { key: string | null }) => void>();
  const localStorage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  };
  return {
    stored,
    localStorage,
    addEventListener: (_kind: string, listener: (event: { key: string | null }) => void) =>
      listeners.add(listener),
    removeEventListener: (_kind: string, listener: (event: { key: string | null }) => void) =>
      listeners.delete(listener),
    /** Another tab changed `key`. */
    storageEvent: (key: string | null) => {
      for (const listener of [...listeners]) listener({ key });
    },
  };
}

let page: ReturnType<typeof fakeWindow>;

beforeEach(() => {
  page = fakeWindow();
  vi.stubGlobal('window', page);
  // Forget the choices of the test before: as when another tab clears the site's storage.
  const stop = subscribeSoundSettings(() => undefined);
  page.storageEvent(null);
  stop();
});

describe('the sound switches', () => {
  it('are on until switched off, whatever else is stored', () => {
    expect(storedSwitch(null)).toBe(true);
    expect(storedSwitch('off')).toBe(false);
    expect(storedSwitch('on')).toBe(true);
    expect(storedSwitch('quiet')).toBe(true);
    expect(soundSettings()).toEqual({ effects: true, motors: true });
  });

  it('remember each switch on its own, and tell whoever listens', () => {
    const heard = vi.fn();
    const stop = subscribeSoundSettings(heard);
    setSoundSetting('motors', false);
    expect(soundSettings()).toEqual({ effects: true, motors: false });
    expect(page.stored.get(SOUND_KEYS.motors)).toBe('off');
    expect(page.stored.has(SOUND_KEYS.effects)).toBe(false);
    expect(heard).toHaveBeenCalledTimes(1);
    setSoundSetting('motors', true);
    expect(page.stored.has(SOUND_KEYS.motors)).toBe(false);
    stop();
    setSoundSetting('effects', false);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('read a switch another visit left off', () => {
    page.stored.set(SOUND_KEYS.effects, 'off');
    expect(soundSettings()).toEqual({ effects: false, motors: true });
  });

  it('give the same object until a switch changes', () => {
    const first = soundSettings();
    expect(soundSettings()).toBe(first);
    setSoundSetting('effects', false);
    expect(soundSettings()).not.toBe(first);
    expect(soundSettings()).toEqual({ effects: false, motors: true });
  });

  it('still switch, and stay on, where storage is blocked', () => {
    page.localStorage.setItem = () => {
      throw new Error('blocked');
    };
    page.localStorage.getItem = () => {
      throw new Error('blocked');
    };
    expect(soundSettings().effects).toBe(true);
    setSoundSetting('effects', false);
    expect(soundSettings().effects).toBe(false);
  });

  it('follow another tab’s change of a sound switch, and only of one', () => {
    const heard = vi.fn();
    const stop = subscribeSoundSettings(heard);
    page.stored.set(SOUND_KEYS.effects, 'off');
    page.storageEvent(SOUND_KEYS.effects);
    page.storageEvent('something.else');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(soundSettings().effects).toBe(false);
    stop();
  });
});
