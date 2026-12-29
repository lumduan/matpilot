'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { refuse, type Refusal } from '@/lib/blocks/program-file';
import type { OwnLevel } from '@/lib/learn/own-level';
import type { Said } from '@/lib/learn/said';
import { levelLink, packLevel, sharedLevelPart, unpackLevel } from '@/lib/share/level-link';
import { packProgram, shareLink, sharedPart, unpackProgram } from '@/lib/share/link';
import { SHARE_QR_MAX_VERSION } from '@/lib/share/part';
import { qrCode, type QrCode } from '@/lib/share/qr';
import { canSend, send } from '@/lib/share/send';

/** A link and its QR code (`null`: too big for one), or why there is no link. */
export type ShareState =
  | { readonly kind: 'making' }
  | { readonly kind: 'ready'; readonly link: string; readonly code: QrCode | null }
  | { readonly kind: 'refused'; readonly refusal: Refusal };

type MadeLink = { readonly ok: true; readonly link: string } | Refusal;

/** Makes a link (ADR 0042) with `make`, once for each `make` it is given. */
function useMadeLink(make: () => Promise<MadeLink>): ShareState {
  const [state, setState] = useState<ShareState>({ kind: 'making' });
  useEffect(() => {
    let live = true;
    void make().then((made) => {
      if (!live) return;
      setState(
        made.ok
          ? { kind: 'ready', link: made.link, code: qrCode(made.link, SHARE_QR_MAX_VERSION) }
          : { kind: 'refused', refusal: made },
      );
    });
    return () => {
      live = false;
    };
  }, [make]);
  return state;
}

/**
 * Makes the link to a program from its file's text. The link opens the page it is made on: this
 * site, wherever it is served from.
 */
export function useShareLink(fileText: () => string): ShareState {
  return useMadeLink(
    useCallback(async () => {
      const made = await packProgram(fileText());
      if (!made.ok) return made;
      const { origin, pathname } = window.location;
      return { ok: true, link: shareLink(`${origin}${pathname}`, made.packed) };
    }, [fileText]),
  );
}

/** Makes the link to a level someone made here: it opens the page that plays made levels. */
export function useLevelLink(level: OwnLevel): ShareState {
  return useMadeLink(
    useCallback(async () => {
      const made = await packLevel(level);
      if (made.ok) {
        return { ok: true, link: levelLink(`${window.location.origin}/learn/play`, made.packed) };
      }
      return refuse({
        key: made.why === 'no-streams' ? 'share.level.oldBrowserMake' : 'share.level.tooBigLink',
      });
    }, [level]),
  );
}

/**
 * The device's own share sheet for a link (src/lib/share/send.ts), or `null` where the browser has
 * none. `refused`: the last press did not open it.
 */
export function useSend(
  title: string,
  url: string | null,
): { readonly send: () => void; readonly refused: boolean } | null {
  const [refused, setRefused] = useState(false);
  const press = useCallback(() => {
    if (url === null) return;
    // In the press itself: the browser opens the sheet for nothing else.
    void send(navigator, { title, url }).then((how) => setRefused(how === 'refused'));
  }, [title, url]);
  if (url === null || !canSend(navigator, { title, url })) return null;
  return { send: press, refused };
}

/** Hears that this page took what was shared out of its address: no event says so. */
const addressListeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  // A link pasted into the address of a page already open changes only its `#…`: no new page.
  window.addEventListener('hashchange', listener);
  addressListeners.add(listener);
  return () => {
    window.removeEventListener('hashchange', listener);
    addressListeners.delete(listener);
  };
}

/** What a page's address can bring: how it is found there, and how it is read. */
interface SharedKind<T extends { readonly ok: true }> {
  readonly find: (hash: string) => string | null;
  readonly read: (part: string) => Promise<T | Refusal>;
}

/** The address without what was shared, so that a reload does not open it again. */
function clearAddress(find: (hash: string) => string | null): void {
  if (find(window.location.hash) === null) return;
  // `null`, not the page's own state: Next.js then takes the address on as its own.
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  for (const listener of [...addressListeners]) listener();
}

export interface Shared<T> {
  /** What came: offered until the page opens it or puts it away. */
  readonly offered: T | null;
  /** It is there, and still being read. */
  readonly reading: boolean;
  readonly refused: Said | null;
  /** It was opened, or put away. */
  readonly done: () => void;
  /** It could not be opened after all. */
  readonly refuse: (said: Said) => void;
  /** Puts the refusal away. */
  readonly dismiss: () => void;
}

/**
 * What came with the page's address (ADR 0042): offered until the page opens it or puts it away, or
 * refused, in words. Reading it changes nothing and never runs it.
 */
function useShared<T extends { readonly ok: true }>(kind: SharedKind<T>): Shared<T> {
  const part = useSyncExternalStore(
    subscribe,
    () => kind.find(window.location.hash),
    () => null,
  );
  const [read, setRead] = useState<{ part: string; found: T | Refusal } | null>(null);
  const [refused, setRefused] = useState<Said | null>(null);
  const refuseIt = useCallback(
    (said: Said) => {
      setRefused(said);
      clearAddress(kind.find);
    },
    [kind],
  );
  useEffect(() => {
    if (part === null) return;
    let live = true;
    void kind.read(part).then((found) => {
      if (!live) return;
      setRead({ part, found });
      if (found.ok) setRefused(null);
      else refuseIt(found.said);
    });
    return () => {
      live = false;
    };
  }, [part, kind, refuseIt]);
  const done = useCallback(() => {
    setRead(null);
    clearAddress(kind.find);
  }, [kind]);
  const dismiss = useCallback(() => setRefused(null), []);
  const here = read && read.part === part ? read.found : null;
  return {
    offered: here?.ok ? here : null,
    reading: part !== null && here === null,
    refused,
    done,
    refuse: refuseIt,
    dismiss,
  };
}

export interface SharedOffer {
  readonly ok: true;
  readonly name: string;
  /** A program file, for the editor to open with a file's checks. */
  readonly text: string;
}

const PROGRAM: SharedKind<SharedOffer> = { find: sharedPart, read: unpackProgram };
const LEVEL: SharedKind<{ readonly ok: true; readonly level: OwnLevel }> = {
  find: sharedLevelPart,
  read: unpackLevel,
};

/** The program that came with the page's address. */
export const useSharedProgram = () => useShared(PROGRAM);

/** The level someone made that came with the page's address, checked as a file's is. */
export const useSharedLevel = () => useShared(LEVEL);
