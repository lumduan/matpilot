'use client';

import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { useLocale } from '@/hooks/useLocale';
import { useMakeLevel } from '@/hooks/useMakeLevel';
import { MAX_OWN_LEVELS } from '@/lib/learn/own-store';

/**
 * Beside Start on the map: make a level at once, or go down to Your levels, which are after all
 * the course's levels and projects (some 170 turns of a mouse's wheel; the maintainer's yes of
 * 2026-12-29).
 */
export function MakeLevelShortcut() {
  const { words } = useLocale();
  const { make, ready, full } = useMakeLevel();
  const [notKept, setNotKept] = useState(false);
  return (
    <>
      <button
        type="button"
        className="button"
        onClick={() => setNotKept(!make())}
        disabled={!ready}
        title={full ? words('own.fullHint', { n: MAX_OWN_LEVELS }) : undefined}
        data-testid="learn-make-level"
      >
        <Icon name="plus" /> {words('own.make')}
      </button>
      <a href="#your-levels" className="learn-go-own" data-testid="learn-go-own">
        {words('own.title')}
      </a>
      {notKept && (
        <p className="notice notice-error" role="status" data-testid="learn-make-note">
          {words('own.notKeptNew')}
        </p>
      )}
    </>
  );
}
