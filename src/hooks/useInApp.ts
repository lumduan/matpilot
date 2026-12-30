'use client';

import { usePathname } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from 'react';
import {
  addressToOpen,
  inAppHere,
  keptOn,
  plainAddress,
  PUT_AWAY,
  tellsOn,
  wayOut,
  type InApp,
} from '@/lib/compat/in-app';
import {
  canShareFile,
  refusedFiles,
  shareFile,
  type RefusedFile,
  type SharingNavigator,
} from '@/lib/compat/refused-file';
import { withoutLocale } from '@/lib/i18n/addresses';

/** Told once on this device (src/lib/compat/in-app.ts `tellsOn`). */
const TOLD_KEY = 'matpilot.in-app.told.v1';

/** The address this page was opened with, before the page changed it. */
const arrived = typeof window === 'undefined' ? '' : window.location.href;

let app: InApp | null | undefined;
/** The app this page is open in: looked up once, as a page never moves to another app. */
const here = (): InApp | null => (app === undefined ? (app = inAppHere()) : app);
const never = () => () => {};
const nowhere = () => null;

/** The app whose own browser shows this page; null in a browser and in the built page. */
export const useInApp = (): InApp | null => useSyncExternalStore(never, here, nowhere);

let told: string | null | undefined;
const listeners = new Set<() => void>();

function readTold(): string | null {
  if (told === undefined) {
    try {
      told = window.localStorage.getItem(TOLD_KEY);
    } catch {
      told = null;
    }
  }
  return told;
}

function keepTold(value: string): void {
  told = value;
  try {
    window.localStorage.setItem(TOLD_KEY, value);
  } catch {
    // Not kept: it is told again on the next visit. No work is lost.
  }
  for (const listener of [...listeners]) listener();
}

function subscribeTold(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The notice for this page, or null: not inside an app, no such page, or told already. */
export function useInAppNotice(): {
  readonly inApp: InApp;
  readonly kept: 'stars' | 'work';
  readonly putAway: () => void;
} | null {
  // A Thai address is the same page (ADR 0048).
  const path = withoutLocale(usePathname());
  const inApp = useInApp();
  const told = useSyncExternalStore(subscribeTold, readTold, () => PUT_AWAY);
  const shows = inApp !== null && tellsOn(path, told);
  useEffect(() => {
    if (shows && told === null) keepTold(path);
  }, [shows, told, path]);
  const putAway = useCallback(() => keepTold(PUT_AWAY), []);
  const kept = keptOn(path);
  return shows && kept ? { inApp, kept, putAway } : null;
}

/** How long a link out may take before the page, still in the window, shows the app's own menu. */
const STILL_HERE_MS = 2000;

/**
 * The way from this app to the phone's browser: a link where the app or Android has one, and the
 * app's own menu where it has none, or where the link was pressed and the page is still here.
 */
export function useWayOut(inApp: InApp): {
  readonly kind: 'link' | 'menu';
  readonly href: string | undefined;
  /** Goes on the link: the address as it is when it is pressed. */
  readonly press: (event: MouseEvent<HTMLAnchorElement>) => void;
  /** The page's address, to copy. */
  readonly address: string;
} {
  const [stayed, setStayed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const address = addressToOpen(window.location.href, arrived);
  const way = wayOut(inApp, address);
  const press = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      const now = wayOut(inApp, addressToOpen(window.location.href, arrived));
      if (now.kind === 'link') event.currentTarget.href = now.href;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (document.visibilityState === 'visible') setStayed(true);
      }, STILL_HERE_MS);
    },
    [inApp],
  );
  return {
    kind: stayed ? 'menu' : way.kind,
    href: way.kind === 'link' ? way.href : undefined,
    press,
    address: plainAddress(address),
  };
}

const NO_FILE = () => null;

/** The file this app cannot save, while the window about it is open. */
export function useRefusedFile(): {
  readonly file: RefusedFile;
  readonly inApp: InApp;
  /** Opens the phone's share sheet with the file; null where the app has none. */
  readonly share: (() => void) | null;
  readonly shareFailed: boolean;
  readonly close: () => void;
} | null {
  const inApp = useInApp();
  const file = useSyncExternalStore(
    (listener) => refusedFiles.subscribe(listener),
    () => refusedFiles.now,
    NO_FILE,
  );
  const [failed, setFailed] = useState<RefusedFile | null>(null);
  const share = useCallback(() => {
    if (!file) return;
    void shareFile(file, navigator as SharingNavigator).then((ok) => setFailed(ok ? null : file));
  }, [file]);
  if (!file || !inApp) return null;
  return {
    file,
    inApp,
    share: canShareFile(file, navigator as SharingNavigator) ? share : null,
    shareFailed: failed === file,
    close: () => refusedFiles.close(),
  };
}
