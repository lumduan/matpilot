'use client';

import { useEffect, useSyncExternalStore } from 'react';

/** What each key said when this page's scripts first asked: a visit is one opening of the site. */
const before = new Map<string, boolean>();

function seen(key: string): boolean {
  const known = before.get(key);
  if (known !== undefined) return known;
  let answer = false;
  try {
    answer = window.localStorage.getItem(key) !== null;
  } catch {
    // Blocked storage: said again at every visit.
  }
  before.set(key, answer);
  return answer;
}

const never = () => () => {};

/**
 * Whether something that is said once was said here at an earlier visit, kept in this browser under
 * `key`. While `saying` it counts as said from the next visit on. False on the server.
 */
export function useSeenBefore(key: string, saying: boolean): boolean {
  const answer = useSyncExternalStore(
    never,
    () => seen(key),
    () => false,
  );
  useEffect(() => {
    if (!saying) return;
    try {
      window.localStorage.setItem(key, '1');
    } catch {
      // Not remembered: nothing is lost.
    }
  }, [key, saying]);
  return answer;
}
