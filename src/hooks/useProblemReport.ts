'use client';

import { useCallback, useEffect, useState } from 'react';
import { collectTestEnvironment } from '@/lib/hwtest/environment';
import { localDate } from '@/lib/hwtest/report';
import { copyText } from '@/lib/hwtest/share';
import { problemDetails } from '@/lib/problem-report';
import { useLocale } from './useLocale';
import { useOffline } from './useOffline';

/** This browser's details for a report about a problem, once the page has read them. */
export function useProblemReport() {
  const { locale } = useLocale();
  const offlineCopy = useOffline().view?.copy?.state === 'ready';
  const [details, setDetails] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    void collectTestEnvironment().then((environment) => {
      if (!current) return;
      setDetails(
        problemDetails({
          host: window.location.host,
          day: localDate(new Date()),
          environment,
          width: window.innerWidth,
          height: window.innerHeight,
          touch: window.matchMedia('(pointer: coarse)').matches,
          language: locale,
          offlineCopy,
          bluetooth: 'bluetooth' in navigator,
          usb: 'serial' in navigator,
        }),
      );
    });
    return () => {
      current = false;
    };
  }, [locale, offlineCopy]);
  const copy = useCallback((text: string) => copyText(text), []);
  return { details, copy };
}
