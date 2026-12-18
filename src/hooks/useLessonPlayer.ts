'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Locale } from '@/lib/i18n/locales';
import {
  diagnosisText,
  mediaFacts,
  type ClipPart,
  type Diagnosis,
} from '@/lib/learn/lessons/diagnose';
import { AudioFollower, canMoveTo, type Sound } from '@/lib/learn/lessons/follow';
import { failureOf, type ClipFailure } from '@/lib/learn/lessons/source';

/**
 * A picture that has not even its length this long after Play was pressed did not load. Not
 * counted before Play: iOS loads nothing until then (2026-12-18 17:52).
 */
const LOAD_LIMIT_MS = 20_000;

export interface LessonPlayer {
  readonly playing: boolean;
  readonly time: number;
  /** The clip's length once its file says, else 0. */
  readonly duration: number;
  /**
   * Whether the browser can move the clip to any moment: not where the host answers no range
   * requests (Cloudflare Pages' own `*.pages.dev` addresses, ADR 0030), where it plays from the start.
   */
  readonly movable: boolean;
  readonly muted: boolean;
  /**
   * Why the picture could not be played, or null: 'offline' only when the browser is offline
   * (ADR 0030, 2026-12-18 15:38). The voices stop with the picture.
   */
  readonly failure: ClipFailure | null;
  /** The technical line for the screenshot when the picture failed (diagnose.ts). */
  readonly diagnosis: string | null;
  /**
   * The lines for a part that failed while the picture plays on: the voice heard, or a language's
   * captions. They do not stop the clip.
   */
  readonly problems: readonly string[];
  readonly play: () => void;
  readonly pause: () => void;
  readonly seek: (seconds: number) => void;
  readonly setMuted: (muted: boolean) => void;
  /** Hears another language now, from the press on its button (iOS plays sound only there). */
  readonly hear: (locale: Locale) => void;
  /** A part that failed outside the media elements (a language's captions). */
  readonly report: (part: ClipPart, thrown: { name: string; message: string }) => void;
}

const PICTURE_EVENTS = [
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
 * A lesson clip's player ([ADR 0030](../../docs/adr/0030-lesson-videos.md)): the silent clip in
 * `video`, and every language's narration in `sounds`, the `heard` one kept in step with it
 * (src/lib/learn/lessons/follow.ts). With `start`, it starts playing as it opens, which the press
 * that opened it allows; a browser that still refuses the sound leaves it paused on Play. What
 * fails is said in one technical line (diagnose.ts) and in console.error: the picture's failure
 * stops the clip; a voice's or captions' does not.
 */
export function useLessonPlayer(
  video: RefObject<HTMLVideoElement | null>,
  sounds: RefObject<Partial<Record<Locale, HTMLAudioElement | null>>>,
  heard: Locale,
  start: boolean,
  context: { readonly source: string; readonly ranges: boolean | null; readonly key: string },
): LessonPlayer {
  const follower = useRef<AudioFollower | null>(null);
  const heardNow = useRef(heard);
  const starting = useRef(start);
  const facts = useRef(context);
  const [state, setState] = useState({ playing: false, time: 0, duration: 0, movable: true });
  const [muted, setMutedState] = useState(false);
  const [failure, setFailure] = useState<ClipFailure | null>(null);
  const [diagnosis, setDiagnosis] = useState<string | null>(null);
  const [problems, setProblems] = useState<readonly string[]>([]);
  const armLoadLimit = useRef<(() => void) | null>(null);
  const checkHeard = useRef<(() => void) | null>(null);

  /** The line for a failed part, logged and returned. */
  const describe = useCallback(
    (diagnosis: Omit<Diagnosis, 'userAgent' | 'play' | 'source' | 'ranges'>) => {
      const line = diagnosisText({
        ...diagnosis,
        play: follower.current?.lastRejected ?? null,
        source: facts.current.source,
        ranges: facts.current.ranges,
        userAgent: navigator.userAgent,
      });
      console.error(`Lesson clip ${facts.current.key}: ${line}`);
      return line;
    },
    [],
  );

  const report = useCallback(
    (part: ClipPart, thrown: { name: string; message: string }) => {
      const line = describe({ part, thrown });
      setProblems((now) => (now.includes(line) ? now : [...now, line]));
    },
    [describe],
  );

  useEffect(() => {
    const picture = video.current;
    const audios = Object.entries(sounds.current ?? {}).filter(
      (entry): entry is [string, HTMLAudioElement] => entry[1] instanceof HTMLAudioElement,
    );
    if (!picture || audios.length === 0) return;
    const made = new AudioFollower(picture, new Map<string, Sound>(audios), heardNow.current);
    follower.current = made;
    const update = () => {
      const duration = Number.isFinite(picture.duration) ? picture.duration : 0;
      setState({
        playing: !picture.paused && !picture.ended,
        time: picture.currentTime,
        duration,
        // Until its length is known, it is taken to be movable.
        movable: duration === 0 || canMoveTo(picture, duration / 2),
      });
    };
    // The picture failed: the clip stops, and says why.
    const pictureBroken = (note: string | null = null) => {
      made.pause();
      setDiagnosis(describe({ part: 'picture', media: mediaFacts(picture), note }));
      setFailure(failureOf(null, navigator.onLine));
    };
    const onPictureError = () => pictureBroken();
    // A voice that fails does not stop the picture: the line says so, and the captions go on.
    const voiceBroken = (locale: string, audio: HTMLAudioElement) => () => {
      const line = describe({ part: `voice ${locale}` as ClipPart, media: mediaFacts(audio) });
      setProblems((now) => (now.includes(line) ? now : [...now, line]));
    };
    const voiceListeners = audios.map(
      ([locale, audio]) => [audio, voiceBroken(locale, audio)] as const,
    );
    checkHeard.current = () => {
      const audio = sounds.current?.[heardNow.current];
      if (audio?.error) voiceBroken(heardNow.current, audio)();
    };
    // Counted from a press of Play (or the start as it opens), not before: iOS loads nothing
    // until play() (2026-12-18 17:52).
    let loading: number | null = null;
    armLoadLimit.current = () => {
      if (loading !== null || picture.readyState > 0) return;
      loading = window.setTimeout(() => {
        if (picture.readyState === 0 && !picture.error) {
          pictureBroken(`no data ${LOAD_LIMIT_MS / 1000} s after play()`);
        }
      }, LOAD_LIMIT_MS);
    };
    for (const type of PICTURE_EVENTS) picture.addEventListener(type, update);
    picture.addEventListener('error', onPictureError);
    for (const [audio, listener] of voiceListeners) audio.addEventListener('error', listener);
    update();
    if (starting.current) {
      void made.play().then((playing) => {
        if (playing) armLoadLimit.current?.();
      });
    }
    return () => {
      for (const type of PICTURE_EVENTS) picture.removeEventListener(type, update);
      picture.removeEventListener('error', onPictureError);
      for (const [audio, listener] of voiceListeners) audio.removeEventListener('error', listener);
      checkHeard.current = null;
      armLoadLimit.current = null;
      if (loading !== null) window.clearTimeout(loading);
      made.dispose();
      follower.current = null;
    };
  }, [video, sounds, describe]);

  useEffect(() => {
    heardNow.current = heard;
    follower.current?.setHeard(heard);
    checkHeard.current?.();
  }, [heard]);

  const play = useCallback(() => {
    // Called inside the press: the follower starts the picture and the voice heard at once.
    const started = follower.current?.play();
    armLoadLimit.current?.();
    void started;
  }, []);
  const pause = useCallback(() => follower.current?.pause(), []);
  const seek = useCallback((seconds: number) => follower.current?.seek(seconds), []);
  const setMuted = useCallback((value: boolean) => {
    follower.current?.setMuted(value);
    setMutedState(value);
  }, []);
  const hear = useCallback((locale: Locale) => {
    heardNow.current = locale;
    follower.current?.setHeard(locale);
  }, []);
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
    hear,
    report,
  };
}
