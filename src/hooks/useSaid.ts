'use client';

import { useMemo } from 'react';
import { say, type Namer, type Said } from '@/lib/learn/said';
import { useLocale } from './useLocale';

/**
 * Says a sentence of the words' tables (`Said`, src/lib/learn/said.ts) in the language shown
 * (ADR 0029). Names given by a person (a robot's, a mat's, a zone's) are kept as they are.
 */
export function useSaid(): (said: Said) => string {
  const { locale } = useLocale();
  return useMemo(() => {
    const namer: Namer = { locale, label: (english) => english, version: (_, english) => english };
    return (said: Said) => say(said, namer);
  }, [locale]);
}
