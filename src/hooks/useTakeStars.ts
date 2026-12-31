'use client';

/**
 * A learner's stars to another device and from one (ADR 0031, amendment of 2026-12-31): the link
 * and its code, and what a page opened with one does with it. Nothing goes to a server: the stars
 * stand in the address.
 */
import { useCallback, useMemo } from 'react';
import { useMadeLink, useShared, type ShareState, type SharedKind } from '@/hooks/useShare';
import type { Face } from '@/lib/learn/faces';
import { newLearnerId, progressKey } from '@/lib/learn/learners';
import type { Progress } from '@/lib/learn/progress';
import type { Said } from '@/lib/learn/said';
import {
  takeStars,
  whoseStars,
  type CameStars,
  type StarsTaken,
  type WhoseStars,
} from '@/lib/learn/stars-here';
import {
  packStars,
  progressOfStars,
  sharedStarsPart,
  starsLink,
  unpackStars,
  type TakenStars,
} from '@/lib/share/stars-link';
import { keepText } from '@/lib/storage/keep';
import { progressChanged, storedProgress } from './storedProgress';
import { keepLearners, storedLearners, useLearners } from './useLearners';

/** The link to a learner's stars, and its code: it opens the Learn page of this site. */
export function useStarsLink(face: Face, progress: Progress): ShareState {
  return useMadeLink(
    useCallback(
      async () => ({
        ok: true as const,
        link: starsLink(`${window.location.origin}/learn`, packStars(face, progress)),
      }),
      [face, progress],
    ),
  );
}

type Read = { readonly ok: true } & TakenStars;

const STARS: SharedKind<Read> = {
  find: sharedStarsPart,
  read: async (part) => unpackStars(part),
};

export interface SharedStarsHere {
  /** The stars that came with the page's address, until they are kept or put away. */
  readonly came: { readonly stars: TakenStars; readonly whose: WhoseStars } | null;
  readonly refused: Said | null;
  /** Gives them to a learner here, by id, or to a new one (`null`); `null` when nothing was kept. */
  readonly keep: (learner: string | null) => StarsTaken | null;
  /** Not now, or the refusal was read. */
  readonly putAway: () => void;
}

/** The stars that came with the page's address, checked, and whose they may be on this device. */
export function useSharedStars(): SharedStarsHere {
  const shared = useShared(STARS);
  const learners = useLearners();
  const { offered, done, dismiss } = shared;
  const { loaded, list, current } = learners;
  const came = useMemo(() => {
    if (!offered || !loaded) return null;
    return {
      stars: offered,
      whose: whoseStars({ list, current: current.id }, storedProgress, cameStars(offered)),
    };
  }, [offered, loaded, list, current.id]);
  const keep = useCallback(
    (learner: string | null) => {
      if (!offered) return null;
      // As they are now, in every tab, not as they were when the page asked.
      const here = storedLearners();
      const taken = takeStars(
        here,
        storedProgress,
        cameStars(offered),
        learner === null
          ? { newLearner: newLearnerId(here.list.map((each) => each.id)) }
          : { learner },
      );
      if (!taken) return null;
      const { id } = taken.learner;
      // The stars first: a learner is shown only once theirs are kept.
      if (!keepText(progressKey(id), JSON.stringify(taken.progress), 'progress')) return null;
      keepLearners(taken.learners);
      progressChanged(id);
      done();
      return taken;
    },
    [offered, done],
  );
  const putAway = useCallback(() => {
    done();
    dismiss();
  }, [done, dismiss]);
  return { came, refused: shared.refused, keep, putAway };
}

const cameStars = (stars: TakenStars): CameStars => ({
  face: stars.face,
  progress: progressOfStars(stars),
});
