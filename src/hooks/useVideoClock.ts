'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { lastChange, nextChange } from '@/lib/video-programs/calendar';

/**
 * The last change of the calendar when the site was built (next.config.ts). The built pages show
 * what was out then, and a page starts from it, so nothing jumps and React finds what it expects.
 */
const BUILT = Number(process.env.VIDEO_CLOCK ?? 0);

/** When this page's scripts started, for a clock that starts at another time. */
const STARTED = Date.now();

/** A timer is set again at least this often: a computer that slept, or whose clock was put right. */
const LONGEST_WAIT = 60 * 60 * 1000;

/** A clock for useSyncExternalStore: this device's, or one that started at `from`. */
function clock(from: number | null) {
  const ahead = from === null ? 0 : from - STARTED;
  const now = () => Date.now() + ahead;
  return {
    read: () => (from === null ? Math.max(lastChange(now()), BUILT) : lastChange(now())),
    subscribe: (changed: () => void) => {
      let timer: number | undefined;
      const wait = () => {
        window.clearTimeout(timer);
        const next = nextChange(now());
        if (next !== null) timer = window.setTimeout(look, Math.min(next - now(), LONGEST_WAIT));
      };
      const look = () => {
        changed();
        wait();
      };
      wait();
      document.addEventListener('visibilitychange', look);
      return () => {
        window.clearTimeout(timer);
        document.removeEventListener('visibilitychange', look);
      };
    },
  };
}

/**
 * The time by which a page shows MatPilot's videos (ADR 0051 D2): the last moment at which one of
 * them changed, by this device's clock, for the `now` of src/lib/video-programs/out.ts. A page left
 * open over an episode's time changes by itself.
 *
 * - A clock that is behind the site's own build is not believed: what was out then is out.
 * - `from` runs the clock from another time, to look at a day beforehand (`/videos?day=…`).
 */
export function useVideoClock(from: number | null = null): number {
  const { read, subscribe } = useMemo(() => clock(from), [from]);
  return useSyncExternalStore(subscribe, read, () => BUILT);
}
