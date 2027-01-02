'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  CLIP_LOCALES,
  lessonFiles,
  type ClipLocale,
  type Lesson,
} from '@/lib/learn/lessons/lessons';
import { savedLessons, type SavedView } from '@/lib/learn/lessons/saved';
import {
  clipEntries,
  clipVideoName,
  failureOf,
  fetchClip,
  rangesHere,
  sessionRangesMemory,
  type ClipBlobs,
  type ClipSource,
  type RangesMemory,
  type SourceFailure,
} from '@/lib/learn/lessons/source';
import { diagnosisText, thrownFacts } from '@/lib/learn/lessons/diagnose';
import { plainAddress } from '@/lib/compat/address';
import { sha256Hex } from '@/lib/offline/save';

/** A clip in one language, found and ready to play. */
export interface ReadyClip {
  readonly locale: ClipLocale;
  readonly source: ClipSource;
  /** The clip's file in memory (saved, or fetched whole), or null: it streams from the host. */
  readonly video: Blob | null;
  /** The language's files in memory (its clip and both captions), or null. */
  readonly blobs: ClipBlobs | null;
  /** Whether the host answers range requests, when it was asked. */
  readonly ranges: boolean | null;
}

/** Where a clip in a language is: finding its source, fetching it whole, ready, or failed. */
export type SourceState =
  | { readonly stage: 'checking' }
  | { readonly stage: 'getting'; readonly done: number; readonly total: number }
  | { readonly stage: 'ready'; readonly clip: ReadyClip }
  | {
      readonly stage: 'failed';
      readonly failure: SourceFailure;
      /** The technical line for the screenshot (src/lib/learn/lessons/diagnose.ts), if a fault. */
      readonly diagnosis: string | null;
      /** Offline: the languages this clip is saved in. */
      readonly saved: readonly ClipLocale[];
    };

export interface LessonSource {
  /** The language asked for. */
  readonly now: SourceState;
  /**
   * The last clip found ready in this attempt, in any language: the player keeps it while another
   * language is found, so that one video element plays them all (iOS lets a page start sound only
   * from a press, and an element once started keeps that leave).
   */
  readonly shown: ReadyClip | null;
}

let memory: RangesMemory | null = null;
const ranges = () => (memory ??= sessionRangesMemory(() => window.sessionStorage));

/** Whether this origin's host answers range requests, if it has been asked this session. */
export function knownRanges(): boolean | undefined {
  return ranges().get(window.location.origin);
}

/**
 * A lesson clip's source in a language as its player opens or its language changes
 * (src/lib/learn/lessons/source.ts, ADR 0030 D10): the copy saved on this device; else the host's
 * address where it answers range requests; else the language's files fetched whole, checked, and
 * played from memory. Offline, a language not saved says so at once. `attempt` starts again (Try
 * again); `whole` skips the host's addresses (after they failed to play). A language fetched whole
 * is kept for the attempt, so changing back does not fetch it again.
 */
export function useLessonSource(
  lesson: Lesson,
  locale: ClipLocale,
  attempt: number,
  whole: boolean,
): LessonSource {
  // The state of the source being found now: an earlier one's is not shown.
  const base = `${lesson.key} ${attempt} ${whole}`;
  const key = `${base} ${locale}`;
  const [found, setFound] = useState<{
    key: string;
    base: string;
    state: SourceState;
    shown: ReadyClip | null;
  } | null>(null);
  const fetched = useRef<{ base: string; blobs: Map<ClipLocale, ClipBlobs> } | null>(null);
  useEffect(() => {
    const setState = (state: SourceState) =>
      setFound((before) => ({
        key,
        base,
        state,
        shown: state.stage === 'ready' ? state.clip : before?.base === base ? before.shown : null,
      }));
    if (fetched.current?.base !== base) fetched.current = { base, blobs: new Map() };
    const kept = fetched.current.blobs;
    let alive = true;
    const stop = new AbortController();
    const env = {
      fetch: (url: string, init?: RequestInit) => fetch(url, init),
      digest: plainAddress() ? null : sha256Hex,
    };
    // What is being done, and what the host said, for the diagnostics when something throws.
    let step = 'saved copy';
    let answers: boolean | null = null;
    const ready = (source: ClipSource, blobs: ClipBlobs | null) => {
      const video = blobs?.get(clipVideoName(lesson, locale)) ?? null;
      if (alive) {
        setState({ stage: 'ready', clip: { locale, source, video, blobs, ranges: answers } });
      }
    };
    void (async () => {
      try {
        const store = savedLessons();
        const saved = await store.files(lesson, locale);
        if (!alive) return;
        if (saved) return ready('saved', saved);
        const before = kept.get(locale);
        if (before) return ready('whole', before);
        if (!navigator.onLine) {
          // Without the internet a language not saved cannot play: said at once, not found out.
          if (!store.view.ready) await store.refresh();
          if (!alive) return;
          const others = CLIP_LOCALES.filter((each) => each !== locale && store.has(lesson, each));
          setState({
            stage: 'failed',
            failure: others.length > 0 ? 'notSaved' : 'offline',
            diagnosis: null,
            saved: others,
          });
          return;
        }
        step = 'range probe';
        answers = whole
          ? null
          : await rangesHere(
              window.location.origin,
              lessonFiles(lesson).video[locale],
              ranges(),
              env,
            );
        if (!alive) return;
        if (answers) return ready('stream', null);
        step = 'whole fetch';
        const blobs = await fetchClip(
          clipEntries(lesson, locale),
          env,
          (done, total) => {
            if (alive) setState({ stage: 'getting', done, total });
          },
          stop.signal,
        );
        kept.set(locale, blobs);
        ready('whole', blobs);
      } catch (error) {
        if (!alive) return;
        const diagnosis = diagnosisText({
          part: 'source',
          thrown: thrownFacts(error),
          source: `${step} ${locale}`,
          ranges: answers,
          userAgent: navigator.userAgent,
        });
        console.error(`Lesson clip ${lesson.key}: ${diagnosis}`);
        setState({
          stage: 'failed',
          failure: failureOf(error, navigator.onLine),
          diagnosis,
          saved: [],
        });
      }
    })();
    return () => {
      alive = false;
      stop.abort();
    };
  }, [lesson, locale, key, base, whole]);
  return {
    now: found?.key === key ? found.state : { stage: 'checking' },
    shown: found?.base === base ? found.shown : null,
  };
}

const NO_VIEW: SavedView = {
  ready: false,
  possible: false,
  units: new Set(),
  languages: new Map(),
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
