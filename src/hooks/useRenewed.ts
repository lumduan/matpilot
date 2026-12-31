'use client';

import { useCallback, useEffect, useState } from 'react';
import { builtFile, isGone, scriptsGone, WORKER_FAILED } from '@/lib/renewed';

/**
 * Whether the site was renewed while this page stood open, which shows when one of the page's own
 * files is no longer there (src/lib/renewed.ts). `later` puts it off until the next such file.
 */
export function useRenewed(): { readonly renewed: boolean; readonly later: () => void } {
  const [renewed, setRenewed] = useState(false);
  useEffect(() => {
    const onError = (event: Event) => {
      const address = builtFile(event.target, window.location.origin);
      if (address) void isGone(address).then((gone) => gone && setRenewed(true));
    };
    const onWorker = () =>
      void scriptsGone(document.scripts, window.location.origin).then(
        (gone) => gone && setRenewed(true),
      );
    window.addEventListener(WORKER_FAILED, onWorker);
    // A file that does not load tells its own element only: caught on the way down to it.
    window.addEventListener('error', onError, true);
    return () => {
      window.removeEventListener(WORKER_FAILED, onWorker);
      window.removeEventListener('error', onError, true);
    };
  }, []);
  return { renewed, later: useCallback(() => setRenewed(false), []) };
}
