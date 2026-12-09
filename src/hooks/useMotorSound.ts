'use client';

import { useEffect, useRef } from 'react';
import { motorSpeeds, USUAL_WHEELS } from '@/lib/sound/motor';
import { startMotorSound, type MotorSound } from '@/lib/sound/player';
import type { SimResult } from '@/lib/sim/runner';
import { useSoundSettings } from './useSoundSettings';

/**
 * The robots' motors heard while a run plays back (src/lib/sound/): each wheel's whine follows
 * how fast it turns at the moment shown, and the moving parts' motors too. Quiet when the run is
 * paused or over, and when the motors' sound is switched off.
 */
export function useMotorSound(
  runs: readonly SimResult[] | null,
  time: number,
  playing: boolean,
): void {
  const [settings] = useSoundSettings();
  const sound = useRef<MotorSound | null>(null);
  const count = runs?.length ?? 0;
  const on = playing && settings.motors && count > 0;

  useEffect(() => {
    if (!on) return;
    const started = startMotorSound(count);
    sound.current = started;
    return () => {
      started?.stop();
      sound.current = null;
    };
  }, [on, count]);

  useEffect(() => {
    const now = sound.current;
    if (!now || !runs) return;
    runs.forEach((run, index) => {
      now.set(index, motorSpeeds(run.frames, time, run.programDrive ?? USUAL_WHEELS));
    });
  }, [runs, time]);
}
