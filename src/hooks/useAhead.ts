'use client';

import { useEffect, useState } from 'react';
import { slowLine } from '@/lib/slow-line';

/**
 * Whether a page may fetch the pages it links to ahead (ADR 0056): once it has what it needs itself
 * (`ready`), and never on a slow line, where each of them takes seconds from this page and megabytes
 * from a child's data plan. A link not fetched ahead works as before, a little later.
 */
export function useAhead(ready: boolean): boolean {
  const [ahead, setAhead] = useState(false);
  useEffect(() => {
    if (!ready || slowLine()) return;
    let live = true;
    queueMicrotask(() => {
      if (live) setAhead(true);
    });
    return () => {
      live = false;
    };
  }, [ready]);
  return ahead;
}
