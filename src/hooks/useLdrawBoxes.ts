'use client';

import { phrase, type Phrase } from '@/lib/i18n/phrase';
import { useEffect, useState } from 'react';
import { BOX_TABLE_URL, readBoxTable, type BoxTable } from '@/lib/ldraw/parts';

/**
 * The LDraw parts' sizes (ADR 0017), loaded from this site the first time a LEGO model is opened
 * and kept for the rest of the visit: about 800 kB, so only the Robots page's model dialog loads it.
 */

export type BoxTableState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly table: BoxTable }
  | { readonly status: 'error'; readonly said: Phrase };

let loaded: Promise<BoxTable> | null = null;

/** The parts' sizes, fetched once per visit (also for a run with moving parts, ADR 0020 13c). */
export function loadBoxTable(): Promise<BoxTable> {
  loaded ??= fetch(BOX_TABLE_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<unknown>;
    })
    .then((data) => {
      const table = readBoxTable(data);
      if (!table) throw new Error('not a size table');
      return table;
    })
    .catch((error: unknown) => {
      loaded = null; // try again next time
      throw error;
    });
  return loaded;
}

/** The parts' sizes on the page, loading or loaded; never asked for while `wanted` is false. */
export function useLdrawBoxes(wanted = true): BoxTableState {
  const [state, setState] = useState<BoxTableState>({ status: 'loading' });
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    loadBoxTable().then(
      (table) => live && setState({ status: 'ready', table }),
      (error: unknown) =>
        live &&
        setState({
          status: 'error',
          said: phrase('model.error.sizes', {
            why: error instanceof Error ? error.message : 'unknown error',
          }),
        }),
    );
    return () => {
      live = false;
    };
  }, [wanted]);
  return state;
}
