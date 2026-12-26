'use client';

import { useEffect, useState } from 'react';
import type { StoppedBlock, StoppedProgram } from '@/lib/blocks/headless';
import { useBlockLanguage } from './useBlockLanguage';

export type { StoppedBlock, StoppedProgram };

/**
 * The block a run stopped at (src/lib/blocks/headless.ts `stoppedBlock`, with Blockly, loaded here
 * only for a run that stopped with an error), in the language the blocks speak; `null` until it is
 * found, or when no block can be named. Give it the same object for the same run.
 */
export function useStoppedBlock(stopped: StoppedProgram | null): StoppedBlock | null {
  const { blockLocale } = useBlockLanguage();
  const [found, setFound] = useState<{
    readonly of: StoppedProgram;
    readonly block: StoppedBlock | null;
  } | null>(null);
  useEffect(() => {
    if (!stopped || stopped.trace.length === 0) return;
    let live = true;
    Promise.all([import('@/lib/blocks/headless'), import('@/lib/blocks/register')])
      .then(async ([{ stoppedBlock }, { applyBlockLanguage, loadBlockLanguage }]) => {
        applyBlockLanguage(await loadBlockLanguage(blockLocale));
        return stoppedBlock(stopped);
      })
      .catch((error: unknown) => {
        console.warn('The block the program stopped at could not be found.', error);
        return null;
      })
      .then((block) => {
        if (live) setFound({ of: stopped, block });
      });
    return () => {
      live = false;
    };
  }, [stopped, blockLocale]);
  return stopped && found?.of === stopped ? found.block : null;
}
