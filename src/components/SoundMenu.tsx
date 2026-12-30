'use client';

import { useEffect, useRef } from 'react';
import { useWords } from '@/hooks/useLocale';
import { useSoundSettings } from '@/hooks/useSoundSettings';
import { ButtonPicture } from './ButtonPicture';
import { Icon } from './Icon';

/**
 * The top bar's Sounds menu (src/lib/sound/): the small sounds of building a program, Run and a
 * level's result, and the robot's motors while a run plays, each switched on or off for this
 * browser. The loudspeaker is crossed out when both are off.
 */
export function SoundMenu() {
  const [settings, set] = useSoundSettings();
  const words = useWords();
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
        title={words('sound.title')}
        aria-label={silent ? words('sound.off') : words('sound.title')}
        data-testid="sound-button"
      >
        <Icon name={silent ? 'muted' : 'sound'} />
      </summary>
      <div className="sound-menu-panel" role="group" aria-label={words('sound.title')}>
        <label className="sound-switch">
          <input
            type="checkbox"
            checked={settings.effects}
            onChange={(event) => set('effects', event.target.checked)}
            data-testid="sound-effects"
          />
          <span>
            {words('sound.effects')}
            <small>{words('sound.effectsHint')}</small>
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
            {words('sound.motors')}
            <small>{words('sound.motorsHint')}</small>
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
  const words = useWords();
  return (
    <button
      type="button"
      className={className}
      aria-pressed={settings.motors}
      onClick={() => set('motors', !settings.motors)}
      title={settings.motors ? words('sound.motorOn') : words('sound.motorOff')}
      data-testid="motor-sound"
    >
      <ButtonPicture name={settings.motors ? 'sound' : 'muted'} />
      <span className="button-words">{words('sound.motorButton')}</span>
    </button>
  );
}
