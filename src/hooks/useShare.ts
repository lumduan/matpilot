'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Refusal } from '@/lib/blocks/program-file';
import type { Said } from '@/lib/learn/said';
import {
  SHARE_QR_MAX_VERSION,
  packProgram,
  shareLink,
  sharedPart,
  unpackProgram,
  type SharedProgram,
} from '@/lib/share/link';
import { qrCode, type QrCode } from '@/lib/share/qr';

/** A program's link and its QR code (`null`: too big for one), or why there is no link. */
export type ShareState =
  | { readonly kind: 'making' }
  | { readonly kind: 'ready'; readonly link: string; readonly code: QrCode | null }
  | { readonly kind: 'refused'; readonly refusal: Refusal };

/**
 * Makes the link to a program (ADR 0042) from its file's text. The link opens the page it is made
 * on: this site, wherever it is served from.
 */
export function useShareLink(fileText: () => string): ShareState {
  const [state, setState] = useState<ShareState>({ kind: 'making' });
  useEffect(() => {
    let live = true;
    void packProgram(fileText()).then((made) => {
      if (!live) return;
      if (!made.ok) {
        setState({ kind: 'refused', refusal: made });
        return;
      }
      const { origin, pathname } = window.location;
      const link = shareLink(`${origin}${pathname}`, made.packed);
      setState({ kind: 'ready', link, code: qrCode(link, SHARE_QR_MAX_VERSION) });
    });
    return () => {
      live = false;
    };
  }, [fileText]);
  return state;
}

/** Hears that this page took the shared program out of its address: no event says so. */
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

const readPart = () => sharedPart(window.location.hash);

/** The address without the shared program, so that a reload does not open it again. */
function clearAddress(): void {
  if (readPart() === null) return;
  // `null`, not the page's own state: Next.js then takes the address on as its own.
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  for (const listener of [...addressListeners]) listener();
}

export interface SharedOffer {
  readonly name: string;
  /** A program file, for the editor to open with a file's checks. */
  readonly text: string;
}

/**
 * The program that came with the page's address (ADR 0042): offered until the page opens it or
 * puts it away, or refused, in words. Reading it changes nothing and never runs it.
 */
export function useSharedProgram(): {
  readonly offered: SharedOffer | null;
  readonly refused: Said | null;
  /** It was opened, or put away. */
  readonly done: () => void;
  /** It could not be opened after all. */
  readonly refuse: (said: Said) => void;
  /** Puts the refusal away. */
  readonly dismiss: () => void;
} {
  const part = useSyncExternalStore(subscribe, readPart, () => null);
  const [read, setRead] = useState<{ part: string; program: SharedProgram } | null>(null);
  const [refused, setRefused] = useState<Said | null>(null);
  const refuse = useCallback((said: Said) => {
    setRefused(said);
    clearAddress();
  }, []);
  useEffect(() => {
    if (part === null) return;
    let live = true;
    void unpackProgram(part).then((program) => {
      if (!live) return;
      setRead({ part, program });
      if (program.ok) setRefused(null);
      else refuse(program.said);
    });
    return () => {
      live = false;
    };
  }, [part, refuse]);
  const done = useCallback(() => {
    setRead(null);
    clearAddress();
  }, []);
  const dismiss = useCallback(() => setRefused(null), []);
  return {
    offered: read && read.part === part && read.program.ok ? read.program : null,
    refused,
    done,
    refuse,
    dismiss,
  };
}
