'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { lessonFiles, type Lesson } from '@/lib/learn/lessons/lessons';
import { savedLessons, type SavedView } from '@/lib/learn/lessons/saved';
import {
  clipEntries,
  clipUrls,
  failureOf,
  fetchClip,
  rangesHere,
  sessionRangesMemory,
  type ClipBlobs,
  type ClipFailure,
  type ClipSource,
  type ClipUrls,
  type RangesMemory,
} from '@/lib/learn/lessons/source';
import { diagnosisText, thrownFacts } from '@/lib/learn/lessons/diagnose';
import { sha256Hex } from '@/lib/offline/save';

/** Where an opening clip is: finding its source, fetching it whole, ready, or failed. */
export type SourceState =
  | { readonly stage: 'checking' }
  | { readonly stage: 'getting'; readonly done: number; readonly total: number }
  | {
      readonly stage: 'ready';
      readonly source: ClipSource;
      readonly urls: ClipUrls;
      /** Its files, when it plays from memory (saved, or fetched whole). */
      readonly blobs: ClipBlobs | null;
      /** Whether the host answers range requests, when it was asked. */
      readonly ranges: boolean | null;
    }
  | {
      readonly stage: 'failed';
      readonly failure: ClipFailure;
      /** The technical line for the screenshot (src/lib/learn/lessons/diagnose.ts). */
      readonly diagnosis: string;
    };

let memory: RangesMemory | null = null;
const ranges = () => (memory ??= sessionRangesMemory(() => window.sessionStorage));

/**
 * A lesson clip's source as its player opens (src/lib/learn/lessons/source.ts, ADR 0030 D10): the
 * copy saved on this device; else the host's addresses where it answers range requests; else the
 * files fetched whole, checked, and played from `blob:` addresses. `attempt` starts again (Try
 * again); `whole` skips the host's addresses (after they failed to play).
 */
export function useLessonSource(lesson: Lesson, attempt: number, whole: boolean): SourceState {
  // The state of the source being found now: an earlier one's is not shown.
  const key = `${lesson.key} ${attempt} ${whole}`;
  const [found, setFound] = useState<{ key: string; state: SourceState } | null>(null);
  useEffect(() => {
    const setState = (state: SourceState) => setFound({ key, state });
    let alive = true;
    const made: string[] = [];
    const stop = new AbortController();
    const env = { fetch: (url: string, init?: RequestInit) => fetch(url, init), digest: sha256Hex };
    // What is being done, and what the host said, for the diagnostics when something throws.
    let step = 'saved copy';
    let answers: boolean | null = null;
    const ready = (source: ClipSource, blobs: ClipBlobs | null) => {
      step = `${source} addresses`;
      const urls = clipUrls(lesson, blobs, (blob) => {
        const url = URL.createObjectURL(blob);
        made.push(url);
        return url;
      });
      if (alive) setState({ stage: 'ready', source, urls, blobs, ranges: answers });
    };
    void (async () => {
      try {
        const saved = await savedLessons().files(lesson);
        if (!alive) return;
        if (saved) return ready('saved', saved);
        step = 'range probe';
        answers = whole
          ? null
          : await rangesHere(window.location.origin, lessonFiles(lesson).video, ranges(), env);
        if (!alive) return;
        if (answers) return ready('stream', null);
        step = 'whole fetch';
        const blobs = await fetchClip(
          clipEntries(lesson),
          env,
          (done, total) => {
            if (alive) setState({ stage: 'getting', done, total });
          },
          stop.signal,
        );
        if (alive) ready('whole', blobs);
      } catch (error) {
        if (!alive) return;
        const diagnosis = diagnosisText({
          part: 'source',
          thrown: thrownFacts(error),
          source: step,
          ranges: answers,
          userAgent: navigator.userAgent,
        });
        console.error(`Lesson clip ${lesson.key}: ${diagnosis}`);
        setState({ stage: 'failed', failure: failureOf(error, navigator.onLine), diagnosis });
      }
    })();
    return () => {
      alive = false;
      stop.abort();
      for (const url of made) URL.revokeObjectURL(url);
    };
  }, [lesson, key, whole]);
  return found?.key === key ? found.state : { stage: 'checking' };
}

const NO_VIEW: SavedView = {
  ready: false,
  possible: false,
  units: new Set(),
  bytes: 0,
  saving: null,
  failed: null,
};

let read = false;
const subscribe = (changed: () => void) => {
  const store = savedLessons();
  if (!read) {
    read = true;
    void store.refresh();
  }
  return store.subscribe(changed);
};

/** The clips saved on this device (src/lib/learn/lessons/saved.ts), and the store that keeps them. */
export function useSavedLessons(): SavedView {
  return useSyncExternalStore(
    subscribe,
    () => savedLessons().view,
    () => NO_VIEW,
  );
}
