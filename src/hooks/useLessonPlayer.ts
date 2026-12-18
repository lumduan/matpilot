'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AudioFollower } from '@/lib/learn/lessons/follow';

export interface LessonPlayer {
  readonly playing: boolean;
  readonly time: number;
  /** The clip's length once its file says, else 0. */
  readonly duration: number;
  readonly muted: boolean;
  /** The clip or its sound could not be loaded (no internet, ADR 0030: not in the offline copy). */
  readonly failed: boolean;
  readonly play: () => void;
  readonly pause: () => void;
  readonly seek: (seconds: number) => void;
  readonly setMuted: (muted: boolean) => void;
}

const PICTURE_EVENTS = [
  'play',
  'pause',
  'timeupdate',
  'loadedmetadata',
  'durationchange',
  'ended',
  'seeked',
];

/**
 * A lesson clip's player ([ADR 0030](../../docs/adr/0030-lesson-videos.md)): the silent clip in
 * `video`, and the narration of the language shown, `sound`, kept in step with it
 * (src/lib/learn/lessons/follow.ts). Changing `soundSource` (the site's language) carries on from
 * the same moment, playing if it played. With `start`, it starts playing as it opens, which the
 * press that opened it allows; a browser that still refuses the sound leaves it paused on Play.
 */
export function useLessonPlayer(
  video: RefObject<HTMLVideoElement | null>,
  sound: RefObject<HTMLAudioElement | null>,
  soundSource: string,
  start: boolean,
): LessonPlayer {
  const follower = useRef<AudioFollower | null>(null);
  const source = useRef(soundSource);
  const starting = useRef(start);
  const [state, setState] = useState({ playing: false, time: 0, duration: 0 });
  const [muted, setMutedState] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const picture = video.current;
    const audio = sound.current;
    if (!picture || !audio) return;
    const made = new AudioFollower(picture, audio);
    made.setSource(source.current);
    follower.current = made;
    const update = () =>
      setState({
        playing: !picture.paused && !picture.ended,
        time: picture.currentTime,
        duration: Number.isFinite(picture.duration) ? picture.duration : 0,
      });
    const broken = () => setFailed(true);
    for (const type of PICTURE_EVENTS) picture.addEventListener(type, update);
    picture.addEventListener('error', broken);
    audio.addEventListener('error', broken);
    update();
    if (starting.current) void made.play();
    return () => {
      for (const type of PICTURE_EVENTS) picture.removeEventListener(type, update);
      picture.removeEventListener('error', broken);
      audio.removeEventListener('error', broken);
      made.dispose();
      follower.current = null;
    };
  }, [video, sound]);

  useEffect(() => {
    source.current = soundSource;
    follower.current?.setSource(soundSource);
  }, [soundSource]);

  const play = useCallback(() => void follower.current?.play(), []);
  const pause = useCallback(() => follower.current?.pause(), []);
  const seek = useCallback((seconds: number) => follower.current?.seek(seconds), []);
  const setMuted = useCallback((value: boolean) => {
    follower.current?.setMuted(value);
    setMutedState(value);
  }, []);
  return { ...state, muted, failed, play, pause, seek, setMuted };
}
