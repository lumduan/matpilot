'use client';

import { useEffect, useRef } from 'react';
import { useColourNames } from '@/hooks/useColourNames';
import { useWords } from '@/hooks/useLocale';
import { useTheme } from '@/hooks/useTheme';
import type { WordKey } from '@/lib/i18n/words';
import { THEME_CHOICES, type ThemeChoice } from '@/lib/theme/theme';
import { Icon, type IconName } from './Icon';

const PICTURES: Readonly<Record<ThemeChoice, IconName>> = {
  auto: 'halfCircle',
  light: 'sun',
  dark: 'moon',
};

const NAMES: Readonly<Record<ThemeChoice, WordKey>> = {
  auto: 'theme.auto',
  light: 'theme.light',
  dark: 'theme.dark',
};

/**
 * The top bar's light or dark menu (src/lib/theme/), beside the Sounds menu on every page: Auto,
 * as the device is set (the default), Light or Dark, kept in this browser. The button shows the
 * choice's picture. Under them is "Colours' names" (ADR 0052), for somebody who cannot tell some
 * colours apart: it is about how the page looks, too, and so has no button of its own.
 */
export function ThemeMenu() {
  const { choice, choose } = useTheme();
  const [names, setNames] = useColourNames();
  const words = useWords();
  const menu = useRef<HTMLDetailsElement>(null);
  // Close it when a click lands outside it, as the other menus of the bar do.
  useEffect(() => {
    const close = (event: PointerEvent) => {
      const element = menu.current;
      if (element?.open && !element.contains(event.target as Node)) element.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  return (
    <details className="theme-menu" ref={menu} data-testid="theme-menu">
      <summary
        className="theme-button"
        title={words('theme.title')}
        aria-label={words('theme.button', { name: words(NAMES[choice]) })}
        data-testid="theme-button"
      >
        <Icon name={PICTURES[choice]} />
      </summary>
      <div className="theme-menu-panel" role="group" aria-label={words('theme.title')}>
        {THEME_CHOICES.map((each) => (
          <button
            key={each}
            type="button"
            className="theme-option"
            aria-pressed={each === choice}
            onClick={() => {
              choose(each);
              if (menu.current) menu.current.open = false;
            }}
            data-testid={`theme-${each}`}
          >
            <Icon name={PICTURES[each]} />
            <span>
              {words(NAMES[each])}
              {each === 'auto' && <small>{words('theme.autoHint')}</small>}
            </span>
          </button>
        ))}
        <label className="sound-switch theme-colour-names">
          <input
            type="checkbox"
            checked={names}
            onChange={(event) => setNames(event.target.checked)}
            data-testid="theme-colour-names"
          />
          <span>
            {words('theme.colourNames')}
            <small>{words('theme.colourNamesHint')}</small>
          </span>
        </label>
      </div>
    </details>
  );
}
