'use client';

import { useEffect, useRef } from 'react';
import { useSoundSettings } from '@/hooks/useSoundSettings';
import { Icon } from './Icon';

/**
 * The top bar's Sounds menu (src/lib/sound/): the small sounds of building a program, Run and a
 * level's result, and the robot's motors while a run plays, each switched on or off for this
 * browser. The loudspeaker is crossed out when both are off.
 */
export function SoundMenu() {
  const [settings, set] = useSoundSettings();
  const menu = useRef<HTMLDetailsElement>(null);
  // Close it when a click lands outside it, as the pages' menu does.
  useEffect(() => {
    const close = (event: PointerEvent) => {
      const element = menu.current;
      if (element?.open && !element.contains(event.target as Node)) element.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const silent = !settings.effects && !settings.motors;
  return (
    <details className="sound-menu" ref={menu} data-testid="sound-menu">
      <summary
        className="sound-button"
        title="Sounds"
        aria-label={silent ? 'Sounds: off' : 'Sounds'}
        data-testid="sound-button"
      >
        <Icon name={silent ? 'muted' : 'sound'} />
      </summary>
      <div className="sound-menu-panel" role="group" aria-label="Sounds">
        <label className="sound-switch">
          <input
            type="checkbox"
            checked={settings.effects}
            onChange={(event) => set('effects', event.target.checked)}
            data-testid="sound-effects"
          />
          <span>
            Block sounds
            <small>Blocks clicking together, dials, Run, and a level’s result</small>
          </span>
        </label>
        <label className="sound-switch">
          <input
            type="checkbox"
            checked={settings.motors}
            onChange={(event) => set('motors', event.target.checked)}
            data-testid="sound-motors"
          />
          <span>
            Motor sounds
            <small>The robot’s motors while a run plays, faster sounds higher</small>
          </span>
        </label>
      </div>
    </details>
  );
}

/**
 * The motors' sound, on or off, beside a run's playback: the same switch as the Sounds menu's.
 */
export function MotorSoundToggle({ className = 'button' }: { className?: string }) {
  const [settings, set] = useSoundSettings();
  return (
    <button
      type="button"
      className={className}
      aria-pressed={settings.motors}
      onClick={() => set('motors', !settings.motors)}
      title={
        settings.motors
          ? 'The robot’s motors are heard as the run plays. Press to mute them.'
          : 'The robot’s motors are muted. Press to hear them as the run plays.'
      }
      data-testid="motor-sound"
    >
      <Icon name={settings.motors ? 'sound' : 'muted'} /> Motor sound
    </button>
  );
}
