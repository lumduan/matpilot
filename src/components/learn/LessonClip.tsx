'use client';

import Image from 'next/image';
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useLessonPlayer } from '@/hooks/useLessonPlayer';
import { useLessonSource, useSavedLessons } from '@/hooks/useLessonSource';
import { useLocale } from '@/hooks/useLocale';
import { useLessMotion } from '@/hooks/useWatchToPass';
import { LOCALE_NAMES, LOCALES, type Locale } from '@/lib/i18n/locales';
import type { WordKey } from '@/lib/i18n/words';
import type { Unit } from '@/lib/learn/level';
import { clock, lessonFiles, type Lesson } from '@/lib/learn/lessons/lessons';
import { savedLessons } from '@/lib/learn/lessons/saved';
import { thrownFacts, type ClipPart } from '@/lib/learn/lessons/diagnose';
import {
  captionText,
  clipBytes,
  type ClipBlobs,
  type ClipFailure,
  type ClipSource,
  type ClipUrls,
} from '@/lib/learn/lessons/source';
import { parseVtt } from '@/lib/learn/lessons/vtt';
import { sizeText } from '@/lib/offline/files';

/** The map's pictures' size, as the levels' (LevelThumb). */
const THUMB_WIDTH = 400;
const THUMB_HEIGHT = 250;

/**
 * A unit's lesson clip on the Learn map ([ADR 0030](../../../docs/adr/0030-lesson-videos.md)), the
 * first tile of its row, before its first level and the same size: the clip's still, its length,
 * and "Watch the lesson", and "Saved" when it is kept on this device (D8). It is not a level: no
 * stars, no number, and the map's counts, Start and Carry on never see it. Its test id is not a
 * level's (`learn-bubble-…`).
 */
export function LessonTile({
  lesson,
  unit,
  saved,
  onOpen,
}: {
  lesson: Lesson;
  unit: Unit;
  saved: boolean;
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
        data-saved={saved}
      >
        <span className="learn-thumb learn-lesson-thumb">
          <Image
            className="learn-thumb-picture"
            src={lessonFiles(lesson).thumb}
            width={THUMB_WIDTH}
            height={THUMB_HEIGHT}
            alt=""
          />
          {saved && (
            <span
              className="learn-lesson-saved"
              title={words('lesson.savedMarkTitle')}
              data-testid={`learn-lesson-saved-${unit.id}`}
            >
              <Icon name="backup" /> {words('lesson.savedMark')}
            </span>
          )}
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
 * A unit's lesson clip, played in a dialog (ADR 0030). As it opens it finds where the clip plays
 * from (src/lib/learn/lessons/source.ts): the copy saved on this device, the host's addresses where
 * it answers range requests, or else the files fetched whole and checked, with their progress. The
 * silent clip plays with the voice and the captions of the site's language (follow.ts keeps every
 * language's voice in step with the picture, only the site's heard, and none without the
 * picture), with its own controls, the language buttons (they change the site's language), and
 * Save for offline or Remove (D8). It starts as it opens, unless the device asks for less motion.
 * Escape, the × and a click outside close it. When the host's addresses fail to play, it tries
 * once more with the files fetched whole; what still fails says why, with Try again.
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
  const [attempt, setAttempt] = useState(0);
  const [whole, setWhole] = useState(false);
  const [played, setPlayed] = useState<{ attempt: number; failure: ClipFailure } | null>(null);
  // The technical lines of what failed, newest first, kept across Try again (ADR 0030 D11).
  const [diagnoses, setDiagnoses] = useState<readonly string[]>([]);
  const noted = (line: string) =>
    setDiagnoses((now) => (now[0] === line ? now : [line, ...now].slice(0, 3)));
  const [start] = useState(() => !lessMotion);
  const source = useLessonSource(lesson, attempt, whole);
  // The player's own "hear this language now", called inside a language button's press.
  const hearRef = useRef<((locale: Locale) => void) | null>(null);
  const failure =
    source.stage === 'failed'
      ? source.failure
      : played?.attempt === attempt
        ? played.failure
        : null;
  // This attempt's failure to find the clip, first, then the earlier attempts' lines.
  const sourceDiagnosis = source.stage === 'failed' ? source.diagnosis : null;
  const shownDiagnoses = sourceDiagnosis
    ? [sourceDiagnosis, ...diagnoses.filter((line) => line !== sourceDiagnosis)].slice(0, 3)
    : diagnoses;
  const failed = (why: ClipFailure, from: ClipSource, line: string | null) => {
    if (line) noted(line);
    // The host's addresses would not play here (an iPhone, a host without ranges): once more,
    // with the files fetched whole.
    if (from === 'stream' && why === 'device' && !whole) {
      setWhole(true);
      setAttempt((count) => count + 1);
    } else {
      setPlayed({ attempt, failure: why });
    }
  };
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
        data-stage={failure ? 'failed' : source.stage}
        data-source={source.stage === 'ready' ? source.source : undefined}
        data-locale={locale}
      >
        {source.stage === 'ready' && failure === null ? (
          <ClipPlayer
            key={`${attempt} ${source.source}`}
            lesson={lesson}
            urls={source.urls}
            poster={
              source.source === 'saved' ? lessonFiles(lesson).thumb : lessonFiles(lesson).poster
            }
            start={start}
            hearRef={hearRef}
            context={{ source: source.source, ranges: source.ranges, key: lesson.key }}
            captionText={(language) =>
              captionText(lesson, language, source.blobs, (url) =>
                fetch(url, { cache: 'no-cache' }).then((response) => {
                  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
                  return response.text();
                }),
              )
            }
            onFail={(why, line) => failed(why, source.source, line)}
          />
        ) : (
          <div className="lesson-clip-frame lesson-clip-waiting">
            <Image
              className="lesson-clip-still"
              src={lessonFiles(lesson).thumb}
              width={THUMB_WIDTH}
              height={THUMB_HEIGHT}
              alt=""
            />
            <div className="lesson-clip-over">
              {failure ? (
                <>
                  <p role="alert" data-testid="lesson-clip-failed" data-failure={failure}>
                    <Icon name="warning" />{' '}
                    {failure === 'offline' ? words('lesson.offline') : words('lesson.cannotPlay')}
                  </p>
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => {
                      if (sourceDiagnosis) noted(sourceDiagnosis);
                      setPlayed(null);
                      setAttempt((count) => count + 1);
                    }}
                    data-autofocus=""
                    data-testid="lesson-clip-retry"
                  >
                    {words('lesson.retry')}
                  </button>
                  {shownDiagnoses.length > 0 && (
                    <code className="lesson-clip-diagnosis" data-testid="lesson-clip-diagnosis">
                      {shownDiagnoses.join('\n')}
                    </code>
                  )}
                </>
              ) : source.stage === 'getting' ? (
                <div
                  className="lesson-clip-getting"
                  role="status"
                  data-testid="lesson-clip-getting"
                >
                  <progress max={source.total} value={source.done} />
                  <span>
                    {words('lesson.getting', {
                      percent: Math.floor((source.done / Math.max(1, source.total)) * 100),
                    })}
                  </span>
                </div>
              ) : (
                <span
                  className="lesson-clip-spinner"
                  role="status"
                  aria-label={words('lesson.getting', { percent: 0 })}
                />
              )}
            </div>
          </div>
        )}
        <ClipSave lesson={lesson} blobs={source.stage === 'ready' ? source.blobs : null} />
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
                onClick={() => {
                  // Inside the press: iOS lets a page unmute a voice only there.
                  hearRef.current?.(each);
                  choose(each);
                }}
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

/** The clip itself, once its source is known: the video, every language's voice, the controls. */
function ClipPlayer({
  lesson,
  urls,
  poster,
  start,
  hearRef,
  context,
  captionText,
  onFail,
}: {
  lesson: Lesson;
  urls: ClipUrls;
  poster: string;
  start: boolean;
  hearRef: RefObject<((locale: Locale) => void) | null>;
  context: { readonly source: string; readonly ranges: boolean | null; readonly key: string };
  /** A language's captions as WebVTT text. */
  captionText: (locale: Locale) => Promise<string>;
  onFail: (failure: ClipFailure, diagnosis: string | null) => void;
}) {
  const { locale, words } = useLocale();
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  // A voice per language; only the site's language plays, in step with the picture (follow.ts).
  const sounds = useRef<Partial<Record<Locale, HTMLAudioElement | null>>>({});
  const player = useLessonPlayer(video, sounds, locale, start, context);
  const [captions, setCaptions] = useState(true);
  const length = player.duration || lesson.seconds;

  useEffect(() => {
    hearRef.current = player.hear;
    return () => {
      hearRef.current = null;
    };
  }, [hearRef, player.hear]);

  const fail = useEffectEvent((failure: ClipFailure) => onFail(failure, player.diagnosis));
  useEffect(() => {
    if (player.failure) fail(player.failure);
  }, [player.failure]);

  // The captions, read as text and given to the video as cues (./vtt.ts), not loaded by <track>
  // from an address: a clip in memory has none, and WebKit may refuse one from a blob: address.
  const readCaptions = useEffectEvent((language: Locale) => captionText(language));
  const reportCaptions = useEffectEvent((language: Locale, error: unknown) =>
    player.report(`captions ${language}` as ClipPart, thrownFacts(error)),
  );
  useEffect(() => {
    const picture = video.current;
    if (!picture) return;
    let alive = true;
    for (const language of LOCALES) {
      void readCaptions(language)
        .then((text) => {
          if (!alive) return;
          const track = picture.addTextTrack('subtitles', LOCALE_NAMES[language], language);
          track.mode = 'hidden';
          for (const cue of parseVtt(text)) track.addCue(new VTTCue(cue.start, cue.end, cue.text));
        })
        .catch((error: unknown) => {
          if (alive) reportCaptions(language, error);
        });
    }
    return () => {
      alive = false;
    };
  }, []);

  // A player that appears after a wait (a clip fetched whole) takes the focus to Play, as one that
  // opens at once does (Dialog.tsx), unless the person has moved it since.
  useEffect(() => {
    const active = document.activeElement;
    if (active === null || active === document.body || active.matches('.dialog-header h2')) {
      playButton.current?.focus();
    }
  }, []);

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
    <>
      <div className="lesson-clip-frame" ref={frame}>
        <video
          ref={video}
          src={urls.video}
          poster={poster}
          muted
          playsInline
          preload="auto"
          onClick={toggle}
          data-testid="lesson-clip-video"
        />
        {LOCALES.map((language) => (
          <audio
            key={language}
            ref={(element) => {
              sounds.current[language] = element;
            }}
            src={urls.sound[language]}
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
            ref={playButton}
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
      {player.problems.length > 0 && (
        <div className="lesson-clip-problem" role="status" data-testid="lesson-clip-problem">
          <p>
            <Icon name="warning" />{' '}
            {player.problems.some((line) => line.startsWith('voice'))
              ? words('lesson.voiceFailed')
              : words('lesson.captionsFailed')}
          </p>
          <code className="lesson-clip-diagnosis" data-testid="lesson-clip-problem-diagnosis">
            {player.problems.join('\n')}
          </code>
        </div>
      )}
    </>
  );
}

const SAVE_FAILED: Record<'offline' | 'device' | 'space', WordKey> = {
  offline: 'lesson.saveFailed.offline',
  device: 'lesson.saveFailed.device',
  space: 'lesson.saveFailed.space',
};

/**
 * Save for offline (its size), Saving…, or Saved with Remove (ADR 0030 D8, the maintainer's ask of
 * 2026-12-18 15:38). Greyed, saying why, where the browser cannot keep clips.
 */
function ClipSave({ lesson, blobs }: { lesson: Lesson; blobs: ClipBlobs | null }) {
  const { words } = useLocale();
  const view = useSavedLessons();
  const store = savedLessons();
  const size = sizeText(clipBytes(lesson));
  const saved = view.units.has(lesson.unit);
  const saving = view.saving;
  const failed = view.failed?.unit === lesson.unit ? view.failed.why : null;
  let body;
  if (saved) {
    body = (
      <>
        <span className="lesson-clip-saved" data-testid="lesson-clip-saved">
          <Icon name="backup" /> {words('lesson.savedHere', { size })}
        </span>
        <button
          type="button"
          className="button button-small"
          onClick={() => void store.remove(lesson)}
          aria-label={words('lesson.removeLabel')}
          title={words('lesson.removeLabel')}
          data-testid="lesson-clip-remove"
        >
          {words('lesson.remove')}
        </button>
      </>
    );
  } else if (saving?.unit === lesson.unit) {
    body = (
      <span className="lesson-clip-getting" role="status" data-testid="lesson-clip-saving">
        <progress max={saving.total} value={saving.done} />
        <span>
          {words('lesson.saving', {
            percent: Math.floor((saving.done / Math.max(1, saving.total)) * 100),
          })}
        </span>
      </span>
    );
  } else {
    body = (
      <button
        type="button"
        className="button button-small"
        onClick={() => void store.save(lesson, blobs)}
        disabled={!view.possible || saving !== null}
        title={view.possible ? words('lesson.saveHint') : words('lesson.cannotSave')}
        data-testid="lesson-clip-save"
      >
        <Icon name="backup" /> {words('lesson.save', { size })}
      </button>
    );
  }
  return (
    <div className="lesson-clip-keep" data-testid="lesson-clip-keep">
      {body}
      {failed && !saved && (
        <span
          className="lesson-clip-keep-failed"
          role="alert"
          data-testid="lesson-clip-save-failed"
        >
          {words(SAVE_FAILED[failed])}
        </span>
      )}
    </div>
  );
}
