'use client';

/**
 * Sharing a level someone made (ADR 0042, amended). Apart from useShare.ts, which the Blocks page
 * loads: a made level's file and its checks are 29 KB that page has no use for
 * (src/app/page-imports.test.ts).
 */
import { useCallback } from 'react';
import { useMadeLink, useShared, type ShareState, type SharedKind } from '@/hooks/useShare';
import { refuse } from '@/lib/blocks/program-file';
import type { OwnLevel } from '@/lib/learn/own-level';
import { levelLink, packLevel, sharedLevelPart, unpackLevel } from '@/lib/share/level-link';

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

const LEVEL: SharedKind<{ readonly ok: true; readonly level: OwnLevel }> = {
  find: sharedLevelPart,
  read: unpackLevel,
};

/** The level someone made that came with the page's address, checked as a file's is. */
export const useSharedLevel = () => useShared(LEVEL);
