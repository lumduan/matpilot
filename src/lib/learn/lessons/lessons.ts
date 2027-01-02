/**
 * The Learn units' lesson clips ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)): one short
 * clip for each unit, which the Learn map shows before the unit's first level. Each is one MP4 per
 * language, the clip with its narration and music in it, and one captions file per language, so the
 * clip and the captions follow the site's language (D5 as changed on 2026-12-18: the maintainer's
 * decision, after an iPhone played a separate voice file with dropouts).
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
import { DEFAULT_LOCALE, type Locale } from '../../i18n/locales';
import CLIPS from './clips.json';

/** One file of the release, as ./clips.json lists it. */
export interface ClipFile {
  readonly name: string;
  readonly bytes: number;
  readonly sha256: string;
  /** The tag of the release that holds it, when it is not the list's own (one clip added later). */
  readonly release?: string;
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
  /** Its captions are drawn in the picture, so it has no captions files and no captions button. */
  readonly captionsInPicture?: true;
  /** It shows a page of this site in the language it speaks, so its still is one per language too. */
  readonly showsSite?: true;
}

/** The clips, in the course's order; their lengths as ffprobe gave them on 2027-01-01. */
export const LESSONS: readonly Lesson[] = [
  { unit: 'build', key: 'u00-build', seconds: 129 },
  { unit: 'moves', key: 'u01-moves', seconds: 157.1 },
  { unit: 'loops', key: 'u02-loops', seconds: 147.4 },
  { unit: 'sensors', key: 'u03-sensors', seconds: 135.7 },
  { unit: 'lines', key: 'u04-lines', seconds: 128 },
  { unit: 'functions', key: 'u05-functions', seconds: 118.7 },
  { unit: 'variables', key: 'u06-variables', seconds: 137.9 },
  { unit: 'claw', key: 'u07-claw', seconds: 104.1 },
  { unit: 'controller', key: 'u08-controller', seconds: 121.6 },
  { unit: 'sure', key: 'u09-sure', seconds: 105.4 },
  { unit: 'mission', key: 'u10-mission', seconds: 131.9 },
  { unit: 'inputs', key: 'u11-inputs', seconds: 136.2 },
  { unit: 'parking', key: 'u12-parking', seconds: 106.7 },
  { unit: 'tables', key: 'u13-tables', seconds: 121.8 },
  { unit: 'together', key: 'u14-together', seconds: 108.5 },
  { unit: 'team', key: 'u15-team', seconds: 116.6 },
  { unit: 'events', key: 'u16-events', seconds: 100.3 },
  { unit: 'where', key: 'u17-where', seconds: 103 },
];

/**
 * The clip that shows how to put Pybricks on a hub, step by step (the maintainer's ask of
 * 2026-12-23): on the home page and in Docs › Get started, in the part that says the same in words
 * (src/components/docs/PybricksInstall.tsx). It is no unit's, so it is not one of {@link LESSONS}:
 * the map does not show it, and Save all does not count it. It cannot be saved for offline either:
 * the installer it shows needs the internet. Each language's file has its captions and its labels
 * in the picture. Its screens are the installer's as it was on 2026-12-23, drawn again for the
 * clip: when Pybricks changes the installer, the clip and the words change together.
 */
export const INSTALL_CLIP: Lesson = {
  unit: 'install-pybricks',
  key: 'install-pybricks',
  seconds: 430.5,
  captionsInPicture: true,
};

/** The pages, and the part of a page, that have a clip about how to use them. */
export type PageGuideId = 'robots' | 'robots-model' | 'mats' | 'learn' | 'blocks' | 'level-maker';

/**
 * How to use a page, one clip each (the maintainer's ask of 2026-12-28: "a teaching clip in every
 * menu, to make it easy for children"): on the page itself, in its top bar and where it is still
 * empty (src/components/PageGuide.tsx). They show the site's own pages, so when a page changes, its
 * clip is captured again. They are no unit's, as {@link INSTALL_CLIP} is not, and have their
 * captions in the picture.
 */
export const PAGE_GUIDES: Readonly<Record<PageGuideId, Lesson>> = {
  robots: guide('robots', 419.3),
  'robots-model': guide('robots-model', 310),
  mats: guide('mats', 342.4),
  learn: guide('learn', 299.4),
  blocks: guide('blocks', 341.6),
  'level-maker': guide('level-maker', 311.4),
};

function guide(id: PageGuideId, seconds: number): Lesson {
  return {
    unit: `guide-${id}`,
    key: `guide-${id}`,
    seconds,
    captionsInPicture: true,
    showsSite: true,
  };
}

/** Every clip on the list: the units', the one about installing, then the pages'. */
export const ALL_CLIPS: readonly Lesson[] = [
  ...LESSONS,
  INSTALL_CLIP,
  ...Object.values(PAGE_GUIDES),
];

/**
 * The languages the clips speak: fewer than the site's. On a page in another language a clip speaks
 * English, with captions in the page's language where there are any ({@link CAPTIONS_ONLY}), and its
 * dialog says so (ADR 0061 D6).
 */
export const CLIP_LOCALES = ['en', 'th'] as const satisfies readonly Locale[];

export type ClipLocale = (typeof CLIP_LOCALES)[number];

/** Whether the clips speak a language of the site. */
export const hasClips = (locale: Locale): locale is ClipLocale =>
  (CLIP_LOCALES as readonly Locale[]).includes(locale);

/** The language a clip plays in on a page in `locale`: its own, or English. */
export const clipLocaleFor = (locale: Locale): ClipLocale =>
  hasClips(locale) ? locale : DEFAULT_LOCALE;

/**
 * The site's languages the units' clips have in their captions only, no voice yet (ADR 0030 D12):
 * the clip speaks English, or Thai, and is read in the page's language. Their captions are not the
 * release's: they are small text files in git, `public/lesson-captions/<key>.<language>.vtt`, one a
 * unit, so that a person who knows the language can put a line right with a pull request. They are
 * in the offline copy of the site, as every page is.
 */
export const CAPTIONS_ONLY = ['es'] as const satisfies readonly Exclude<Locale, ClipLocale>[];

/** A language a clip's captions are in: one it speaks, or one it has in captions only. */
export type CaptionLocale = ClipLocale | (typeof CAPTIONS_ONLY)[number];

/** Where the captions in git are served from: not the clips' folder, which the release fills. */
export const CAPTIONS_FOLDER = '/lesson-captions/';

/**
 * The language of a clip's captions on a page in `locale` while it speaks `voice`: the page's, where
 * there are captions in it, else the voice's.
 */
export const captionLocaleFor = (locale: Locale, voice: ClipLocale): CaptionLocale =>
  (CAPTIONS_ONLY as readonly Locale[]).includes(locale) ? (locale as CaptionLocale) : voice;

/** A unit's clip, if it has one. */
export function lessonFor(unit: string): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.unit === unit);
}

/** The key a unit's clip has: `u01-moves` for unit 1, `moves`. */
export function lessonKey(unitNumber: number, unit: string): string {
  return `u${String(unitNumber).padStart(2, '0')}-${unit}`;
}

export interface LessonFiles {
  /** The clip with its narration and music in each language: one file per language. */
  readonly video: Readonly<Record<ClipLocale, string>>;
  /** Its still, shown before it plays: one for each language where the clip shows a page of the site. */
  readonly poster: Readonly<Record<ClipLocale, string>>;
  /** Its small picture on the map, in git and in the offline copy. */
  readonly thumb: string;
  /** Its captions, in each language: the release's, and those in git ({@link CAPTIONS_ONLY}). */
  readonly captions: Readonly<Record<CaptionLocale, string>>;
}

/** The addresses of a clip's files on this site. */
export function lessonFiles(lesson: Lesson): LessonFiles {
  const all = (address: (locale: ClipLocale) => string) =>
    Object.fromEntries(CLIP_LOCALES.map((locale) => [locale, address(locale)])) as Record<
      ClipLocale,
      string
    >;
  const each = (extension: string) =>
    all((locale) => `${LESSONS_FOLDER}${lesson.key}.${locale}.${extension}`);
  return {
    video: each('mp4'),
    poster: lesson.showsSite ? each('jpg') : all(() => `${LESSONS_FOLDER}${lesson.key}.jpg`),
    thumb: `/lesson-thumbs/${lesson.key}.webp`,
    captions: {
      ...each('vtt'),
      ...(Object.fromEntries(
        CAPTIONS_ONLY.map((locale) => [locale, `${CAPTIONS_FOLDER}${lesson.key}.${locale}.vtt`]),
      ) as Record<(typeof CAPTIONS_ONLY)[number], string>),
    },
  };
}

/** The names, on the release, of the files the site serves for a clip. */
export function lessonFileNames(lesson: Lesson): string[] {
  const files = lessonFiles(lesson);
  const captions = lesson.captionsInPicture ? [] : CLIP_LOCALES.map((each) => files.captions[each]);
  return [...new Set(Object.values(files.poster)), ...Object.values(files.video), ...captions]
    .map((path) => path.slice(LESSONS_FOLDER.length))
    .sort();
}

/** A time in a clip as the player shows it: 0:07, 2:13. */
export function clock(seconds: number): string {
  const whole = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
