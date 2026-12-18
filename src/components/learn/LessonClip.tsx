'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useLessonPlayer } from '@/hooks/useLessonPlayer';
import { useLocale } from '@/hooks/useLocale';
import { useLessMotion } from '@/hooks/useWatchToPass';
import { LOCALE_NAMES, LOCALES, type Locale } from '@/lib/i18n/locales';
import type { WordKey } from '@/lib/i18n/words';
import type { Unit } from '@/lib/learn/level';
import { clock, lessonFiles, type Lesson } from '@/lib/learn/lessons/lessons';

/** The map's pictures' size, as the levels' (LevelThumb). */
const THUMB_WIDTH = 400;
const THUMB_HEIGHT = 250;

/**
 * A unit's lesson clip on the Learn map ([ADR 0030](../../../docs/adr/0030-lesson-videos.md)), the
 * first tile of its row, before its first level and the same size: the clip's still, its length,
 * and "Watch the lesson". It is not a level: no stars, no number, and the map's counts, Start and
 * Carry on never see it. Its test id is not a level's (`learn-bubble-…`).
 */
export function LessonTile({
  lesson,
  unit,
  onOpen,
}: {
  lesson: Lesson;
  unit: Unit;
  onOpen: () => void;
}) {
  const { words } = useLocale();
  const time = clock(lesson.seconds);
  return (
    <li className="learn-lesson-item">
      <button
        type="button"
        className="learn-bubble learn-lesson"
        onClick={onOpen}
        aria-label={words('lesson.tileLabel', {
          n: unit.number,
          title: words(`unit.${unit.id}.title` as WordKey),
          time,
        })}
        data-testid={`learn-lesson-${unit.id}`}
      >
        <span className="learn-thumb learn-lesson-thumb">
          <Image
            className="learn-thumb-picture"
            src={lessonFiles(lesson).thumb}
            width={THUMB_WIDTH}
            height={THUMB_HEIGHT}
            alt=""
          />
          <span className="learn-lesson-play" aria-hidden="true">
            <Icon name="play" />
          </span>
          <span className="learn-thumb-idea">{time}</span>
        </span>
        <span className="learn-bubble-title learn-lesson-title">{words('lesson.tile')}</span>
      </button>
    </li>
  );
}

/**
 * A unit's lesson clip, played in a dialog (ADR 0030): the silent clip with the voice and the
 * captions of the site's language (src/lib/learn/lessons/follow.ts keeps every language's voice
 * in step with the picture, only the site's heard), its own controls, and the language buttons,
 * which change the site's language, so the voice and the captions follow it even while it plays.
 * It starts as it opens, unless the device asks for less motion. Escape, the × and a click outside
 * close it. Where the host answers no range requests the slider is greyed: the clip plays from
 * its start.
 */
export function LessonClip({
  lesson,
  unit,
  onClose,
}: {
  lesson: Lesson;
  unit: Unit;
  onClose: () => void;
}) {
  const { locale, choose, words } = useLocale();
  const lessMotion = useLessMotion();
  const files = lessonFiles(lesson);
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  // Every language's voice plays in step; only the site's language is heard (follow.ts).
  const sounds = useRef<Partial<Record<Locale, HTMLAudioElement | null>>>({});
  const [start] = useState(() => !lessMotion);
  const player = useLessonPlayer(video, sounds, locale, start);
  const [captions, setCaptions] = useState(true);
  const length = player.duration || lesson.seconds;

  // The captions of the language shown, or none.
  useEffect(() => {
    const picture = video.current;
    if (!picture) return;
    const show = () => {
      for (const track of Array.from(picture.textTracks))
        track.mode = captions && track.language === locale ? 'showing' : 'hidden';
    };
    show();
    picture.textTracks.addEventListener('addtrack', show);
    return () => picture.textTracks.removeEventListener('addtrack', show);
  }, [captions, locale]);

  const fullScreen = () => {
    const box = frame.current;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else if (box?.requestFullscreen) void box.requestFullscreen().catch(() => undefined);
    else {
      // iPhone Safari: only the video itself goes full screen, with the phone's own controls,
      // whose play and pause the sound follows too.
      const picture = video.current as
        (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
      picture?.webkitEnterFullscreen?.();
    }
  };
  const toggle = () => (player.playing ? player.pause() : player.play());
  const playWords = player.playing ? words('lesson.pause') : words('lesson.play');
  const soundWords = player.muted ? words('lesson.unmute') : words('lesson.mute');

  return (
    <Dialog
      title={words('lesson.title', {
        n: unit.number,
        title: words(`unit.${unit.id}.title` as WordKey),
      })}
      onClose={onClose}
      testId="lesson-clip"
    >
      <div
        className="lesson-clip"
        data-testid={`lesson-clip-${unit.id}`}
        data-playing={player.playing}
        data-locale={locale}
      >
        <div className="lesson-clip-frame" ref={frame}>
          <video
            ref={video}
            src={files.video}
            poster={files.poster}
            muted
            playsInline
            preload="auto"
            onClick={toggle}
            data-testid="lesson-clip-video"
          >
            {LOCALES.map((language) => (
              <track
                key={language}
                kind="subtitles"
                srcLang={language}
                label={LOCALE_NAMES[language]}
                src={files.captions[language]}
              />
            ))}
          </video>
          {LOCALES.map((language) => (
            <audio
              key={language}
              ref={(element) => {
                sounds.current[language] = element;
              }}
              src={files.sound[language]}
              preload="auto"
              data-locale={language}
              data-testid={`lesson-clip-sound-${language}`}
            />
          ))}
          <div className="lesson-clip-controls">
            <button
              type="button"
              className="lesson-clip-button"
              onClick={toggle}
              aria-label={playWords}
              title={playWords}
              data-autofocus=""
              data-testid="lesson-clip-play"
            >
              <Icon name={player.playing ? 'pause' : 'play'} />
            </button>
            <input
              type="range"
              className="lesson-clip-seek"
              min={0}
              max={length}
              step={0.1}
              value={Math.min(player.time, length)}
              onChange={(event) => player.seek(Number(event.target.value))}
              disabled={!player.movable}
              title={player.movable ? undefined : words('lesson.noSeek')}
              aria-label={words('lesson.seek')}
              aria-valuetext={words('lesson.time', {
                now: clock(player.time),
                all: clock(length),
              })}
              data-testid="lesson-clip-seek"
            />
            <span className="lesson-clip-time" data-testid="lesson-clip-time">
              {clock(player.time)} / {clock(length)}
            </span>
            <button
              type="button"
              className="lesson-clip-button"
              onClick={() => player.setMuted(!player.muted)}
              aria-label={soundWords}
              title={soundWords}
              data-testid="lesson-clip-mute"
            >
              <Icon name={player.muted ? 'muted' : 'sound'} />
            </button>
            <button
              type="button"
              className="lesson-clip-button"
              onClick={() => setCaptions(!captions)}
              aria-pressed={captions}
              aria-label={words('lesson.captions')}
              title={words('lesson.captions')}
              data-testid="lesson-clip-captions"
            >
              <Icon name="captions" />
            </button>
            <button
              type="button"
              className="lesson-clip-button"
              onClick={fullScreen}
              aria-label={words('lesson.fullScreen')}
              title={words('lesson.fullScreen')}
              data-testid="lesson-clip-full"
            >
              <Icon name="fullScreen" />
            </button>
          </div>
        </div>
        {player.failed && (
          <p className="notice notice-error" role="alert" data-testid="lesson-clip-failed">
            {words('lesson.failed')}
          </p>
        )}
        <div
          className="lesson-clip-language"
          role="group"
          aria-labelledby="lesson-clip-voice"
          title={words('lesson.voiceHint')}
        >
          <span id="lesson-clip-voice">
            <Icon name="globe" /> {words('lesson.voice')}
          </span>
          <span className="segmented">
            {LOCALES.map((each) => (
              <button
                key={each}
                type="button"
                className="segmented-option"
                lang={each}
                aria-pressed={each === locale}
                onClick={() => choose(each)}
                data-testid={`lesson-clip-lang-${each}`}
              >
                {LOCALE_NAMES[each]}
              </button>
            ))}
          </span>
        </div>
      </div>
    </Dialog>
  );
}
