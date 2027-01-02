/**
 * What went wrong with a lesson clip, in one technical line ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)
 * D11, 2026-12-18 17:52): the maintainer's iPhone said only "This clip could not be played on this
 * device", which tells nobody why. The player now shows, under that message, one small line a
 * screenshot can carry, and logs it with console.error, e.g.
 *
 *   clip th | MediaError 4 'MEDIA_ELEMENT_ERROR: Format error' | src blob | readyState 0 |
 *   networkState 3 | play() NotAllowedError | source saved | ranges no | iOS 26.1 Safari
 *
 * It stays in English in every language: it is for whoever reads the screenshot, not the child.
 */
import type { CaptionLocale, ClipLocale } from './lessons';

/**
 * The part of a clip that failed: a language's clip (one file, its voice in it, since 2026-12-18
 * ~19:00), a language's captions, or finding where it plays from.
 */
export type ClipPart = `clip ${ClipLocale}` | `captions ${CaptionLocale}` | 'source';

/** What a media element says about itself, read when it failed. */
export interface MediaFacts {
  readonly code: number | null;
  readonly message: string;
  readonly src: string;
  readonly readyState: number;
  readonly networkState: number;
}

/** The parts of an HTMLMediaElement read for the facts (a fake in the tests). */
export interface MediaLike {
  readonly error: { readonly code: number; readonly message?: string } | null;
  readonly currentSrc: string;
  readonly src: string;
  readonly readyState: number;
  readonly networkState: number;
}

export interface Diagnosis {
  readonly part: ClipPart;
  /** The element's own facts, when a media element failed. */
  readonly media?: MediaFacts | null;
  /** What was thrown, when no element did (fetching, reading the saved copy, the captions). */
  readonly thrown?: { readonly name: string; readonly message: string } | null;
  /** Something else that was seen ("no data 20 s after play()"). */
  readonly note?: string | null;
  /** The last play() the browser rejected: the error's name. */
  readonly play?: string | null;
  /** Where the clip played from: saved, stream or whole, or the step that failed. */
  readonly source?: string | null;
  /** Whether the host answers range requests, when it was asked. */
  readonly ranges?: boolean | null;
  readonly userAgent: string;
}

/** The kind of a media address: the page's memory (blob), this site's host, or none. */
export function srcKind(url: string): 'blob' | 'host' | 'none' {
  if (!url) return 'none';
  return url.startsWith('blob:') ? 'blob' : 'host';
}

/** A media element's facts, read when it failed. */
export function mediaFacts(element: MediaLike): MediaFacts {
  return {
    code: element.error?.code ?? null,
    message: element.error?.message ?? '',
    src: srcKind(element.currentSrc || element.src),
    readyState: element.readyState,
    networkState: element.networkState,
  };
}

/** What was thrown, as its name and message. */
export function thrownFacts(error: unknown): { name: string; message: string } {
  if (error instanceof Error) return { name: error.name, message: error.message };
  if (typeof error === 'object' && error !== null && 'name' in error) {
    return {
      name: String((error as { name: unknown }).name),
      message: String((error as { message?: unknown }).message ?? ''),
    };
  }
  return { name: typeof error, message: String(error) };
}

/**
 * The browser and system from a user agent, short: "iOS 26.1 Safari", "iOS 18.6 Chrome",
 * "macOS Safari 26.1", "Android Chrome 151", "Chrome 151", "Firefox 146", "Edge 151".
 * (An iPad asking for the desktop site says it is a Mac.)
 */
export function browserOf(userAgent: string): string {
  const ios = /\b(?:iPhone|iPad|iPod)\b.*?\bOS (\d+)[_.](\d+)/.exec(userAgent);
  if (ios) {
    const app = /\bCriOS\//.test(userAgent)
      ? 'Chrome'
      : /\bFxiOS\//.test(userAgent)
        ? 'Firefox'
        : /\bEdgiOS\//.test(userAgent)
          ? 'Edge'
          : 'Safari';
    return `iOS ${ios[1]}.${ios[2]} ${app}`;
  }
  const edge = /\bEdg\/(\d+)/.exec(userAgent);
  if (edge) return `Edge ${edge[1]}`;
  const chrome = /\b(?:HeadlessChrome|Chrome|Chromium)\/(\d+)/.exec(userAgent);
  if (chrome) return `${/\bAndroid\b/.test(userAgent) ? 'Android ' : ''}Chrome ${chrome[1]}`;
  const firefox = /\bFirefox\/(\d+)/.exec(userAgent);
  if (firefox) return `Firefox ${firefox[1]}`;
  const safari = /\bVersion\/([\d.]+).*\bSafari\//.exec(userAgent);
  if (safari) return `${/\bMac OS X\b/.test(userAgent) ? 'macOS ' : ''}Safari ${safari[1]}`;
  return userAgent.slice(0, 60) || 'unknown browser';
}

/** The one line: the part, its facts, the last refused play(), the source, ranges, the browser. */
export function diagnosisText(diagnosis: Diagnosis): string {
  const parts: string[] = [diagnosis.part];
  const media = diagnosis.media;
  if (media) {
    parts.push(
      media.code === null ? 'no MediaError' : `MediaError ${media.code} '${media.message}'`,
      `src ${media.src}`,
      `readyState ${media.readyState}`,
      `networkState ${media.networkState}`,
    );
  }
  if (diagnosis.thrown) parts.push(`${diagnosis.thrown.name} '${diagnosis.thrown.message}'`);
  if (diagnosis.note) parts.push(diagnosis.note);
  if (diagnosis.play) parts.push(`play() ${diagnosis.play}`);
  if (diagnosis.source) parts.push(`source ${diagnosis.source}`);
  if (diagnosis.ranges !== undefined && diagnosis.ranges !== null) {
    parts.push(`ranges ${diagnosis.ranges ? 'yes' : 'no'}`);
  }
  parts.push(browserOf(diagnosis.userAgent));
  return parts.join(' | ');
}
