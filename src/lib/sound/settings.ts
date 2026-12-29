/**
 * Whether MatPilot makes sounds, kept in this browser: the small sounds of building a program
 * (a block clicking into place, a dial's clicks, a choice made, Run, a flag reached as a run
 * plays, a pass or a try again; and the home page's cards under the mouse) and
 * the robot's motors while a run plays. Each is on until switched off (the maintainer's ask of
 * 2026-12-09: sounds that make the blocks and the robot feel real, the motors' able to be muted).
 *
 * The switches are read when a sound is about to play, so they hold everywhere at once: the top
 * bar's Sounds menu and the motor switch beside a run both write them here. Storage that cannot be
 * read (a private window, blocked site data) leaves both on for this page.
 */

export interface SoundSettings {
  /** The sounds of building a program, Run, a flag reached, and a level's pass or try again. */
  readonly effects: boolean;
  /** The robot's motors while a run plays back. */
  readonly motors: boolean;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = { effects: true, motors: true };

/** Where the switches are kept: "off" for each sound switched off. */
export const SOUND_KEYS = {
  effects: 'matpilot.sound.effects.v1',
  motors: 'matpilot.sound.motors.v1',
} as const satisfies Record<keyof SoundSettings, string>;

/** A stored switch: anything but "off" is on, so a value from a later version never mutes. */
export function storedSwitch(value: string | null): boolean {
  return value !== 'off';
}

const listeners = new Set<() => void>();
/** This page's own choices, so a switch still works where storage is blocked. */
const memory = new Map<string, boolean>();
let snapshot: SoundSettings | null = null;

function read(key: string): boolean {
  const own = memory.get(key);
  if (own !== undefined) return own;
  try {
    return storedSwitch(window.localStorage.getItem(key));
  } catch {
    return true;
  }
}

/** The switches now: the same object until one changes (React's useSyncExternalStore needs it). */
export function soundSettings(): SoundSettings {
  if (typeof window === 'undefined') return DEFAULT_SOUND_SETTINGS;
  const next = { effects: read(SOUND_KEYS.effects), motors: read(SOUND_KEYS.motors) };
  if (!snapshot || snapshot.effects !== next.effects || snapshot.motors !== next.motors) {
    snapshot = next;
  }
  return snapshot;
}

export function setSoundSetting(which: keyof SoundSettings, on: boolean): void {
  const key = SOUND_KEYS[which];
  memory.set(key, on);
  try {
    if (on) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, 'off');
  } catch {
    // Not remembered; the switch still holds on this page.
  }
  for (const listener of [...listeners]) listener();
}

/** Hears every change of a switch, this page's or another tab's. */
export function subscribeSoundSettings(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || Object.values<string>(SOUND_KEYS).includes(event.key)) {
      for (const key of Object.values(SOUND_KEYS)) memory.delete(key);
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
