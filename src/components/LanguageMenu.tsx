'use client';

import { useEffect, useRef } from 'react';
import { useLocale } from '@/hooks/useLocale';
import { LOCALE_NAMES, LOCALE_SHORT, LOCALES } from '@/lib/i18n/locales';
import { Icon } from './Icon';

/**
 * The language button at the right end of every page's top bar (ADR 0029, D2): it shows the
 * language and opens the list of languages, each in its own words. A choice is kept in this
 * browser and wins over the automatic one.
 */
export function LanguageMenu() {
  const { locale, choose, words } = useLocale();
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
  // The name holds the letters on the button ("EN"), so that a person who speaks to the computer
  // can press it by the words they see.
  const name = LOCALE_NAMES[locale];
  const short = LOCALE_SHORT[locale];
  return (
    <details className="language-menu" ref={menu} data-testid="language-menu">
      <summary
        className="language-button"
        title={words('lang.label')}
        aria-label={words('lang.button', { name: name === short ? name : `${short}, ${name}` })}
        data-testid="language-button"
      >
        <Icon name="globe" />
        <span lang={locale}>{short}</span>
      </summary>
      <div className="language-menu-panel" role="group" aria-label={words('lang.label')}>
        {LOCALES.map((each) => (
          <button
            key={each}
            type="button"
            className="language-option"
            lang={each}
            aria-pressed={each === locale}
            onClick={() => {
              choose(each);
              if (menu.current) menu.current.open = false;
            }}
            data-testid={`language-${each}`}
          >
            {LOCALE_NAMES[each]}
          </button>
        ))}
      </div>
    </details>
  );
}
