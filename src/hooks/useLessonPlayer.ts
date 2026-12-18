'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Locale } from '@/lib/i18n/locales';
import { ClipElement, type ClipMedia } from '@/lib/learn/lessons/clip-element';
import {
  diagnosisText,
  mediaFacts,
  type ClipPart,
  type Diagnosis,
} from '@/lib/learn/lessons/diagnose';
import { lessonFiles, type Lesson } from '@/lib/learn/lessons/lessons';
import { canMoveTo, failureOf, type ClipFailure } from '@/lib/learn/lessons/source';
import type { ReadyClip } from './useLessonSource';

/**
 * A clip that has not even its length this long after it started playing did not load. Not
 * counted before: iOS loads nothing until play() (2026-12-18 17:52).
 */
const LOAD_LIMIT_MS = 20_000;

export interface LessonPlayer {
  readonly playing: boolean;
  readonly time: number;
  /** The clip's length once its file says, else 0. */
  readonly duration: number;
  /**
   * Whether the browser can move the clip to any moment: not where the host answers no range
   * requests and the clip still streams from it, where it plays from the start.
   */
  readonly movable: boolean;
  readonly muted: boolean;
  /**
   * Why the clip could not be played, or null: 'offline' only when the browser is offline (ADR 0030,
   * 2026-12-18 15:38).
   */
  readonly failure: ClipFailure | null;
  /** The technical line for the screenshot when the clip failed (diagnose.ts). */
  readonly diagnosis: string | null;
  /** The lines for a part that failed while the clip plays on: a language's captions. */
  readonly problems: readonly string[];
  readonly play: () => void;
  readonly pause: () => void;
  readonly seek: (seconds: number) => void;
  readonly setMuted: (muted: boolean) => void;
  /**
   * Changes the clip's language, from the press on its button (src/lib/learn/lessons/clip-element.ts):
   * the time is kept; `url` is the other language's file when it is known at once (the host's,
   * where it streams), else the clip pauses until that language's source is found.
   */
  readonly switchTo: (locale: Locale, url: string | null) => void;
  /** A part that failed outside the media element (a language's captions). */
  readonly report: (part: ClipPart, thrown: { name: string; message: string }) => void;
}

const EVENTS = [
  'play',
  'pause',
  'timeupdate',
  'loadedmetadata',
  'durationchange',
  'progress',
  'ended',
  'seeked',
];

/**
 * A lesson clip's player ([ADR 0030](../../docs/adr/0030-lesson-videos.md) D5 as changed on
 * 2026-12-18 ~19:00): ONE video element (`video`) plays the clip's file in the language shown, its
 * voice in it, through src/lib/learn/lessons/clip-element.ts. `clip` is the last clip found ready,
 * `wanted` the language the page shows: a clip of another language, still shown while the wanted
 * one is found, never goes back in the element. With `start`, it starts playing as it opens,
 * which the press that opened it allows; a browser that still refuses leaves it paused on Play.
 * What fails is said in one technical line (diagnose.ts) and in console.error: the clip's failure
 * stops it; a language's captions' does not.
 */
export function useLessonPlayer(
  video: RefObject<HTMLVideoElement | null>,
  lesson: Lesson,
  clip: ReadyClip,
  wanted: Locale,
  start: boolean,
): LessonPlayer {
  const [state, setState] = useState({ playing: false, time: 0, duration: 0, movable: true });
  const [muted, setMutedState] = useState(false);
  const [failure, setFailure] = useState<ClipFailure | null>(null);
  const [diagnosis, setDiagnosis] = useState<string | null>(null);
  const [problems, setProblems] = useState<readonly string[]>([]);
  const control = useRef<ClipElement | null>(null);
  const starting = useRef(start);
  const firstLocale = useRef(wanted);
  // Read when something fails; kept in a ref so that the element's controller is made once.
  const ranges = useRef(clip.ranges);
  useEffect(() => {
    ranges.current = clip.ranges;
  }, [clip.ranges]);

  /** The line for a failed part, logged and returned. */
  const describe = useCallback(
    (diagnosis: Omit<Diagnosis, 'userAgent' | 'play' | 'source' | 'ranges'>) => {
      const holds = control.current?.holds;
      const line = diagnosisText({
        ...diagnosis,
        play: control.current?.lastRejected ?? null,
        source: holds ? `${holds.source} ${holds.locale}` : null,
        ranges: ranges.current,
        userAgent: navigator.userAgent,
      });
      console.error(`Lesson clip ${lesson.key}: ${line}`);
      return line;
    },
    [lesson.key],
  );

  const report = useCallback(
    (part: ClipPart, thrown: { name: string; message: string }) => {
      const line = describe({ part, thrown });
      setProblems((now) => (now.includes(line) ? now : [...now, line]));
    },
    [describe],
  );

  // The element, its events, its failure, and the load limit; its controller made once.
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const made = new ClipElement(element as unknown as ClipMedia, (url) =>
      URL.revokeObjectURL(url),
    );
    control.current = made;
    const update = () => {
      const duration = Number.isFinite(element.duration) ? element.duration : 0;
      setState({
        playing: !element.paused && !element.ended,
        time: element.currentTime,
        duration,
        // Until its length is known, it is taken to be movable.
        movable: duration === 0 || canMoveTo(element, duration / 2),
      });
    };
    const broken = (note: string | null = null) => {
      made.pause();
      const part = `clip ${made.holds?.locale ?? firstLocale.current}` as ClipPart;
      setDiagnosis(describe({ part, media: mediaFacts(element), note }));
      setFailure(failureOf(null, navigator.onLine));
    };
    const onError = () => broken();
    // Counted from the moment it plays (a press, or the start as it opens), not before.
    let loading: number | null = null;
    const onPlay = () => {
      if (loading !== null) window.clearTimeout(loading);
      loading = null;
      if (element.readyState > 0) return;
      loading = window.setTimeout(() => {
        loading = null;
        if (element.readyState === 0 && !element.error) {
          broken(`no data ${LOAD_LIMIT_MS / 1000} s after play()`);
        }
      }, LOAD_LIMIT_MS);
    };
    for (const type of EVENTS) element.addEventListener(type, update);
    element.addEventListener('play', onPlay);
    element.addEventListener('error', onError);
    update();
    return () => {
      for (const type of EVENTS) element.removeEventListener(type, update);
      element.removeEventListener('play', onPlay);
      element.removeEventListener('error', onError);
      if (loading !== null) window.clearTimeout(loading);
      made.dispose();
      control.current = null;
    };
  }, [video, describe]);

  // The clip found ready: the first one as it opens, then each language the page changes to. A
  // language already put in the element by its button's press is left as it is.
  useEffect(() => {
    if (clip.locale !== wanted) return;
    const went = control.current?.ready(
      clip.locale,
      clip.source,
      () => {
        const made = clip.video ? URL.createObjectURL(clip.video) : null;
        return { url: made ?? lessonFiles(lesson).video[clip.locale], made };
      },
      starting.current,
    );
    if (went) starting.current = false;
  }, [lesson, clip, wanted]);

  const play = useCallback(() => void control.current?.play(), []);
  const pause = useCallback(() => control.current?.pause(), []);
  const seek = useCallback((seconds: number) => control.current?.seek(seconds), []);
  const setMuted = useCallback((value: boolean) => {
    control.current?.setMuted(value);
    setMutedState(value);
  }, []);
  const switchTo = useCallback(
    (locale: Locale, url: string | null) => control.current?.switchTo(locale, url),
    [],
  );
  return {
    ...state,
    muted,
    failure,
    diagnosis,
    problems,
    play,
    pause,
    seek,
    setMuted,
    switchTo,
    report,
  };
}
