'use client';

import Image from 'next/image';
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useLessonPlayer, type LessonPlayer } from '@/hooks/useLessonPlayer';
import {
  knownRanges,
  useLessonSource,
  useSavedLessons,
  type ReadyClip,
} from '@/hooks/useLessonSource';
import { useLocale } from '@/hooks/useLocale';
import { useLessMotion } from '@/hooks/useWatchToPass';
import { plainAddress } from '@/lib/compat/address';
import { LOCALE_NAMES } from '@/lib/i18n/locales';
import type { WordKey } from '@/lib/i18n/words';
import type { UnitCard } from '@/lib/learn/cards';
import {
  CLIP_LOCALES,
  captionLocaleFor,
  clipLocaleFor,
  clock,
  hasClips,
  lessonFiles,
  type CaptionLocale,
  type ClipLocale,
  type Lesson,
} from '@/lib/learn/lessons/lessons';
import { savedLessons } from '@/lib/learn/lessons/saved';
import { thrownFacts } from '@/lib/learn/lessons/diagnose';
import {
  captionText,
  clipBytesOf,
  type ClipBlobs,
  type ClipFailure,
  type ClipSource,
  type SourceFailure,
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
  unit: UnitCard;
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
 * A unit's lesson clip, played in a dialog (ADR 0030). As it opens it finds where the clip in the
 * site's language plays from (src/lib/learn/lessons/source.ts): the copy saved on this device, the
 * host's address where it answers range requests, or else the language's file fetched whole and
 * checked, with its progress. One video element plays the language's file, its voice in it (D5 as
 * changed on 2026-12-18 ~19:00), with the captions of the site's language, its own controls, the
 * language buttons (they change the site's language, and the clip goes on at the same moment in
 * the other language's file), and Save for offline or Remove (D8). It starts as it opens, unless
 * the device asks for less motion. Escape, the × and a click outside close it. When the host's
 * address fails to play, it tries once more with the file fetched whole; what still fails says
 * why, with Try again.
 */
export function LessonClip({
  lesson,
  unit,
  onClose,
}: {
  lesson: Lesson;
  unit: UnitCard;
  onClose: () => void;
}) {
  const { words } = useLocale();
  return (
    <ClipDialog
      lesson={lesson}
      title={words('lesson.title', {
        n: unit.number,
        title: words(`unit.${unit.id}.title` as WordKey),
      })}
      canSave
      onClose={onClose}
    />
  );
}

/** A clip of the site's own in its dialog, under this title: a unit's, or the one about installing. */
export function ClipDialog({
  lesson,
  title,
  canSave = false,
  onClose,
}: {
  lesson: Lesson;
  title: string;
  /** Offers to save it on this device (D8). */
  canSave?: boolean;
  onClose: () => void;
}) {
  const { locale: shownLocale, choose, words } = useLocale();
  // On a page in a language the clips do not speak, the clip has a voice of its own here (ADR 0061
  // D6), and its buttons change that voice only; elsewhere it speaks the page's, and its buttons
  // change the page's.
  const [other, setOther] = useState<ClipLocale | null>(null);
  const ownLanguage = hasClips(shownLocale);
  const locale = (ownLanguage ? null : other) ?? clipLocaleFor(shownLocale);
  // Its captions: the page's language even where the voice is another's (ADR 0030 D12).
  const captionsIn = lesson.captionsInPicture ? locale : captionLocaleFor(shownLocale, locale);
  const languageWords: WordKey = ownLanguage
    ? 'lesson.voice'
    : captionsIn === shownLocale
      ? 'lesson.voiceOnly'
      : 'lesson.notInLanguage';
  const lessMotion = useLessMotion();
  const [attempt, setAttempt] = useState(0);
  const [whole, setWhole] = useState(false);
  const [played, setPlayed] = useState<{ attempt: number; failure: ClipFailure } | null>(null);
  // The technical lines of what failed, newest first, kept across Try again (ADR 0030 D11).
  const [diagnoses, setDiagnoses] = useState<readonly string[]>([]);
  const noted = (line: string) =>
    setDiagnoses((now) => (now[0] === line ? now : [line, ...now].slice(0, 3)));
  const [start] = useState(() => !lessMotion);
  const { now, shown } = useLessonSource(lesson, locale, attempt, whole);
  // The player's own "change the language now", called inside a language button's press.
  const switchRef = useRef<LessonPlayer['switchTo'] | null>(null);
  const failure: SourceFailure | null =
    now.stage === 'failed' ? now.failure : played?.attempt === attempt ? played.failure : null;
  // This attempt's failure to find the clip, first, then the earlier attempts' lines.
  const sourceDiagnosis = now.stage === 'failed' ? now.diagnosis : null;
  const shownDiagnoses = sourceDiagnosis
    ? [sourceDiagnosis, ...diagnoses.filter((line) => line !== sourceDiagnosis)].slice(0, 3)
    : diagnoses;
  const failed = (why: ClipFailure, from: ClipSource, line: string | null) => {
    if (line) noted(line);
    // The host's address would not play here (an iPhone, a host without ranges): once more,
    // with the file fetched whole.
    if (from === 'stream' && why === 'device' && !whole) {
      setWhole(true);
      setAttempt((count) => count + 1);
    } else {
      setPlayed({ attempt, failure: why });
    }
  };
  // The other language's address when it is known at once, so that its file goes in the element
  // inside the press: the host's, where it streams (not saved here, and the host answers ranges).
  const streamed = (each: ClipLocale): string | null =>
    !whole && navigator.onLine && !savedLessons().has(lesson, each) && knownRanges() === true
      ? lessonFiles(lesson).video[each]
      : null;
  const failureWords = () => {
    if (failure === 'offline') return words('lesson.offline');
    if (failure === 'absent') return words('lesson.saveFailed.absent');
    if (failure === 'notSaved' && now.stage === 'failed') {
      return words('lesson.notSavedOffline', {
        saved: now.saved.map((each) => LOCALE_NAMES[each]).join(' + '),
        language: LOCALE_NAMES[locale],
      });
    }
    return words('lesson.cannotPlay');
  };
  return (
    <Dialog title={title} onClose={onClose} testId="lesson-clip">
      <div
        className="lesson-clip"
        data-testid={`lesson-clip-${lesson.unit}`}
        data-stage={failure ? 'failed' : now.stage}
        data-source={now.stage === 'ready' ? now.clip.source : undefined}
        data-locale={locale}
        data-captions={lesson.captionsInPicture ? undefined : captionsIn}
      >
        {shown !== null && failure === null ? (
          <ClipPlayer
            key={attempt}
            lesson={lesson}
            clip={shown}
            wanted={locale}
            captionsIn={captionsIn}
            getting={now.stage === 'getting' ? now : null}
            poster={
              shown.source === 'saved'
                ? lessonFiles(lesson).thumb
                : lessonFiles(lesson).poster[locale]
            }
            start={start}
            switchRef={switchRef}
            captionText={(language) => captionText(lesson, language, shown.blobs, readText)}
            onFail={(why, line) => failed(why, shown.source, line)}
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
                    <Icon name="warning" /> {failureWords()}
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
              ) : now.stage === 'getting' ? (
                <Getting done={now.done} total={now.total} />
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
        {canSave && (
          <ClipSave
            lesson={lesson}
            locale={locale}
            blobs={now.stage === 'ready' ? now.clip.blobs : null}
          />
        )}
        <div
          className="lesson-clip-language"
          role="group"
          aria-labelledby="lesson-clip-voice"
          title={ownLanguage ? words('lesson.voiceHint') : undefined}
        >
          <span id="lesson-clip-voice">
            <Icon name="globe" /> {words(languageWords)}
          </span>
          <span className="segmented">
            {CLIP_LOCALES.map((each) => (
              <button
                key={each}
                type="button"
                className="segmented-option"
                lang={each}
                aria-pressed={each === locale}
                onClick={() => {
                  // Inside the press: iOS lets a page start sound only there.
                  if (each !== locale) switchRef.current?.(each, streamed(each));
                  if (ownLanguage) choose(each);
                  else setOther(each);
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

/**
 * A captions file's text. The browser asks the host each time, so that a line put right is seen at
 * once; without the internet, and without the site's offline copy, it gives what it read before (a
 * clip saved in this visit keeps the captions that are not among its files, ADR 0030 D12).
 */
async function readText(url: string): Promise<string> {
  const response = await fetch(url, { cache: 'no-cache' }).catch(() =>
    fetch(url, { cache: 'force-cache' }),
  );
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

/** A file being fetched whole: its progress. */
function Getting({ done, total }: { done: number; total: number }) {
  const { words } = useLocale();
  return (
    <div className="lesson-clip-getting" role="status" data-testid="lesson-clip-getting">
      <progress max={total} value={done} />
      <span>
        {words('lesson.getting', { percent: Math.floor((done / Math.max(1, total)) * 100) })}
      </span>
    </div>
  );
}

/**
 * The clip itself, once its source is known: one video element, its captions, the controls. It
 * stays while the language changes; another language's file being fetched shows its progress over
 * the clip.
 */
function ClipPlayer({
  lesson,
  clip,
  wanted,
  captionsIn,
  getting,
  poster,
  start,
  switchRef,
  captionText,
  onFail,
}: {
  lesson: Lesson;
  clip: ReadyClip;
  wanted: ClipLocale;
  /** The language of its captions: `wanted`, or the page's where the clip has only captions in it. */
  captionsIn: CaptionLocale;
  getting: { readonly done: number; readonly total: number } | null;
  poster: string;
  start: boolean;
  switchRef: RefObject<LessonPlayer['switchTo'] | null>;
  /** A language's captions as WebVTT text. */
  captionText: (locale: CaptionLocale) => Promise<string>;
  onFail: (failure: ClipFailure, diagnosis: string | null) => void;
}) {
  const { words } = useLocale();
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const player = useLessonPlayer(video, lesson, clip, wanted, start);
  const [captions, setCaptions] = useState(true);
  const length = player.duration || lesson.seconds;

  useEffect(() => {
    switchRef.current = player.switchTo;
    return () => {
      switchRef.current = null;
    };
  }, [switchRef, player.switchTo]);

  const fail = useEffectEvent((failure: ClipFailure) => onFail(failure, player.diagnosis));
  useEffect(() => {
    if (player.failure) fail(player.failure);
  }, [player.failure]);

  // The captions, read as text and given to the video as cues (./vtt.ts), not loaded by <track>
  // from an address: a clip in memory has none, and WebKit may refuse one from a blob: address.
  // Tracks added this way stay with the element when its file changes to another language's.
  // Both voices' captions, and the page's where the clip has only captions in it.
  const readCaptions = useEffectEvent((language: CaptionLocale) => captionText(language));
  const reportCaptions = useEffectEvent((language: CaptionLocale, error: unknown) =>
    player.report(`captions ${language}`, thrownFacts(error)),
  );
  const { captionsInPicture } = lesson;
  const captionsOnly = hasClips(captionsIn) ? null : captionsIn;
  useEffect(() => {
    const picture = video.current;
    if (!picture || captionsInPicture) return;
    let alive = true;
    for (const language of captionsOnly ? [...CLIP_LOCALES, captionsOnly] : CLIP_LOCALES) {
      if (Array.from(picture.textTracks).some((track) => track.language === language)) continue;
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
  }, [captionsInPicture, captionsOnly]);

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
        track.mode = captions && track.language === captionsIn ? 'showing' : 'hidden';
    };
    show();
    picture.textTracks.addEventListener('addtrack', show);
    return () => picture.textTracks.removeEventListener('addtrack', show);
  }, [captions, captionsIn]);

  const fullScreen = () => {
    const box = frame.current;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else if (box?.requestFullscreen) void box.requestFullscreen().catch(() => undefined);
    else {
      // iPhone Safari: only the video itself goes full screen, with the phone's own controls.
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
        <div className="lesson-clip-screen">
          {/* Its file is put in by useLessonPlayer, one language's at a time, with its sound. */}
          <video
            ref={video}
            poster={poster}
            playsInline
            preload="auto"
            onClick={toggle}
            data-testid="lesson-clip-video"
          />
          {getting && (
            <div className="lesson-clip-over lesson-clip-switching">
              <Getting done={getting.done} total={getting.total} />
            </div>
          )}
        </div>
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
          {!captionsInPicture && (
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
          )}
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
            <Icon name="warning" /> {words('lesson.captionsFailed')}
          </p>
          <code className="lesson-clip-diagnosis" data-testid="lesson-clip-problem-diagnosis">
            {player.problems.join('\n')}
          </code>
        </div>
      )}
    </>
  );
}

const SAVE_FAILED: Record<ClipFailure | 'space', WordKey> = {
  absent: 'lesson.saveFailed.absent',
  offline: 'lesson.saveFailed.offline',
  device: 'lesson.saveFailed.device',
  space: 'lesson.saveFailed.space',
};

/**
 * Keeping the clip on this device (ADR 0030 D8, the maintainer's ask of 2026-12-18 15:38), one
 * language at a time since 2026-12-18 ~19:00: Save for offline in the language in use (its size),
 * Saving…, Saved (its languages and size) with Remove, and Also save the other language. Greyed,
 * saying why, where the browser cannot keep clips.
 */
function ClipSave({
  lesson,
  locale,
  blobs,
}: {
  lesson: Lesson;
  locale: ClipLocale;
  /** The language's files, when the player already has them in memory (fetched whole). */
  blobs: ClipBlobs | null;
}) {
  const { words } = useLocale();
  const view = useSavedLessons();
  const store = savedLessons();
  const languages = view.languages.get(lesson.unit) ?? [];
  const saving = view.saving?.unit === lesson.unit ? view.saving : null;
  const failed = view.failed?.unit === lesson.unit ? view.failed.why : null;
  // The language to offer: the one in use, else the other one.
  const offer = languages.includes(locale)
    ? CLIP_LOCALES.find((each) => !languages.includes(each))
    : locale;
  const extra =
    offer === undefined
      ? 0
      : clipBytesOf(lesson, [...languages, offer]) - clipBytesOf(lesson, languages);
  return (
    <div className="lesson-clip-keep" data-testid="lesson-clip-keep">
      {languages.length > 0 && (
        <>
          <span
            className="lesson-clip-saved"
            data-testid="lesson-clip-saved"
            data-languages={languages.join(' ')}
          >
            <Icon name="backup" />{' '}
            {words('lesson.savedHere', {
              languages: languages.map((each) => LOCALE_NAMES[each]).join(' + '),
              size: sizeText(clipBytesOf(lesson, languages)),
            })}
          </span>
          {saving === null && (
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
          )}
        </>
      )}
      {saving ? (
        <span className="lesson-clip-getting" role="status" data-testid="lesson-clip-saving">
          <progress max={saving.total} value={saving.done} />
          <span>
            {words('lesson.saving', {
              percent: Math.floor((saving.done / Math.max(1, saving.total)) * 100),
            })}
          </span>
        </span>
      ) : (
        offer !== undefined && (
          <button
            type="button"
            className="button button-small"
            onClick={() => void store.save(lesson, offer, offer === locale ? blobs : null)}
            disabled={!view.possible || view.saving !== null}
            title={
              view.possible
                ? words('lesson.saveHint', { language: LOCALE_NAMES[offer] })
                : words(plainAddress() ? 'lesson.cannotSaveHere' : 'lesson.cannotSave')
            }
            data-testid={offer === locale ? 'lesson-clip-save' : 'lesson-clip-save-other'}
            data-locale={offer}
          >
            <Icon name="backup" />{' '}
            {languages.length === 0
              ? words('lesson.save', { language: LOCALE_NAMES[offer], size: sizeText(extra) })
              : words('lesson.saveOther', { language: LOCALE_NAMES[offer], size: sizeText(extra) })}
          </button>
        )
      )}
      {failed && (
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
