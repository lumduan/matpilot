'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { primeSound } from '@/lib/sound/player';
import {
  DEFAULT_SOUND_SETTINGS,
  setSoundSetting,
  soundSettings,
  subscribeSoundSettings,
  type SoundSettings,
} from '@/lib/sound/settings';

/**
 * The sound switches (src/lib/sound/settings.ts), the same on every page and in every tab, and the
 * page's sound made ready at its first press. The server render and hydration have both on.
 */
export function useSoundSettings(): readonly [
  SoundSettings,
  (which: keyof SoundSettings, on: boolean) => void,
] {
  useEffect(() => primeSound(), []);
  const settings = useSyncExternalStore(
    subscribeSoundSettings,
    soundSettings,
    () => DEFAULT_SOUND_SETTINGS,
  );
  const set = useCallback((which: keyof SoundSettings, on: boolean) => {
    setSoundSetting(which, on);
  }, []);
  return [settings, set] as const;
}
