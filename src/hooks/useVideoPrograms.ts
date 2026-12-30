'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { BlocksEditor } from '@/hooks/useBlocksEditor';
import type { ProgramMeta } from '@/lib/blocks/program-meta';
import type { Said } from '@/lib/learn/said';
import { dayAsked } from '@/lib/video-programs/day';
import {
  FROM_VIDEO_KEY,
  VIDEO_OPENED_KEY,
  blocksMark,
  fromVideoData,
  readFromVideo,
  videoProgramUrl,
  type FromVideo,
} from '@/lib/video-programs/hand-over';

// --- The Videos page ---------------------------------------------------------------------------

const subscribeAddress = (listener: () => void) => {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
};

const query = () => window.location.search;

/** `/videos?show=all`: the episodes that are not out yet are shown too, marked. */
export const useShowAllEpisodes = (): boolean =>
  useSyncExternalStore(
    subscribeAddress,
    () => new URLSearchParams(query()).get('show') === 'all',
    () => false,
  );

/** `/videos?day=2027-01-17`: the page as it will be that day (ADR 0051 D6), or `null`. */
export const useDayAsked = (): number | null =>
  useSyncExternalStore(
    subscribeAddress,
    () => dayAsked(query()),
    () => null,
  );

/** Why a program could not be opened: its file did not come, or this browser keeps nothing. */
export type OpenProblem = 'fetch' | 'keep';

/**
 * Opens a video's program: fetches its file (only now), keeps it for the Blocks page, and goes
 * there (src/lib/video-programs/hand-over.ts).
 */
export function useOpenVideoProgram(): {
  readonly open: (id: string) => void;
  /** The program on its way. */
  readonly opening: string | null;
  readonly problem: { readonly id: string; readonly why: OpenProblem } | null;
} {
  const router = useRouter();
  const [opening, setOpening] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ id: string; why: OpenProblem } | null>(null);
  const open = useCallback(
    (id: string) => {
      setOpening(id);
      setProblem(null);
      const failed = (why: OpenProblem) => {
        setOpening(null);
        setProblem({ id, why });
      };
      void (async () => {
        let data: string;
        try {
          const response = await fetch(videoProgramUrl(id));
          if (!response.ok) return failed('fetch');
          data = fromVideoData(id, await response.text());
          if (!readFromVideo(data)) return failed('fetch');
        } catch {
          return failed('fetch');
        }
        try {
          window.localStorage.setItem(FROM_VIDEO_KEY, data);
        } catch {
          return failed('keep');
        }
        router.push('/blocks');
      })();
    },
    [router],
  );
  return { open, opening, problem };
}

// --- The Blocks page ---------------------------------------------------------------------------

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Said in this page only when the hand-over is taken; another open tab leaves it alone. */
const TAKEN = 'matpilot-from-video';

const subscribeHandOver = (listener: () => void) => {
  window.addEventListener('focus', listener);
  window.addEventListener(TAKEN, listener);
  return () => {
    window.removeEventListener('focus', listener);
    window.removeEventListener(TAKEN, listener);
  };
};

/**
 * A video's program that came to the Blocks page. It opens by itself where that takes nobody's
 * work away: over the starter program, over no blocks, or over another video's program that
 * nobody changed. Over a child's own blocks, or while the hub runs a program or Python is edited,
 * it is offered (`asking`) and waits for the answer. Which of the two is settled once, as it
 * arrives.
 */
export function useFromVideo(
  editor: Pick<BlocksEditor, 'status' | 'contents' | 'openFile' | 'fileText'>,
  busy: boolean,
  /** What to say; `noRobot`: opened, and no robot goes with it (the program's meta). */
  onOpened: (said: Said, noRobot: ProgramMeta | null) => void,
): {
  readonly asking: FromVideo | null;
  readonly open: () => void;
  readonly dismiss: () => void;
} {
  const raw = useSyncExternalStore(
    subscribeHandOver,
    () => read(FROM_VIDEO_KEY),
    () => null,
  );
  const handed = useMemo(() => readFromVideo(raw), [raw]);
  const [asking, setAsking] = useState<FromVideo | null>(null);
  const settled = useRef<FromVideo | null>(null);
  const { status, contents, openFile, fileText } = editor;

  const dismiss = useCallback(() => {
    try {
      window.localStorage.removeItem(FROM_VIDEO_KEY);
    } catch {
      // Storage is blocked: nothing was kept, so there is nothing to clear.
    }
    window.dispatchEvent(new Event(TAKEN));
  }, []);

  const openOffer = useCallback(
    (offer: FromVideo) => {
      const result = openFile(offer.text, '', null);
      if (result.ok) {
        try {
          // As the editor holds it now, which is what it is compared with when the next one comes.
          window.localStorage.setItem(VIDEO_OPENED_KEY, blocksMark(fileText('', '')) ?? '');
        } catch {
          // Then the next program asks first.
        }
      }
      dismiss();
      onOpened(
        result.ok
          ? { key: 'blocks.openedFromVideo', values: { name: result.file.name } }
          : result.said,
        result.ok && offer.bench ? result.meta : null,
      );
    },
    [openFile, fileText, dismiss, onOpened],
  );

  useEffect(() => {
    if (!handed || status !== 'ready' || settled.current === handed) return;
    settled.current = handed;
    const somebodys = contents === 'own' && blocksMark(fileText('', '')) !== read(VIDEO_OPENED_KEY);
    queueMicrotask(() => (busy || somebodys ? setAsking(handed) : openOffer(handed)));
  }, [handed, status, contents, fileText, busy, openOffer]);

  return {
    asking: asking !== null && asking === handed ? asking : null,
    open: () => asking && openOffer(asking),
    dismiss,
  };
}
