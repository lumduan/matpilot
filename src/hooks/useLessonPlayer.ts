'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Locale } from '@/lib/i18n/locales';
import { AudioFollower, canMoveTo, type Sound } from '@/lib/learn/lessons/follow';
import { failureOf, type ClipFailure } from '@/lib/learn/lessons/source';

/** A clip whose picture has not even its length after this long did not load. */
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
   * Why the clip or a voice could not be played, or null: 'offline' only when the browser is
   * offline (ADR 0030, 2026-12-18 15:38); the voices stop with the picture either way.
   */
  readonly failure: ClipFailure | null;
  readonly play: () => void;
  readonly pause: () => void;
  readonly seek: (seconds: number) => void;
  readonly setMuted: (muted: boolean) => void;
  /** Hears another language now, from the press on its button (iOS unmutes only there). */
  readonly hear: (locale: Locale) => void;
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
 * `video`, and every language's narration in `sounds`, all playing in step with it
 * (src/lib/learn/lessons/follow.ts), only the `heard` one not muted. Changing `heard` (the site's
 * language) changes which one is heard, at once. With `start`, it starts playing as it opens,
 * which the press that opened it allows; a browser that still refuses the sound leaves it paused
 * on Play.
 */
export function useLessonPlayer(
  video: RefObject<HTMLVideoElement | null>,
  sounds: RefObject<Partial<Record<Locale, HTMLAudioElement | null>>>,
  heard: Locale,
  start: boolean,
): LessonPlayer {
  const follower = useRef<AudioFollower | null>(null);
  const heardNow = useRef(heard);
  const starting = useRef(start);
  const [state, setState] = useState({ playing: false, time: 0, duration: 0, movable: true });
  const [muted, setMutedState] = useState(false);
  const [failure, setFailure] = useState<ClipFailure | null>(null);
  const checkHeard = useRef<(() => void) | null>(null);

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
    const broken = () => {
      made.pause();
      setFailure(failureOf(null, navigator.onLine));
    };
    // A voice not heard that fails stays silent; it fails the clip only once it is to be heard.
    const voiceBroken = (locale: string) => () => {
      if (locale === heardNow.current) broken();
    };
    const voiceListeners = audios.map(([locale, audio]) => [audio, voiceBroken(locale)] as const);
    checkHeard.current = () => {
      const audio = sounds.current?.[heardNow.current];
      if (audio?.error) broken();
    };
    const loading = window.setTimeout(() => {
      if (picture.readyState === 0) broken();
    }, LOAD_LIMIT_MS);
    for (const type of PICTURE_EVENTS) picture.addEventListener(type, update);
    picture.addEventListener('error', broken);
    for (const [audio, listener] of voiceListeners) audio.addEventListener('error', listener);
    update();
    if (starting.current) void made.play();
    return () => {
      for (const type of PICTURE_EVENTS) picture.removeEventListener(type, update);
      picture.removeEventListener('error', broken);
      for (const [audio, listener] of voiceListeners) audio.removeEventListener('error', listener);
      checkHeard.current = null;
      window.clearTimeout(loading);
      made.dispose();
      follower.current = null;
    };
  }, [video, sounds]);

  useEffect(() => {
    heardNow.current = heard;
    follower.current?.setHeard(heard);
    checkHeard.current?.();
  }, [heard]);

  const play = useCallback(() => void follower.current?.play(), []);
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
  return { ...state, muted, failure, play, pause, seek, setMuted, hear };
}
