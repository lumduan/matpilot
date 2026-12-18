/**
 * The Learn units' lesson clips ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)): one short
 * clip for each unit, which the Learn map shows before the unit's first level. Each is a silent
 * video and, beside it, one sound file per language (its narration over its music) and one
 * captions file per language, so the voice and the captions follow the site's language while the
 * picture stays the same (./follow.ts plays the sound beside the picture).
 *
 * The files are not in git (ADR 0032 D5): they are assets of a GitHub Release, listed with each
 * file's size and SHA-256 in ./clips.json, and the host serves them from {@link LESSONS_FOLDER},
 * where scripts/lesson-clips.mjs puts them (CI's deploy job, and `public/lessons/` for working
 * on the site). They are not part of the offline copy. Each unit's picture on the map is small
 * and in git (`public/lesson-thumbs/`), so the map looks the same without the internet:
 *
 *   ffmpeg -i u01-moves.jpg -vf "scale=-2:250,crop=400:250" -quality 80 u01-moves.webp
 *
 * The clips are the "Learn with MatPilot" series, made for MatPilot: its narration is Gemini's
 * voices over music made for MatPilot.
 */
import { LESSONS_FOLDER } from '../../offline/files';
import { LOCALES, type Locale } from '../../i18n/locales';
import CLIPS from './clips.json';

/** One file of the release, as ./clips.json lists it. */
export interface ClipFile {
  readonly name: string;
  readonly bytes: number;
  readonly sha256: string;
}

/** The release that holds the clips, and its files. */
export interface ClipList {
  /** The GitHub repository whose release it is: owner/name. */
  readonly repository: string;
  /** The release's tag. */
  readonly release: string;
  readonly files: readonly ClipFile[];
}

export const CLIP_LIST: ClipList = CLIPS;

export interface Lesson {
  /** The Learn unit it teaches (ADR 0022's unit id). */
  readonly unit: string;
  /** Its files' names begin with it: `u01-moves`, the unit's number and id. */
  readonly key: string;
  /** Its length in seconds, shown on the map and before the clip has loaded. */
  readonly seconds: number;
}

/** The clips, in the course's order; their lengths as ffprobe gave them on 2026-12-18. */
export const LESSONS: readonly Lesson[] = [
  { unit: 'build', key: 'u00-build', seconds: 128.2 },
  { unit: 'moves', key: 'u01-moves', seconds: 158.7 },
  { unit: 'loops', key: 'u02-loops', seconds: 146.3 },
  { unit: 'sensors', key: 'u03-sensors', seconds: 134.3 },
  { unit: 'lines', key: 'u04-lines', seconds: 128.5 },
  { unit: 'functions', key: 'u05-functions', seconds: 118.8 },
  { unit: 'variables', key: 'u06-variables', seconds: 137.4 },
  { unit: 'claw', key: 'u07-claw', seconds: 104.2 },
  { unit: 'controller', key: 'u08-controller', seconds: 108.1 },
  { unit: 'sure', key: 'u09-sure', seconds: 106.8 },
  { unit: 'mission', key: 'u10-mission', seconds: 131.9 },
  { unit: 'inputs', key: 'u11-inputs', seconds: 133.7 },
  { unit: 'parking', key: 'u12-parking', seconds: 100.7 },
  { unit: 'tables', key: 'u13-tables', seconds: 121.6 },
  { unit: 'together', key: 'u14-together', seconds: 108.1 },
  { unit: 'team', key: 'u15-team', seconds: 116.6 },
  { unit: 'events', key: 'u16-events', seconds: 103.5 },
  { unit: 'where', key: 'u17-where', seconds: 104.2 },
];

/** A unit's clip, if it has one. */
export function lessonFor(unit: string): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.unit === unit);
}

/** The key a unit's clip has: `u01-moves` for unit 1, `moves`. */
export function lessonKey(unitNumber: number, unit: string): string {
  return `u${String(unitNumber).padStart(2, '0')}-${unit}`;
}

export interface LessonFiles {
  /** The clip, with no sound: the same picture in every language. */
  readonly video: string;
  /** Its still, shown before it plays. */
  readonly poster: string;
  /** Its small picture on the map, in git and in the offline copy. */
  readonly thumb: string;
  /** Its narration and music, in each language. */
  readonly sound: Readonly<Record<Locale, string>>;
  /** Its captions, in each language. */
  readonly captions: Readonly<Record<Locale, string>>;
}

/** The addresses of a clip's files on this site. */
export function lessonFiles(lesson: Lesson): LessonFiles {
  const each = (extension: string) =>
    Object.fromEntries(
      LOCALES.map((locale) => [locale, `${LESSONS_FOLDER}${lesson.key}.${locale}.${extension}`]),
    ) as Record<Locale, string>;
  return {
    video: `${LESSONS_FOLDER}${lesson.key}.mp4`,
    poster: `${LESSONS_FOLDER}${lesson.key}.jpg`,
    thumb: `/lesson-thumbs/${lesson.key}.webp`,
    sound: each('m4a'),
    captions: each('vtt'),
  };
}

/** The names, on the release, of the files the site serves for a clip. */
export function lessonFileNames(lesson: Lesson): string[] {
  const files = lessonFiles(lesson);
  return [
    files.video,
    files.poster,
    ...Object.values(files.sound),
    ...Object.values(files.captions),
  ]
    .map((path) => path.slice(LESSONS_FOLDER.length))
    .sort();
}

/** A time in a clip as the player shows it: 0:07, 2:13. */
export function clock(seconds: number): string {
  const whole = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
