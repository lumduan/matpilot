'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useContext, useEffect, useRef } from 'react';
import { BuiltLocale } from '@/hooks/builtLocale';
import { useLocale } from '@/hooks/useLocale';
import { addressIn, withoutLocale } from '@/lib/i18n/addresses';
import {
  DEFAULT_LOCALE,
  LOCALE_NAMES,
  LOCALE_SHORT,
  LOCALES,
  type Locale,
} from '@/lib/i18n/locales';
import { LanguageFlag } from './LanguageFlag';

/**
 * The language button at the right end of every page's top bar (ADR 0029, D2): it shows the
 * language, a flag and its letters, and opens the list of languages, each in its own words. A choice is kept in this
 * browser and wins over the automatic one.
 *
 * The words change where they are. On a page built in Thai (`/th/…`, ADR 0048) the other languages
 * are links, to the page's own address in each: the address then says what the page shows, and the
 * way to English is there before the page has started, and for a search engine.
 */
export function LanguageMenu() {
  const { locale, choose, words } = useLocale();
  const built = useContext(BuiltLocale);
  const path = usePathname() ?? '/';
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
  const chosen = (each: Locale) => {
    choose(each);
    if (menu.current) menu.current.open = false;
  };
  return (
    <details className="language-menu" ref={menu} data-testid="language-menu">
      <summary
        className="language-button"
        title={words('lang.label')}
        aria-label={words('lang.button', { name: name === short ? name : `${short}, ${name}` })}
        data-testid="language-button"
      >
        <LanguageFlag locale={locale} />
        <span lang={locale}>{short}</span>
      </summary>
      <div className="language-menu-panel" role="group" aria-label={words('lang.label')}>
        {LOCALES.map((each) =>
          built !== DEFAULT_LOCALE && each !== built ? (
            <Link
              key={each}
              href={addressIn(each, withoutLocale(path))}
              className="language-option"
              lang={each}
              hrefLang={each}
              onClick={() => chosen(each)}
              data-testid={`language-${each}`}
            >
              <LanguageFlag locale={each} />
              {LOCALE_NAMES[each]}
            </Link>
          ) : (
            <button
              key={each}
              type="button"
              className="language-option"
              lang={each}
              aria-pressed={each === locale}
              onClick={() => chosen(each)}
              data-testid={`language-${each}`}
            >
              <LanguageFlag locale={each} />
              {LOCALE_NAMES[each]}
            </button>
          ),
        )}
      </div>
    </details>
  );
}
