'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { PrintSet } from '@/lib/paper/sheets';
import { inAppHere } from '@/lib/compat/in-app';

const never = () => () => {};
/** An app's own browser (LINE, Facebook, …) has no printing, or does nothing when asked. */
const canPrintHere = () => typeof window.print === 'function' && !inAppHere();

/**
 * Printing the sheets of MatPilot on paper (ADR 0053), and nothing else of the page: the sheets of
 * the set asked for are put at the end of `<body>` as the browser is about to print, and the rest of
 * the page is not printed while this page is open (globals.css, `body.paper-page`). The browser's own
 * Print prints the set last asked for, or all six sheets.
 */
export function usePaperPrint(): {
  /** The set whose sheets are ready for the printer; "all" for the browser's own Print. */
  readonly printing: PrintSet | 'all' | null;
  readonly print: (set: PrintSet) => void;
  readonly canPrint: boolean;
} {
  const [printing, setPrinting] = useState<PrintSet | 'all' | null>(null);
  const canPrint = useSyncExternalStore(never, canPrintHere, () => true);

  useEffect(() => {
    document.body.classList.add('paper-page');
    // The sheets stay after printing: Safari on an iPad draws them once more after `afterprint`.
    const ready = () => flushSync(() => setPrinting((set) => set ?? 'all'));
    window.addEventListener('beforeprint', ready);
    return () => {
      document.body.classList.remove('paper-page');
      window.removeEventListener('beforeprint', ready);
    };
  }, []);

  const print = useCallback((set: PrintSet) => {
    flushSync(() => setPrinting(set));
    window.print();
  }, []);
  return { printing, print, canPrint };
}
